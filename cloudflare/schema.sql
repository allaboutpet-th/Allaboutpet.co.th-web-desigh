create table if not exists snap (t text primary key, body text not null, at integer not null);
create table if not exists orders (no text primary key, req text not null unique, key text not null, at integer not null,
  phone text not null, ip text not null, status text not null, data text not null);
create index if not exists orders_at on orders (at);
create table if not exists fails (ip text not null, at integer not null);
create index if not exists fails_ip on fails (ip, at);
create table if not exists copy (t text primary key, body text not null, at integer not null);
create table if not exists spin (branch text primary key, body text not null, ver integer not null);
