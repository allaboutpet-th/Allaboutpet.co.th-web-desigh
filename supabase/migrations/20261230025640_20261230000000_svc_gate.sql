-- The website's server (Vercel) calls its secret database functions through this gate, because Bolt does not hand out
-- the service_role key. It takes a long random key in the x-proxy-key header; only the key's sha256 is stored here.
create or replace function public.svc(p_fn text, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  k text := coalesce(current_setting('request.headers', true), '{}')::jsonb ->> 'x-proxy-key';
  f record; call text; out jsonb;
begin
  if k is null or length(k) < 32 or encode(sha256(convert_to(k, 'UTF8')), 'hex') <> 'f76637aa99c4f17a18f7d91c1fe7bca8a5ed79328caa1f5fe3b7a21e36ec952e' then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if p_fn is null or not (p_fn = any (array['shop_auth_hit', 'shop_line_link', 'shop_line_open', 'shop_line_paid', 'shop_line_review',
      'shop_member_login', 'shop_member_pending_put', 'shop_member_register', 'shop_member_session', 'shop_member_session_end',
      'shop_member_session_new', 'shop_member_social', 'shop_member_social_register'])) then
    raise exception 'unknown function';
  end if;
  select p.proargnames as names, p.proargtypes::oid[] as types, p.prorettype as ret into strict f
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = p_fn;
  -- named arguments, each cast to the type the function declares
  select coalesce(string_agg(format('%I := %s', f.names[i], case when f.types[i - 1] = 'jsonb'::regtype
      then format('nullif($1->%L, ''null''::jsonb)', f.names[i]) else format('($1->>%L)::%s', f.names[i], format_type(f.types[i - 1], null)) end), ', '), '')
    into call from generate_series(1, cardinality(f.types)) i where p_args ? f.names[i];
  if f.ret = 'void'::regtype then
    execute format('select public.%I(%s)', p_fn, call) using p_args;
    return null;
  end if;
  execute format('select to_jsonb(public.%I(%s))', p_fn, call) into out using p_args;
  return out;
end $$;
revoke all on function public.svc(text, jsonb) from public;
grant execute on function public.svc(text, jsonb) to anon;
