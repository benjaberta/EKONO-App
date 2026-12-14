-- Flota: datos de cada camión y cargas de gasoil (para consumo y costos).
-- Los viajes se cuentan de los pedidos hechos de cada hoja de ruta (no hace falta tabla aparte).

alter table public.camiones
  add column if not exists patente text check (patente is null or length(patente) <= 12),
  add column if not exists marca_modelo text check (marca_modelo is null or length(marca_modelo) <= 80),
  add column if not exists anio int check (anio is null or anio between 1950 and 2100),
  add column if not exists notas text check (notas is null or length(notas) <= 500);

create table if not exists public.cargas_gasoil (
  id uuid primary key default gen_random_uuid(),
  camion_id uuid not null references public.camiones (id) on delete restrict,
  fecha date not null,
  litros numeric(10,2) not null check (litros > 0 and litros <= 2000),
  importe numeric(12,2) check (importe is null or importe >= 0),
  km int check (km is null or km >= 0),
  chofer_id uuid references public.choferes (id) on delete set null,
  estacion text check (estacion is null or length(estacion) <= 80),
  nota text check (nota is null or length(nota) <= 300),
  creado_en timestamptz not null default now()
);
create index if not exists cargas_gasoil_camion_fecha_idx on public.cargas_gasoil (camion_id, fecha);
create index if not exists cargas_gasoil_chofer_idx on public.cargas_gasoil (chofer_id);
create index if not exists pedidos_hecho_ruta_idx on public.pedidos (ruta_fecha) where estado in ('entregado', 'retirado');

alter table public.cargas_gasoil enable row level security;
revoke all on public.cargas_gasoil from anon, authenticated;
-- En este proyecto las tablas nuevas no dan permisos solas: el servidor (service role) los necesita explícitos.
grant select, insert, update, delete on public.cargas_gasoil to service_role;
