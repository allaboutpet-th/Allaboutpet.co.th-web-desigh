-- =====================================================================================================
-- Members move to this site, step 2: sign-up and sign-in run on this site (Vercel function /api/member).
-- Every function here is for the server only (service_role, the SUPABASE_SECRET_KEY in Vercel); the public key
-- cannot call them. Passwords are checked on the server (scrypt, the same format the old site used);
-- the database only keeps the hashes and the hashed session tokens.
-- Needs 20261221000000_members.sql first. Safe to run more than once.
-- =====================================================================================================

create table if not exists public.shop_member_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  member_id  uuid not null references public.shop_members (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists shop_member_sessions_member on public.shop_member_sessions (member_id);
-- a Google / LINE account with no member yet: kept 10 minutes while the customer confirms the sign-up
create table if not exists public.shop_member_pending (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  provider   text not null check (provider in ('google', 'line')),
  identity   jsonb not null,
  expires_at timestamptz not null
);
create table if not exists public.shop_auth_rate (
  key      text primary key,
  n        int  not null,
  reset_at timestamptz not null
);
alter table public.shop_member_sessions enable row level security;
alter table public.shop_member_pending  enable row level security;
alter table public.shop_auth_rate       enable row level security;
revoke all on public.shop_member_sessions, public.shop_member_pending, public.shop_auth_rate from anon, authenticated;

/* what the storefront may know about the signed-in member */
create or replace function public._shop_member_view(p_id uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', m.id, 'name', coalesce(nullif(m.name, ''), 'สมาชิก'), 'username', m.username,
    'phone', coalesce(m.phone, ''), 'email', coalesce(m.email, ''), 'petName', m.pet_name,
    'joinedAt', (extract(epoch from m.joined_at) * 1000)::bigint,
    'points', coalesce((select sum(p.delta) from shop_member_points p where p.member_id = m.id), m.base_points),
    'linePoints', case when l.card_points is not null and l.card_checked_at is not null
      then jsonb_build_object('points', l.card_points, 'checkedAt', (extract(epoch from l.card_checked_at) * 1000)::bigint) end)
  from shop_members m left join shop_member_line l on l.member_id = m.id where m.id = p_id
$$;

/* true while the caller is under p_limit tries in the window */
create or replace function public.shop_auth_hit(p_key text, p_limit int, p_window_s int) returns boolean
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r shop_auth_rate;
begin
  delete from shop_auth_rate where reset_at < now() - interval '1 day';
  insert into shop_auth_rate values (p_key, 1, now() + make_interval(secs => p_window_s))
    on conflict (key) do update set n = case when shop_auth_rate.reset_at < now() then 1 else shop_auth_rate.n + 1 end,
      reset_at = case when shop_auth_rate.reset_at < now() then excluded.reset_at else shop_auth_rate.reset_at end
    returning * into r;
  return r.n <= p_limit;
end $$;

/* sign-in: the member and password hash for a username or phone (null when there is none) */
create or replace function public.shop_member_login(p_login text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('id', m.id, 'hash', w.hash)
  from shop_members m join shop_member_passwords w on w.member_id = m.id
  where m.status <> 'archived' and (m.username = lower(btrim(p_login)) or (btrim(p_login) ~ '^0\d{8,9}$' and m.phone = btrim(p_login)))
  order by (m.username = lower(btrim(p_login))) desc limit 1
$$;

/* sign-up from the form (already checked on the server) */
create or replace function public.shop_member_register(p jsonb, p_hash text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare v_id uuid := gen_random_uuid(); v_user text := lower(btrim(p ->> 'username')); v_phone text := btrim(p ->> 'phone');
  v_mail text := nullif(lower(btrim(coalesce(p ->> 'email', ''))), '');
begin
  if p_hash !~ '^[0-9a-f]{32}:[0-9a-f]{128}$' or v_user !~ '^[a-z0-9][a-z0-9._-]{3,29}$' or v_phone !~ '^0\d{8,9}$' then
    raise exception 'ข้อมูลไม่ถูกต้อง';
  end if;
  -- a username that looks like a phone number would get in the way of signing in by phone
  if v_user ~ '^0\d{8,9}$' then raise exception 'ชื่อผู้ใช้ต้องไม่ใช่เบอร์โทร' using errcode = 'P0400'; end if;
  if exists (select 1 from shop_members where username in (v_user, v_phone) or phone in (v_phone, v_user) or (v_mail is not null and email = v_mail)) then
    raise exception 'ชื่อผู้ใช้ เบอร์โทร หรืออีเมลนี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบหรือติดต่อร้าน' using errcode = 'P0409';
  end if;
  insert into shop_members (id, username, first_name, last_name, name, phone, email, channel, status, tier, joined_at, consent_at, source)
    values (v_id, v_user, left(btrim(p ->> 'firstName'), 80), left(btrim(p ->> 'lastName'), 80),
      left(btrim(p ->> 'firstName') || ' ' || btrim(p ->> 'lastName'), 170), v_phone, v_mail, 'form', 'active', 'Customer', now(), now(), 'site');
  insert into shop_member_passwords values (v_id, p_hash);
  return jsonb_build_object('id', v_id);
end $$;

/* Google / LINE: the member for sha256(provider:subject), or null */
create or replace function public.shop_member_social(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v uuid; st text;
begin
  select s.member_id, m.status into v, st from shop_member_social s join shop_members m on m.id = s.member_id where s.key_hash = p_key;
  if v is null then return null; end if;
  if st = 'archived' then raise exception 'บัญชีนี้ไม่พร้อมใช้งาน' using errcode = 'P0409'; end if;
  return jsonb_build_object('id', v);
end $$;

create or replace function public.shop_member_pending_put(p_token_hash text, p_provider text, p_identity jsonb) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  delete from shop_member_pending where expires_at < now();
  insert into shop_member_pending values (p_token_hash, p_provider, p_identity, now() + interval '10 minutes');
end $$;

/* the customer said yes: make the member from the pending Google / LINE account (once) */
create or replace function public.shop_member_social_register(p_token_hash text, p_provider text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare r shop_member_pending; i jsonb; v_id uuid := gen_random_uuid(); v_key text; v_mail text;
begin
  delete from shop_member_pending where token_hash = p_token_hash and provider = p_provider and expires_at > now() returning * into r;
  if r.token_hash is null then raise exception 'หมดเวลา กรุณากดปุ่มอีกครั้ง' using errcode = 'P0410'; end if;
  i := r.identity; v_key := encode(sha256(convert_to(p_provider || ':' || (i ->> 'subject'), 'UTF8')), 'hex');
  v_mail := nullif(lower(btrim(coalesce(i ->> 'email', ''))), '');
  if exists (select 1 from shop_member_social where key_hash = v_key) then
    return shop_member_social(v_key);
  end if;
  if v_mail is not null and exists (select 1 from shop_members where email = v_mail) then
    raise exception 'อีเมลนี้มีบัญชีเว็บอยู่แล้ว กรุณาเข้าสู่ระบบด้วยบัญชีเดิม' using errcode = 'P0409';
  end if;
  insert into shop_members (id, username, first_name, last_name, name, email, channel, status, tier, joined_at, consent_at, source)
    values (v_id, p_provider || '-' || left(replace(v_id::text, '-', ''), 20), left(coalesce(nullif(i ->> 'firstName', ''), i ->> 'name'), 80),
      left(coalesce(i ->> 'lastName', ''), 80), left(coalesce(nullif(i ->> 'name', ''), 'สมาชิก All About Pet'), 170), v_mail,
      p_provider, 'active', 'Customer', now(), now(), 'site');
  insert into shop_member_social values (v_key, v_id);
  if p_provider = 'line' and i ->> 'subject' ~ '^U[0-9a-f]{32}$' and not exists (select 1 from shop_member_line where subject = i ->> 'subject') then
    insert into shop_member_line (member_id, subject, linked_at) values (v_id, i ->> 'subject', now());
  end if;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.shop_member_session_new(p_member uuid, p_token_hash text, p_days int) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  delete from shop_member_sessions where expires_at < now();
  insert into shop_member_sessions (token_hash, member_id, expires_at) values (p_token_hash, p_member, now() + make_interval(days => p_days));
  return _shop_member_view(p_member);
end $$;

create or replace function public.shop_member_session(p_token_hash text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select _shop_member_view(s.member_id) from shop_member_sessions s join shop_members m on m.id = s.member_id
  where s.token_hash = p_token_hash and s.expires_at > now() and m.status <> 'archived'
$$;

create or replace function public.shop_member_session_end(p_token_hash text) returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  delete from shop_member_sessions where token_hash = p_token_hash
$$;

do $$
declare f text;
begin
  foreach f in array array['_shop_member_view(uuid)', 'shop_auth_hit(text,int,int)', 'shop_member_login(text)', 'shop_member_register(jsonb,text)',
    'shop_member_social(text)', 'shop_member_pending_put(text,text,jsonb)', 'shop_member_social_register(text,text)',
    'shop_member_session_new(uuid,text,int)', 'shop_member_session(text)', 'shop_member_session_end(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
