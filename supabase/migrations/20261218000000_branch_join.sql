-- จุฬา: while its points are being sorted out, the "QR รับแต้ม" buttons show the add-friend QR of LINE OA @378vocgx
-- instead of point QR codes. A branch may now store an add-friend link (https://line.me/R/ti/p/@id) where a point link goes;
-- the staff screen then asks the customer to add the OA instead of promising points.
-- To give points again, a manager puts the point links back in the desk's "ตั้งค่า" tab.
alter table public.spin_branch_line
  drop constraint if exists spin_branch_line_q1_check, drop constraint if exists spin_branch_line_q2_check,
  drop constraint if exists spin_branch_line_q3_check, drop constraint if exists spin_branch_line_q4_check;
alter table public.spin_branch_line
  add constraint spin_branch_line_q1_check check (q1 is null or q1 ~ '^https://(liff\.line\.me/|line\.me/R/ti/p/@[a-z0-9._-]{3,30}$)'),
  add constraint spin_branch_line_q2_check check (q2 is null or q2 ~ '^https://(liff\.line\.me/|line\.me/R/ti/p/@[a-z0-9._-]{3,30}$)'),
  add constraint spin_branch_line_q3_check check (q3 is null or q3 ~ '^https://(liff\.line\.me/|line\.me/R/ti/p/@[a-z0-9._-]{3,30}$)'),
  add constraint spin_branch_line_q4_check check (q4 is null or q4 ~ '^https://(liff\.line\.me/|line\.me/R/ti/p/@[a-z0-9._-]{3,30}$)');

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
    if q[i] is not null and q[i] !~ '^https://(liff\.line\.me/|line\.me/R/ti/p/@[a-z0-9._-]{3,30}$)' then
      raise exception 'ลิงก์ QR % แต้ม ต้องเป็น https://liff.line.me/… หรือลิงก์แอดไลน์ https://line.me/R/ti/p/@…', i; end if;
  end loop;
  insert into spin_branch_line (branch_id, oa, q1, q2, q3, q4, updated_at) values (p_branch, o, q[1], q[2], q[3], q[4], now())
  on conflict (branch_id) do update set oa = excluded.oa, q1 = excluded.q1, q2 = excluded.q2, q3 = excluded.q3, q4 = excluded.q4, updated_at = now();
  insert into spin_audit (who, action, detail) values (s.label, 'line', p_branch || ' ' || coalesce(o, 'OA หลัก') || ' · QR แต้ม ' ||
    ((q[1] is not null)::int + (q[2] is not null)::int + (q[3] is not null)::int + (q[4] is not null)::int)::text || '/4');
  return spin_line_setup(p_token);
end $$;

-- จุฬา now: add-friend QR for every point value (the point links stay in the 20261217 file to put back later)
update public.spin_branch_line set
  q1 = 'https://line.me/R/ti/p/@378vocgx', q2 = 'https://line.me/R/ti/p/@378vocgx',
  q3 = 'https://line.me/R/ti/p/@378vocgx', q4 = 'https://line.me/R/ti/p/@378vocgx', updated_at = now()
where branch_id = 'chula';

revoke all on function public.spin_line_save(uuid, text, text, jsonb) from public;
grant execute on function public.spin_line_save(uuid, text, text, jsonb) to anon, authenticated;
