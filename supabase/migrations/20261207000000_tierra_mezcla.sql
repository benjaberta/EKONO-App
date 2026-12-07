-- Agrega "tierra_mezcla" a los servicios y tarifas permitidos.
alter table public.pedido_items drop constraint pedido_items_servicio_check;
alter table public.pedido_items add constraint pedido_items_servicio_check
  check (servicio = any (array['volquete','obrador','tierra_negra','tierra_colorada','tierra_mezcla','bano']));
alter table public.tarifas drop constraint tarifas_item_check;
alter table public.tarifas add constraint tarifas_item_check
  check (item = any (array['volquete','obrador','tierra_negra','tierra_colorada','tierra_mezcla','bano']));
