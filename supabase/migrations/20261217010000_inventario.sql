-- Inventario de equipos que se alquilan (por ahora, obradores): cuántos tiene EKONO y cuántos
-- estaban en obra antes de cargarse en la app. Los que salen por la app se cuentan solos
-- (pedidos entregados con obrador), así que libres = total − en_obra_previo − en obra por la app.

create table if not exists public.inventario (
  item text primary key check (item in ('obrador')),
  total integer not null check (total between 0 and 10000),
  en_obra_previo integer not null default 0 check (en_obra_previo between 0 and 10000),
  actualizado_en timestamptz not null default now()
);

alter table public.inventario enable row level security;
revoke all on public.inventario from anon, authenticated;
grant select, insert, update, delete on public.inventario to service_role;

-- 43 grandes + 13 chicos = 56; hoy hay 4 libres → 52 en obra cargados antes de la app.
insert into public.inventario (item, total, en_obra_previo) values ('obrador', 56, 52)
on conflict (item) do nothing;
