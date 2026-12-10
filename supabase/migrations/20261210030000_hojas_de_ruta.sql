-- Hojas de ruta: camiones, choferes, quién va en cada camión cada día (dotaciones)
-- y a qué camión, día y orden se asigna cada pedido.
-- Solo el servidor (service role) accede: RLS activo y sin políticas.

create table if not exists public.camiones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 60),
  activo boolean not null default true,
  orden int not null default 0,
  creado_en timestamptz not null default now()
);

create table if not exists public.choferes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) between 1 and 80),
  whatsapp text not null check (whatsapp ~ '^[0-9]{10,13}$'),
  camion_habitual_id uuid references public.camiones (id) on delete set null,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

-- Si un día no hay filas para un camión, van sus choferes habituales.
create table if not exists public.dotaciones (
  fecha date not null,
  chofer_id uuid not null references public.choferes (id) on delete cascade,
  camion_id uuid not null references public.camiones (id) on delete cascade,
  primary key (fecha, chofer_id)
);

alter table public.pedidos
  add column if not exists camion_id uuid references public.camiones (id) on delete set null,
  add column if not exists ruta_fecha date,
  add column if not exists ruta_orden int;

create index if not exists pedidos_ruta_idx on public.pedidos (ruta_fecha, camion_id, ruta_orden);
create index if not exists choferes_camion_habitual_idx on public.choferes (camion_habitual_id);
create index if not exists dotaciones_camion_idx on public.dotaciones (camion_id);

alter table public.camiones enable row level security;
alter table public.choferes enable row level security;
alter table public.dotaciones enable row level security;
revoke all on public.camiones, public.choferes, public.dotaciones from anon, authenticated;

-- En este proyecto las tablas nuevas no dan permisos solas: el servidor (service role) los necesita explícitos.
grant select, insert, update, delete on public.camiones, public.choferes, public.dotaciones to service_role;
