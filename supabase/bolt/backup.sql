-- Lets the Cloudflare Worker read a copy of the database once a day. It sends a key it made itself in x-backup-key;
-- only that key's sha256 is stored here.
create or replace function public.backup_export(p_part text, p_page int default 0)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  k text := coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-backup-key';
  t text; rows jsonb; out jsonb := '{}';
begin
  if k is null or encode(sha256(convert_to(k, 'UTF8')), 'hex') <> '__FINGERPRINT__' then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_part = 'archive' then
    select coalesce(jsonb_agg(to_jsonb(a) order by a.id), '[]') into out
      from (select * from aap_archive order by id limit 500 offset 500 * greatest(p_page, 0)) a;
    return out;
  end if;
  -- every website table, except short-lived sign-in state
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname ~ '^(shop|spin)_'
      and c.relname not in ('shop_auth_rate', 'shop_member_pending', 'shop_member_sessions', 'spin_sessions', 'spin_login_fails') order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into rows;
    out := out || jsonb_build_object(t, rows);
  end loop;
  return out;
end $$;
revoke all on function public.backup_export(text, int) from public;
grant execute on function public.backup_export(text, int) to anon;
