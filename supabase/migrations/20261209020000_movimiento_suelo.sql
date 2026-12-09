-- Nuevo servicio: movimiento de suelo (tercerizado, gestionado por EKONO).
-- En pedido_items la cantidad son los m² aproximados del trabajo.
alter table public.pedido_items drop constraint if exists pedido_items_servicio_check;
alter table public.pedido_items add constraint pedido_items_servicio_check
  check (servicio in ('volquete', 'obrador', 'tierra_negra', 'tierra_colorada', 'tierra_mezcla', 'bano', 'movimiento_suelo'));

alter table public.tarifas drop constraint if exists tarifas_item_check;
alter table public.tarifas add constraint tarifas_item_check
  check (item in ('volquete', 'obrador', 'tierra_negra', 'tierra_colorada', 'tierra_mezcla', 'bano', 'movimiento_suelo'));
