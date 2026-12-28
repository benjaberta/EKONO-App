-- Número pintado de cada volquete que se deja o se retira, con su domicilio: es la planilla diaria
-- que se le pasa a la municipalidad. Lo carga el chofer desde su app o la oficina a mano.
-- Solo el servidor (service role) accede.
create table if not exists public.movimientos_volquete (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  -- Los que salen de un pedido; los que carga la oficina a mano no tienen.
  pedido_id uuid references public.pedidos (id) on delete cascade,
  renglon smallint not null default 1,
  -- null: el mensaje del chofer no lo aclara.
  movimiento text check (movimiento in ('deja', 'lleva', 'recambio')),
  -- null y sin_numero = false: falta cargarlo.
  numero text check (numero ~ '^[0-9]{3,4}$'),
  sin_numero boolean not null default false,
  domicilio text not null check (length(trim(domicilio)) between 1 and 200),
  cliente text check (length(cliente) <= 160),
  chofer text check (length(chofer) <= 80),
  creado_en timestamptz not null default now(),
  check (not (sin_numero and numero is not null)),
  unique (pedido_id, movimiento, renglon)
);
create index if not exists movimientos_volquete_fecha_idx on public.movimientos_volquete (fecha);

alter table public.movimientos_volquete enable row level security;
revoke all on public.movimientos_volquete from anon, authenticated;
grant select, insert, update, delete on public.movimientos_volquete to service_role;
