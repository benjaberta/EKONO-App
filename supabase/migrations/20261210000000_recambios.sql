-- Recambios y retiros de volquetes.
--   tipo = 'nuevo' | 'recambio' | 'retiro'; los dos últimos apuntan al pedido original.
--   Estado 'retirado': el volquete de ese pedido ya no está en la calle.
--   entregado_en: cuándo se entregó (para contar los días que lleva en la calle).

alter type public.estado_pedido add value if not exists 'retirado';

alter table public.pedidos
  add column if not exists tipo text not null default 'nuevo'
    check (tipo in ('nuevo', 'recambio', 'retiro')),
  -- No se puede borrar un pedido que tiene recambios o retiros asociados.
  add column if not exists pedido_origen_id uuid references public.pedidos (id) on delete restrict,
  add column if not exists entregado_en timestamptz;

alter table public.pedidos drop constraint if exists pedidos_origen_segun_tipo;
alter table public.pedidos add constraint pedidos_origen_segun_tipo
  check ((tipo = 'nuevo') = (pedido_origen_id is null));

create index if not exists pedidos_pedido_origen_id_idx on public.pedidos (pedido_origen_id);

-- Pedidos ya entregados: la fecha sale del historial de estados.
update public.pedidos p
set entregado_en = c.creado_en
from (
  select pedido_id, max(creado_en) as creado_en
  from public.cambios_estado_pedido
  where estado_nuevo = 'entregado'
  group by pedido_id
) c
where c.pedido_id = p.id and p.estado = 'entregado' and p.entregado_en is null;

-- Renglón del retiro (se cobra lo que EKONO indique; puede ser 0).
alter table public.pedido_items drop constraint if exists pedido_items_servicio_check;
alter table public.pedido_items add constraint pedido_items_servicio_check
  check (servicio in ('volquete', 'obrador', 'tierra_negra', 'tierra_colorada', 'tierra_mezcla', 'bano', 'movimiento_suelo', 'retiro_volquete'));

alter table public.tarifas drop constraint if exists tarifas_item_check;
alter table public.tarifas add constraint tarifas_item_check
  check (item in ('volquete', 'obrador', 'tierra_negra', 'tierra_colorada', 'tierra_mezcla', 'bano', 'movimiento_suelo', 'retiro_volquete'));
