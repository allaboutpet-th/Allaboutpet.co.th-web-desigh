-- One-time data move into this (new, empty) database. The caller must know a random token; only its sha256 is here.
-- Remove afterwards with:  drop function public.bolt_import(text, text, jsonb);
create or replace function public.bolt_import(p_token text, p_table text, p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  -- parents before children
  tables text[] := array['spin_branches','spin_staff','spin_settings','spin_prizes','spin_records','spin_customers','spin_point_qr','spin_branch_line','spin_audit',
    'shop_members','shop_member_passwords','shop_member_social','shop_member_line','shop_member_points',
    'shop_pack','shop_pack_tickets','shop_prices','shop_banner','shop_hero','shop_events','shop_orders'];
  t text; n bigint;
begin
  if p_token is null or encode(sha256(convert_to(p_token, 'UTF8')), 'hex') <> 'a112b60d25202cc845efbabe4889433869055d001d762a2ffb4a51d7e8166ea4' then
    raise exception 'unauthorized';
  end if;
  if p_table = '_wipe' then
    for i in reverse array_length(tables, 1)..1 loop execute format('delete from public.%I where true', tables[i]); end loop;
    return jsonb_build_object('wiped', array_length(tables, 1));
  end if;
  if not (p_table = any (tables)) then raise exception 'unknown table'; end if;
  execute format('insert into public.%I overriding system value select * from jsonb_populate_recordset(null::public.%I, $1)', p_table, p_table) using p_rows;
  get diagnostics n = row_count;
  if p_table = 'spin_audit' then
    perform setval(pg_get_serial_sequence('public.spin_audit', 'id'), greatest((select coalesce(max(id), 0) from public.spin_audit), 1));
  end if;
  execute format('select count(*) from public.%I', p_table) into n;
  return jsonb_build_object('table', p_table, 'rows', n);
end $$;
revoke all on function public.bolt_import(text, text, jsonb) from public;
grant execute on function public.bolt_import(text, text, jsonb) to anon;
