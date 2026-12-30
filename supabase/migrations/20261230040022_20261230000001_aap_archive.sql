create table if not exists public.aap_archive (id bigint generated always as identity primary key, t text not null, row jsonb not null);
alter table public.aap_archive enable row level security;
revoke all on public.aap_archive from anon, authenticated;
create or replace function public.aap_archive_put(p_token text, p_table text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  if p_token is null or encode(sha256(convert_to(p_token, 'UTF8')), 'hex') <> '743a0d22f84b8ed48c7aedf88039214e19c0808ddef8a958206d5ec7fcbc0b38' then raise exception 'unauthorized'; end if;
  if p_table = '_wipe' then delete from aap_archive where true; return 0; end if;
  insert into aap_archive (t, row) select p_table, value from jsonb_array_elements(p_rows);
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.aap_archive_put(text, text, jsonb) from public;
grant execute on function public.aap_archive_put(text, text, jsonb) to anon;
