-- "Nuevo" en el panel: un pedido queda sin ver hasta que alguien lo abre.
-- Los pedidos que ya existían se marcan como vistos para empezar de cero.
alter table public.pedidos add column if not exists visto_en timestamptz;
update public.pedidos set visto_en = now() where visto_en is null;
create index if not exists pedidos_sin_ver_idx on public.pedidos (creado_en) where visto_en is null;
