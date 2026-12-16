-- =====================================================================================================
-- Members move to this site (allaboutpet.co.th on Vercel). Step 1: the tables, the import from the old
-- site's export file (/api/admin/members-export/ on the old site) and the members list in the back office.
--   * Passwords are kept as the old site's scrypt hashes ("salt:hash"), so members sign in with the same password.
--   * Google / LINE accounts are kept as sha256('google:'+subject) / sha256('line:'+subject), the same key the old site used.
--   * Nothing here is readable with the public key: every table has RLS on and no policy; the back office
--     goes through the functions below with a manager PIN session, sign-in (step 2) through the Vercel functions.
-- Safe to run more than once. Importing the same file again updates the members, it never duplicates them.
-- =====================================================================================================

create table if not exists public.shop_members (
  id          uuid primary key,
  username    text unique,
  first_name  text not null default '',
  last_name   text not null default '',
  name        text not null default '',
  phone       text unique,
  email       text unique,
  line_id     text not null default '',
  pet_name    text not null default '',
  pet_type    text,
  pet_birth_month int,
  channel     text not null default 'form' check (channel in ('form', 'google', 'line', 'other')),
  status      text not null default 'active' check (status in ('active', 'archived', 'test')),
  tier        text not null default 'Customer',
  base_points int  not null default 0,   -- the old site's own points field, used when it has no points history
  joined_at   timestamptz not null default now(),
  consent_at  timestamptz,
  source      text not null default 'site',
  imported_at timestamptz,
  updated_at  timestamptz not null default now()
);
create table if not exists public.shop_member_passwords (
  member_id uuid primary key references public.shop_members (id) on delete cascade,
  hash      text not null check (hash ~ '^[0-9a-f]{32}:[0-9a-f]{128}$')
);
create table if not exists public.shop_member_social (
  key_hash  text primary key check (key_hash ~ '^[0-9a-f]{64}$'),   -- sha256(provider || ':' || subject)
  member_id uuid not null references public.shop_members (id) on delete cascade
);
create table if not exists public.shop_member_line (
  member_id       uuid primary key references public.shop_members (id) on delete cascade,
  subject         text unique check (subject ~ '^U[0-9a-f]{32}$'),
  linked_at       timestamptz,
  news            boolean not null default false,
  card_points     int check (card_points >= 0),
  card_checked_at timestamptz
);
create table if not exists public.shop_member_points (
  id         text primary key,
  member_id  uuid not null references public.shop_members (id) on delete cascade,
  delta      int  not null,
  reason     text not null default '',
  event_key  text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists shop_member_points_member on public.shop_member_points (member_id);

alter table public.shop_members          enable row level security;
alter table public.shop_member_passwords enable row level security;
alter table public.shop_member_social    enable row level security;
alter table public.shop_member_line      enable row level security;
alter table public.shop_member_points    enable row level security;
revoke all on public.shop_members, public.shop_member_passwords, public.shop_member_social,
  public.shop_member_line, public.shop_member_points from anon, authenticated;

create or replace function public._shop_ms(v jsonb) returns timestamptz language sql immutable as $$
  select case when jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric > 0 then to_timestamp((v #>> '{}')::numeric / 1000) end
$$;
create or replace function public._shop_txt(v jsonb, n int) returns text language sql immutable as $$
  select left(btrim(coalesce(case when jsonb_typeof(v) in ('string', 'number') then v #>> '{}' end, '')), n)
$$;

/* the import: p_data is the old site's export file as it is (format aap-members-v1) */
create or replace function public.shop_members_import(p_token uuid, p_data jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token); m jsonb; d jsonb; x jsonb; v_id uuid; v_ch text; v_suffix text; v_user text; v_phone text; v_mail text;
  n_dup int := 0; n_m int := 0; n_p int := 0; n_s int := 0; n_l int := 0; n_pt int := 0; n_skip int := 0;
begin
  perform _spin_manager(s);
  if p_data ->> 'format' is distinct from 'aap-members-v1' or jsonb_typeof(p_data -> 'members') <> 'array' then
    raise exception 'ไฟล์ไม่ถูกต้อง ใช้ไฟล์ที่ได้จากปุ่มส่งออกสมาชิกของเว็บเก่า (aap-members-….json)';
  end if;
  for m in select * from jsonb_array_elements(p_data -> 'members') loop
    if coalesce(m ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then n_skip := n_skip + 1; continue; end if;
    v_id := (m ->> 'id')::uuid; d := coalesce(m -> 'data', '{}');
    v_user := nullif(lower(_shop_txt(d -> 'username', 40)), '');
    v_phone := nullif(_shop_txt(d -> 'phone', 20), ''); v_mail := nullif(lower(_shop_txt(d -> 'email', 120)), '');
    -- a username / phone / email another member already has stays with that member (counted, never fails the import)
    if exists (select 1 from shop_members where username = v_user and id <> v_id) then v_user := null; n_dup := n_dup + 1; end if;
    if exists (select 1 from shop_members where phone = v_phone and id <> v_id) then v_phone := null; n_dup := n_dup + 1; end if;
    if exists (select 1 from shop_members where email = v_mail and id <> v_id) then v_mail := null; n_dup := n_dup + 1; end if;
    -- the same rule as the old back office (components/admin/member-signup.ts)
    v_ch := d ->> 'signupChannel';
    if v_ch is null or v_ch not in ('form', 'google', 'line') then
      v_suffix := left(replace(m ->> 'id', '-', ''), 20);
      v_ch := case when coalesce(d ->> 'source', '') <> 'customer-account' then 'other'
                   when v_user = 'line-' || v_suffix then 'line' when v_user = 'google-' || v_suffix then 'google' else 'form' end;
    end if;
    insert into shop_members as t (id, username, first_name, last_name, name, phone, email, line_id, pet_name, pet_type, pet_birth_month,
        channel, status, tier, base_points, joined_at, consent_at, source, imported_at, updated_at)
      values (v_id, v_user, _shop_txt(d -> 'firstName', 80), _shop_txt(d -> 'lastName', 80), _shop_txt(d -> 'name', 170),
        v_phone, v_mail, _shop_txt(d -> 'lineId', 80),
        _shop_txt(d -> 'petName', 80), nullif(_shop_txt(d -> 'petType', 40), ''),
        case when d ->> 'petBirthMonth' ~ '^\d{1,2}$' then (d ->> 'petBirthMonth')::int end,
        v_ch, case when (d -> 'isTestMember') = 'true'::jsonb then 'test' when m ->> 'status' = 'archived' then 'archived' else 'active' end,
        coalesce(nullif(_shop_txt(d -> 'tier', 30), ''), 'Customer'),
        case when d ->> 'points' ~ '^-?\d{1,9}$' then (d ->> 'points')::int else 0 end,
        coalesce(_shop_ms(d -> 'joinedAt'), now()), _shop_ms(d -> 'consentAt'), 'old-site', now(), now())
    on conflict (id) do update set username = excluded.username, first_name = excluded.first_name, last_name = excluded.last_name,
      name = excluded.name, phone = excluded.phone, email = excluded.email, line_id = excluded.line_id, pet_name = excluded.pet_name,
      pet_type = excluded.pet_type, pet_birth_month = excluded.pet_birth_month, channel = excluded.channel, status = excluded.status,
      tier = excluded.tier, base_points = excluded.base_points, joined_at = excluded.joined_at, consent_at = excluded.consent_at,
      imported_at = now(), updated_at = now();
    n_m := n_m + 1;
  end loop;

  for x in select * from jsonb_array_elements(coalesce(p_data -> 'credentials', '[]')) loop
    if x ->> 'passwordHash' ~ '^[0-9a-f]{32}:[0-9a-f]{128}$' and exists (select 1 from shop_members where id::text = x ->> 'memberId') then
      insert into shop_member_passwords values ((x ->> 'memberId')::uuid, x ->> 'passwordHash')
        on conflict (member_id) do update set hash = excluded.hash;
      n_p := n_p + 1;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p_data -> 'social', '[]')) loop
    if x ->> 'key' ~ '^[0-9a-f]{64}$' and exists (select 1 from shop_members where id::text = x ->> 'memberId') then
      insert into shop_member_social values (x ->> 'key', (x ->> 'memberId')::uuid) on conflict (key_hash) do update set member_id = excluded.member_id;
      n_s := n_s + 1;
    end if;
  end loop;
  -- a LINE account that owns a member also signs in to it
  for x in select * from jsonb_array_elements(coalesce(p_data -> 'lineOwners', '[]')) loop
    if x ->> 'subject' ~ '^U[0-9a-f]{32}$' and exists (select 1 from shop_members where id::text = x ->> 'memberId') then
      insert into shop_member_social values (encode(sha256(convert_to('line:' || (x ->> 'subject'), 'UTF8')), 'hex'), (x ->> 'memberId')::uuid)
        on conflict (key_hash) do nothing;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p_data -> 'line', '[]')) loop
    if exists (select 1 from shop_members where id::text = x ->> 'memberId') then
      insert into shop_member_line values ((x ->> 'memberId')::uuid,
          case when x ->> 'subject' ~ '^U[0-9a-f]{32}$' then x ->> 'subject' end, _shop_ms(x -> 'linkedAt'),
          coalesce((x -> 'news') = 'true'::jsonb, false),
          case when x ->> 'cardPoints' ~ '^\d{1,9}$' then (x ->> 'cardPoints')::int end, _shop_ms(x -> 'cardPointsCheckedAt'))
        on conflict (member_id) do update set subject = excluded.subject, linked_at = excluded.linked_at, news = excluded.news,
          card_points = excluded.card_points, card_checked_at = excluded.card_checked_at;
      n_l := n_l + 1;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(coalesce(p_data -> 'points', '[]')) loop
    if exists (select 1 from shop_members where id::text = x ->> 'memberId') and x ->> 'delta' ~ '^-?\d{1,9}$' and coalesce(x ->> 'eventKey', '') <> '' then
      insert into shop_member_points values (left(x ->> 'id', 80), (x ->> 'memberId')::uuid, (x ->> 'delta')::int, left(coalesce(x ->> 'reason', ''), 200),
          left(x ->> 'eventKey', 200), coalesce(_shop_ms(x -> 'createdAt'), now()))
        on conflict do nothing;
      n_pt := n_pt + 1;
    end if;
  end loop;
  insert into spin_audit (who, action, detail) values (s.label, 'members-import',
    format('นำเข้าสมาชิก %s คน รหัสผ่าน %s Google/LINE %s ผูก LINE %s ประวัติแต้ม %s', n_m, n_p, n_s, n_l, n_pt));
  return jsonb_build_object('members', n_m, 'passwords', n_p, 'social', n_s, 'line', n_l, 'points', n_pt, 'skipped', n_skip, 'duplicates', n_dup,
    'total', (select count(*) from shop_members where status <> 'test'));
end $$;

/* the back office list (manager PIN): what the old "สมาชิก" tab showed */
create or replace function public.shop_members_list(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token);
begin
  perform _spin_manager(s);
  return jsonb_build_object(
    'counts', (select jsonb_build_object(
        'form', count(*) filter (where status = 'active' and channel = 'form'), 'google', count(*) filter (where status = 'active' and channel = 'google'),
        'line', count(*) filter (where status = 'active' and channel = 'line'), 'other', count(*) filter (where status = 'active' and channel = 'other'),
        'test', count(*) filter (where status = 'test'), 'archived', count(*) filter (where status = 'archived')) from shop_members),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'username', m.username, 'phone', m.phone, 'email', m.email,
        'channel', case when m.status = 'test' then 'test' else m.channel end, 'status', m.status, 'joined', m.joined_at,
        'points', coalesce((select sum(p.delta) from shop_member_points p where p.member_id = m.id), m.base_points),
        'line', l.subject is not null, 'card', l.card_points, 'password', exists (select 1 from shop_member_passwords w where w.member_id = m.id))
      order by m.joined_at desc) from shop_members m left join shop_member_line l on l.member_id = m.id where m.status <> 'archived'), '[]'));
end $$;

revoke all on function public.shop_members_import(uuid, jsonb), public.shop_members_list(uuid) from public;
grant execute on function public.shop_members_import(uuid, jsonb), public.shop_members_list(uuid) to anon, authenticated;
