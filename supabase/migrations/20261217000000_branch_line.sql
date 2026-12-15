-- Each branch can have its own LINE OA (e.g. จุฬา = @378vocgx) and its own reward-card point QR links.
-- Branches without their own settings keep using the main OA @514zlsyy and the links in spin_point_qr.
-- Point links give points to whoever scans them, so like spin_point_qr only staff functions read this table.
create table if not exists public.spin_branch_line (
  branch_id text primary key references public.spin_branches(id) on delete cascade,
  oa text check (oa is null or oa ~ '^@[a-z0-9._-]{3,30}$'),
  q1 text check (q1 is null or q1 ~ '^https://liff\.line\.me/'),
  q2 text check (q2 is null or q2 ~ '^https://liff\.line\.me/'),
  q3 text check (q3 is null or q3 ~ '^https://liff\.line\.me/'),
  q4 text check (q4 is null or q4 ~ '^https://liff\.line\.me/'),
  updated_at timestamptz not null default now()
);
alter table public.spin_branch_line enable row level security;
revoke all on public.spin_branch_line from anon, authenticated;

-- จุฬา: LINE OA @378vocgx and its reward card's printable point QR codes (คิวอาร์โค้ดสำหรับปรินท์, 1-4 points).
-- Links already saved from the desk are kept when this file is run again.
insert into public.spin_branch_line (branch_id, oa, q1, q2, q3, q4)
select 'chula', '@378vocgx',
  'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=EC025A9B683CF61B6554B1060DBF4AAE',
  'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838D556145485744FD8B',
  'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838DCA942B2820565DF9',
  'https://liff.line.me/1654883656-XqwKRkd4/?searchId=378vocgx&shopcardProgramId=01HG807FZ37YNAE4H203WJYC82&printablePointId=E50AC2BBF78C838DF33A539DBC2500DA'
where exists (select 1 from public.spin_branches where id = 'chula')
on conflict (branch_id) do update set oa = coalesce(public.spin_branch_line.oa, excluded.oa),
  q1 = coalesce(public.spin_branch_line.q1, excluded.q1), q2 = coalesce(public.spin_branch_line.q2, excluded.q2),
  q3 = coalesce(public.spin_branch_line.q3, excluded.q3), q4 = coalesce(public.spin_branch_line.q4, excluded.q4);

-- every staff session: { branch: { oa, cards } }; managers also get the four point links to edit
create or replace function public.spin_line_setup(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token);
begin
  return coalesce((select jsonb_object_agg(l.branch_id, jsonb_build_object(
      'oa', l.oa,
      'cards', (l.q1 is not null)::int + (l.q2 is not null)::int + (l.q3 is not null)::int + (l.q4 is not null)::int)
      || case when s.role = 'manager' then jsonb_build_object('q', jsonb_build_array(l.q1, l.q2, l.q3, l.q4)) else '{}'::jsonb end)
    from spin_branch_line l), '{}'::jsonb);
end $$;

-- manager: p_q = ["link for 1 point", "2", "3", "4"]; empty = use the main OA's card for that value
create or replace function public.spin_line_save(p_token uuid, p_branch text, p_oa text, p_q jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token); o text := nullif(lower(btrim(coalesce(p_oa, ''))), ''); q text[] := array[null, null, null, null]::text[]; i int;
begin
  perform _spin_manager(s); perform _spin_can_branch(s, p_branch);
  if not exists (select 1 from spin_branches where id = p_branch) then raise exception 'ไม่พบสาขานี้'; end if;
  if o is not null and left(o, 1) <> '@' then o := '@' || o; end if;
  if o is not null and o !~ '^@[a-z0-9._-]{3,30}$' then raise exception 'LINE ID ของ OA ไม่ถูกต้อง (เช่น @378vocgx)'; end if;
  for i in 1..4 loop
    q[i] := nullif(btrim(coalesce(p_q ->> (i - 1), '')), '');
    if q[i] is not null and q[i] !~ '^https://liff\.line\.me/' then raise exception 'ลิงก์ QR % แต้ม ต้องขึ้นต้นด้วย https://liff.line.me/', i; end if;
  end loop;
  insert into spin_branch_line (branch_id, oa, q1, q2, q3, q4, updated_at) values (p_branch, o, q[1], q[2], q[3], q[4], now())
  on conflict (branch_id) do update set oa = excluded.oa, q1 = excluded.q1, q2 = excluded.q2, q3 = excluded.q3, q4 = excluded.q4, updated_at = now();
  insert into spin_audit (who, action, detail) values (s.label, 'line', p_branch || ' ' || coalesce(o, 'OA หลัก') || ' · QR แต้ม ' ||
    ((q[1] is not null)::int + (q[2] is not null)::int + (q[3] is not null)::int + (q[4] is not null)::int)::text || '/4');
  return spin_line_setup(p_token);
end $$;

-- the point QR now comes from the record's branch first, then the main OA's card
create or replace function public.spin_points_qr(p_token uuid, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token); r spin_records; u text; v_oa text;
begin
  select * into r from spin_records where id = p_id for update;
  if not found then raise exception 'ไม่พบรายการนี้'; end if;
  if r.st <> 'pts' or r.pts is null then raise exception 'รายการนี้ให้แต้มไปแล้ว หรือไม่ใช่รางวัลแต้ม'; end if;
  select case r.pts when 1 then l.q1 when 2 then l.q2 when 3 then l.q3 else l.q4 end into u
    from spin_branch_line l where l.branch_id = r.branch_id;
  if u is not null then select l.oa into v_oa from spin_branch_line l where l.branch_id = r.branch_id;
  else select url into u from spin_point_qr where pts = r.pts; end if;
  if u is null then raise exception 'ยังไม่ได้ตั้งค่า QR สำหรับ % แต้ม', r.pts; end if;
  update spin_records set qr_views = qr_views + 1, qr_at = now() where id = r.id returning * into r;
  insert into spin_audit (who, action, detail) values (s.label, 'qr', r.bill || ' +' || r.pts || ' (ครั้งที่ ' || r.qr_views || ')');
  return jsonb_build_object('url', u, 'oa', v_oa, 'pts', r.pts, 'views', r.qr_views, 'record', _spin_json(r));
end $$;

revoke all on function public.spin_line_setup(uuid) from public;
revoke all on function public.spin_line_save(uuid, text, text, jsonb) from public;
grant execute on function public.spin_line_setup(uuid) to anon, authenticated;
grant execute on function public.spin_line_save(uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.spin_points_qr(uuid, uuid) to anon, authenticated;
