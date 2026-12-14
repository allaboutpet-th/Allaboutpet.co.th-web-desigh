-- =====================================================================================================
-- Pay through LINE OA (new site): orders, prices the server trusts, and what the LINE webhook needs.
--   customer (anon):  shop_order_create  -> order number + secret key, total worked out here from shop_prices
--                     shop_order_status  -> status with that key (the order page polls it)
--   LINE webhook (Vercel api/line-webhook.js, Supabase secret key only): shop_line_link / shop_line_open /
--                     shop_line_paid / shop_line_review
--   staff (PIN session): shop_orders_list / shop_order_set;  manager: shop_set_prices
-- Safe to run more than once.
-- =====================================================================================================

create table if not exists public.shop_prices (
  product_id text not null check (product_id ~ '^[a-z0-9-]{1,60}$'),
  size       int  not null check (size between 0 and 20),
  label      text not null default '',
  name       text not null default '',
  price      int  not null check (price between 1 and 1000000),
  on_sale    boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (product_id, size)
);

create table if not exists public.shop_orders (
  id          uuid primary key default gen_random_uuid(),
  no          text not null unique,
  key         uuid not null default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  items       jsonb not null,
  sub         int not null,
  ship        int not null,
  total       int not null check (total > 0),
  pay         text not null check (pay in ('line', 'cod')),
  how         text not null check (how in ('home', 'pick')),
  store       text not null default '',
  name        text not null,
  phone       text not null,
  addr        text not null default '',
  zip         text not null default '',
  member      text not null default '',
  status      text not null default 'awaiting-payment'
              check (status in ('awaiting-payment', 'slip-check', 'paid', 'cod', 'shipped', 'done', 'cancelled')),
  line_user   text,
  linked_at   timestamptz,
  paid_at     timestamptz,
  slip_ref    text unique,
  slip        jsonb,
  note        text not null default '',
  updated_at  timestamptz not null default now()
);
create index if not exists shop_orders_line_user on public.shop_orders (line_user, created_at desc);
create index if not exists shop_orders_phone on public.shop_orders (phone, created_at desc);

alter table public.shop_prices enable row level security;
alter table public.shop_orders enable row level security;
revoke all on public.shop_orders from anon, authenticated;
revoke all on public.shop_prices from anon, authenticated;
grant select on public.shop_prices to anon, authenticated;
drop policy if exists shop_prices_read on public.shop_prices;
create policy shop_prices_read on public.shop_prices for select using (true);

-- first run only: the catalogue's current prices (managers change them later with shop_set_prices)
insert into public.shop_prices (product_id, size, label, name, price) values
  ('chicken', 0, '1.5 กก.', 'ไก่ & ฟักทอง', 590),
  ('chicken', 1, '3 กก.', 'ไก่ & ฟักทอง', 1090),
  ('chicken', 2, '7 กก.', 'ไก่ & ฟักทอง', 2290),
  ('salmon', 0, '1.5 กก.', 'แซลมอน & มันหวาน', 690),
  ('salmon', 1, '3 กก.', 'แซลมอน & มันหวาน', 1290),
  ('salmon', 2, '7 กก.', 'แซลมอน & มันหวาน', 2690),
  ('lamb', 0, '1.5 กก.', 'แกะ & ถั่วลันเตา', 650),
  ('lamb', 1, '3 กก.', 'แกะ & ถั่วลันเตา', 1190),
  ('lamb', 2, '7 กก.', 'แกะ & ถั่วลันเตา', 2490),
  ('tuna', 0, '1.2 กก.', 'ทูน่า & สาหร่าย', 520),
  ('tuna', 1, '2.5 กก.', 'ทูน่า & สาหร่าย', 990),
  ('duck', 0, '1.2 กก.', 'เป็ด & บลูเบอร์รี่', 560),
  ('duck', 1, '2.5 กก.', 'เป็ด & บลูเบอร์รี่', 1050),
  ('jerky', 0, '100 ก.', 'ไก่อบแห้ง (ขนม)', 189),
  ('jerky', 1, '250 ก.', 'ไก่อบแห้ง (ขนม)', 420),
  ('mousse', 0, 'ซอง 70 ก.', 'มูสทูน่า (อาหารเปียก)', 45),
  ('mousse', 1, 'กล่อง 12 ซอง', 'มูสทูน่า (อาหารเปียก)', 499),
  ('crisps', 0, '60 ก.', 'แซลมอนกรอบ (ขนม)', 159),
  ('crisps', 1, '150 ก.', 'แซลมอนกรอบ (ขนม)', 349),
  ('beef', 0, '2 กก.', 'เนื้อวัว & แครอท', 720),
  ('beef', 1, '8 กก.', 'เนื้อวัว & แครอท', 2490),
  ('puppy', 0, '1 กก.', 'ลูกหมา ไก่ & ข้าว', 390),
  ('puppy', 1, '3 กก.', 'ลูกหมา ไก่ & ข้าว', 1050),
  ('bonito', 0, '30 ก.', 'ปลาโอแห้ง (ขนม)', 129),
  ('bonito', 1, '80 ก.', 'ปลาโอแห้ง (ขนม)', 299),
  ('senior', 0, '1.2 กก.', 'ปลาขาว สูตรสูงวัย', 590),
  ('senior', 1, '2.5 กก.', 'ปลาขาว สูตรสูงวัย', 1090),
  ('dental', 0, '7 ชิ้น', 'ขนมขัดฟัน', 149),
  ('dental', 1, '28 ชิ้น', 'ขนมขัดฟัน', 490),
  ('nano-essence', 0, '20 มล.', 'นาโนแคร์ เอสเซนส์ สเปรย์', 245),
  ('nano-essence', 1, '50 มล.', 'นาโนแคร์ เอสเซนส์ สเปรย์', 520),
  ('nano-plus-gel', 0, '20 ก.', 'นาโน พลัส เจล', 245),
  ('nano-scrub', 0, '280 มล.', 'นาโน สครับ แชมพู', 220),
  ('nano-furr', 0, '280 มล.', 'นาโน เฟอร์ ดีทอกซ์ แชมพู', 235),
  ('nano-mousse', 0, '190 มล.', 'นาโน มูส', 350),
  ('nano-kleans', 0, '250 มล.', 'นาโน คลีนส์ สเปรย์', 350),
  ('nano-freshair', 0, '200 มล.', 'นาโน เฟรช แอร์', 350),
  ('nano-otic', 0, '120 มล.', 'นาโน โอติก น้ำยาเช็ดหู', 220),
  ('nano-softfoam', 0, '190 มล.', 'นาโน ซอฟต์ โฟม', 279),
  ('nano-wipe', 0, '20 แผ่น', 'นาโน ไวพ์ ทิชชู่เปียก', 45),
  ('nano-wipe', 1, '80 แผ่น', 'นาโน ไวพ์ ทิชชู่เปียก', 165),
  ('nano-wipe-nb', 0, '20 แผ่น', 'นาโน ไวพ์ กลิ่นนิวบอร์น', 45),
  ('nano-wipe-nb', 1, '80 แผ่น', 'นาโน ไวพ์ กลิ่นนิวบอร์น', 165),
  ('nano-wipe-mf', 0, '20 แผ่น', 'นาโน ไวพ์ กลิ่นมอร์นิ่งเฟรช', 45),
  ('nano-wipe-mf', 1, '80 แผ่น', 'นาโน ไวพ์ กลิ่นมอร์นิ่งเฟรช', 165),
  ('nano-wipe-pb', 0, '20 แผ่น', 'นาโน ไวพ์ กลิ่นพิงค์บลอสซัม', 45),
  ('nano-wipe-pb', 1, '80 แผ่น', 'นาโน ไวพ์ กลิ่นพิงค์บลอสซัม', 165),
  ('nano-sand', 0, '10 กก. / 12 ลิตร', 'นาโน แซนด์ ทรายแมว', 450),
  ('vfour-fermac', 0, '21 ก.', 'เฟอร์แมค เจล', 275),
  ('vfour-betagen', 0, '21 ก.', 'เบต้าเจน เจล', 275),
  ('vfour-liposil', 0, '21 ก.', 'ไลโปซิล เจล', 275),
  ('biogut', 0, '10 เม็ด', 'ไบโอกัท (10 เม็ด)', 200),
  ('basstasia-dog', 0, '70 มล.', 'บาสตาเซีย อะมิโน บูสเตอร์ สำหรับหมา', 55),
  ('basstasia-cat', 0, '40 มล.', 'บาสตาเซีย อะมิโน บูสเตอร์ สำหรับแมว', 55)
on conflict (product_id, size) do nothing;

-- what the customer and the LINE chat see of an order
create or replace function public._shop_view(o public.shop_orders) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object('no', o.no, 'status', o.status, 'items', o.items, 'sub', o.sub, 'ship', o.ship, 'total', o.total,
    'pay', o.pay, 'how', o.how, 'name', o.name, 'created_at', o.created_at, 'paid_at', o.paid_at, 'linked', o.line_user is not null)
$$;

create or replace function public.shop_order_create(p_items jsonb, p_contact jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare it jsonb; pr shop_prices; q int; items jsonb := '[]'::jsonb; sub int := 0; ship int; o shop_orders;
  how text := p_contact->>'how'; pay text := coalesce(p_contact->>'pay', 'line');
  nm text := regexp_replace(btrim(coalesce(p_contact->>'name', '')), '\s+', ' ', 'g');
  ph text := regexp_replace(coalesce(p_contact->>'phone', ''), '\D', '', 'g');
  ad text := regexp_replace(btrim(coalesce(p_contact->>'addr', '')), '\s+', ' ', 'g');
  zp text := btrim(coalesce(p_contact->>'zip', '')); st text := coalesce(p_contact->>'store', '');
  mb text := left(coalesce(p_contact->>'member', ''), 80); v_no text;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'ตะกร้าว่าง หรือมีสินค้ามากเกินไป'; end if;
  if how not in ('home', 'pick') or pay not in ('line', 'cod') then raise exception 'เลือกวิธีรับของและวิธีชำระเงินใหม่'; end if;
  if length(nm) not between 2 and 80 then raise exception 'กรอกชื่อผู้รับ'; end if;
  if ph !~ '^0[689][0-9]{8}$' then raise exception 'เบอร์มือถือไม่ถูกต้อง'; end if;
  if how = 'home' and (length(ad) not between 10 and 300 or zp !~ '^[0-9]{5}$') then raise exception 'กรอกที่อยู่และรหัสไปรษณีย์ให้ครบ'; end if;
  if how = 'pick' and st !~ '^[a-z0-9-]{2,40}$' then raise exception 'เลือกสาขาที่จะไปรับ'; end if;
  if (select count(*) from shop_orders where phone = ph and status = 'awaiting-payment' and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'มีออเดอร์รอชำระหลายรายการแล้ว ชำระหรือรอสักครู่แล้วลองใหม่';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    q := case when coalesce(it->>'q', '') ~ '^[0-9]{1,3}$' then (it->>'q')::int else 0 end;
    if q not between 1 and 50 or coalesce(it->>'s', '') !~ '^[0-9]{1,2}$' then raise exception 'จำนวนสินค้าไม่ถูกต้อง'; end if;
    select * into pr from shop_prices where product_id = it->>'id' and size = (it->>'s')::int and on_sale;
    if not found then raise exception 'สินค้า % ไม่มีขายแล้ว หรือราคาเปลี่ยน ลบออกจากตะกร้าแล้วลองใหม่', coalesce(it->>'id', ''); end if;
    items := items || jsonb_build_object('id', pr.product_id, 's', pr.size, 'q', q, 'name', pr.name, 'label', pr.label, 'price', pr.price);
    sub := sub + pr.price * q;
  end loop;
  ship := case when how = 'pick' or sub >= 990 then 0 else 50 end;   -- same rule as the site (SHIP_FREE / SHIP in data.js)
  loop
    v_no := 'AAP-' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from shop_orders x where x.no = v_no);
  end loop;
  insert into shop_orders (no, items, sub, ship, total, pay, how, store, name, phone, addr, zip, member, status)
  values (v_no, items, sub, ship, sub + ship, pay, how, case when how = 'pick' then st else '' end, nm, ph,
          case when how = 'home' then ad else '' end, case when how = 'home' then zp else '' end, mb,
          case when pay = 'cod' then 'cod' else 'awaiting-payment' end)
  returning * into o;
  return _shop_view(o) || jsonb_build_object('key', o.key);
end $$;

create or replace function public.shop_order_status(p_no text, p_key uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select _shop_view(o) from shop_orders o where o.no = p_no and o.key = p_key
$$;

-- ---------- LINE webhook (service role only) ----------
-- the customer sent "ชำระออเดอร์ AAP-123456" in the OA chat: tie the order to that LINE user
create or replace function public.shop_line_link(p_no text, p_user text) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare o shop_orders;
begin
  if p_user !~ '^U[0-9a-f]{32}$' then return null; end if;
  select * into o from shop_orders where no = upper(p_no) for update;
  if not found then return null; end if;
  if o.line_user is not null and o.line_user <> p_user then return jsonb_build_object('taken', true); end if;
  if o.line_user is null then update shop_orders set line_user = p_user, linked_at = now(), updated_at = now() where id = o.id returning * into o; end if;
  return _shop_view(o);
end $$;

-- the one order this LINE user still has to pay (a slip picture is matched to it)
create or replace function public.shop_line_open(p_user text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('orders', coalesce(jsonb_agg(_shop_view(o) order by o.created_at desc), '[]'::jsonb))
    from shop_orders o where o.line_user = p_user and o.status in ('awaiting-payment', 'slip-check') and o.created_at > now() - interval '7 days'
$$;

create or replace function public.shop_line_paid(p_no text, p_user text, p_ref text, p_amount numeric, p_slip jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare o shop_orders;
begin
  select * into o from shop_orders where no = p_no and line_user = p_user for update;
  if not found or o.status not in ('awaiting-payment', 'slip-check') then return jsonb_build_object('ok', false, 'why', 'state'); end if;
  if round(p_amount * 100) <> o.total * 100 then return jsonb_build_object('ok', false, 'why', 'amount'); end if;
  if coalesce(p_ref, '') = '' or exists (select 1 from shop_orders where slip_ref = p_ref) then return jsonb_build_object('ok', false, 'why', 'duplicate'); end if;
  update shop_orders set status = 'paid', paid_at = now(), slip_ref = p_ref, slip = p_slip, updated_at = now() where id = o.id returning * into o;
  return jsonb_build_object('ok', true, 'order', _shop_view(o));
end $$;

create or replace function public.shop_line_review(p_no text, p_user text, p_why text, p_slip jsonb) returns void
language sql volatile security definer set search_path = public, pg_temp as $$
  update shop_orders set status = 'slip-check', slip = coalesce(p_slip, slip), note = left(coalesce(p_why, ''), 300), updated_at = now()
   where no = p_no and line_user = p_user and status = 'awaiting-payment'
$$;

-- ---------- back office ----------
create or replace function public.shop_orders_list(p_token uuid, p_limit int default 200) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token);
begin
  return coalesce((select jsonb_agg(_shop_view(o) || jsonb_build_object('phone', o.phone, 'addr', o.addr, 'zip', o.zip, 'store', o.store,
      'note', o.note, 'slip_ref', o.slip_ref, 'member', o.member) order by o.created_at desc)
    from (select * from shop_orders order by created_at desc limit least(greatest(p_limit, 1), 500)) o), '[]'::jsonb);
end $$;

-- staff moves an order on: paid by hand (slip checked by eye), shipped, done, cancelled
create or replace function public.shop_order_set(p_token uuid, p_no text, p_status text, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token); o shop_orders;
begin
  if p_status not in ('paid', 'shipped', 'done', 'cancelled') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  select * into o from shop_orders where no = p_no for update;
  if not found then raise exception 'ไม่พบออเดอร์ %', p_no; end if;
  if o.status = 'cancelled' or (o.status = 'done' and p_status <> 'done') then raise exception 'ออเดอร์นี้ปิดไปแล้ว'; end if;
  update shop_orders set status = p_status, note = coalesce(left(p_note, 300), note),
         paid_at = case when p_status = 'paid' and paid_at is null then now() else paid_at end, updated_at = now()
   where id = o.id returning * into o;
  insert into spin_audit (who, action, detail) values (s.label, 'order-' || p_status, jsonb_build_object('no', p_no)::text);
  return _shop_view(o);
end $$;

create or replace function public.shop_set_prices(p_token uuid, p_rows jsonb) returns int
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare s spin_staff := _spin_staff(p_token); r jsonb; n int := 0;
begin
  perform _spin_manager(s);
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 2000 then raise exception 'ข้อมูลราคาไม่ถูกต้อง'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if coalesce(r->>'id', '') !~ '^[a-z0-9-]{1,60}$' or coalesce(r->>'s', '') !~ '^[0-9]{1,2}$' or coalesce(r->>'price', '') !~ '^[0-9]{1,7}$' then
      raise exception 'ราคาไม่ถูกต้อง: %', r; end if;
    insert into shop_prices (product_id, size, label, name, price, on_sale, updated_at)
    values (r->>'id', (r->>'s')::int, left(coalesce(r->>'label', ''), 60), left(coalesce(r->>'name', ''), 120), (r->>'price')::int, coalesce((r->>'on')::boolean, true), now())
    on conflict (product_id, size) do update set label = excluded.label, name = excluded.name, price = excluded.price, on_sale = excluded.on_sale, updated_at = now();
    n := n + 1;
  end loop;
  insert into spin_audit (who, action, detail) values (s.label, 'prices', jsonb_build_object('rows', n)::text);
  return n;
end $$;

do $$ declare f text;
begin
  foreach f in array array['_shop_view(public.shop_orders)', 'shop_line_link(text,text)', 'shop_line_open(text)',
      'shop_line_paid(text,text,text,numeric,jsonb)', 'shop_line_review(text,text,text,jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['shop_line_link(text,text)', 'shop_line_open(text)', 'shop_line_paid(text,text,text,numeric,jsonb)', 'shop_line_review(text,text,text,jsonb)'] loop
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['shop_order_create(jsonb,jsonb)', 'shop_order_status(text,uuid)', 'shop_orders_list(uuid,int)',
      'shop_order_set(uuid,text,text,text)', 'shop_set_prices(uuid,jsonb)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
