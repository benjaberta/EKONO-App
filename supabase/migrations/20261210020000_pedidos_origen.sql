-- Por dónde entró el pedido: la app (web) o cargado a mano en el panel
-- (WhatsApp, teléfono o en persona).
alter table public.pedidos add column if not exists origen text not null default 'web'
  check (origen in ('web', 'whatsapp', 'telefono', 'presencial'));
