-- A branch with its own LINE OA (จุฬา @378vocgx) lets the customer pick where the points go:
-- p_card = 'main'   → the main OA @514zlsyy reward card (the same as every other branch)
-- p_card = 'branch' → the branch OA's own reward card
-- spin_points_qr (no choice) keeps working as before: the branch card first, else the main one.
create or replace function public.spin_points_qr_for(p_token uuid, p_id uuid, p_card text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token); r spin_records; u text; v_oa text;
begin
  if p_card not in ('main', 'branch') then raise exception 'เลือก LINE หลักหรือ LINE สาขา'; end if;
  select * into r from spin_records where id = p_id for update;
  if not found then raise exception 'ไม่พบรายการนี้'; end if;
  if r.st <> 'pts' or r.pts is null then raise exception 'รายการนี้ให้แต้มไปแล้ว หรือไม่ใช่รางวัลแต้ม'; end if;
  if p_card = 'branch' then
    select case r.pts when 1 then l.q1 when 2 then l.q2 when 3 then l.q3 else l.q4 end, l.oa into u, v_oa
      from spin_branch_line l where l.branch_id = r.branch_id;
    if u is null then raise exception 'สาขานี้ยังไม่ได้ตั้ง QR % แต้มของ LINE สาขา ใช้ LINE หลักแทน', r.pts; end if;
  else
    select url into u from spin_point_qr where pts = r.pts;
    if u is null then raise exception 'ยังไม่ได้ตั้งค่า QR สำหรับ % แต้ม', r.pts; end if;
  end if;
  update spin_records set qr_views = qr_views + 1, qr_at = now() where id = r.id returning * into r;
  insert into spin_audit (who, action, detail) values (s.label, 'qr', r.bill || ' +' || r.pts || ' ' ||
    case when p_card = 'branch' then 'LINE สาขา ' || coalesce(v_oa, '') else 'LINE หลัก' end || ' (ครั้งที่ ' || r.qr_views || ')');
  return jsonb_build_object('url', u, 'oa', v_oa, 'card', p_card, 'pts', r.pts, 'views', r.qr_views, 'record', _spin_json(r));
end $$;

revoke all on function public.spin_points_qr_for(uuid, uuid, text) from public;
grant execute on function public.spin_points_qr_for(uuid, uuid, text) to anon, authenticated;
