-- Combo obrador + baño químico: precio por mes cuando se piden juntos (tarifa aparte, se
-- edita igual que las demás). Además, el baño químico pasa a $120.000 por mes.

alter table public.tarifas drop constraint if exists tarifas_item_check;
alter table public.tarifas add constraint tarifas_item_check
  check (item in ('volquete', 'obrador', 'tierra_negra', 'tierra_colorada', 'tierra_mezcla', 'bano', 'movimiento_suelo', 'retiro_volquete', 'combo_obrador_bano'));

update public.tarifas set vigente_hasta = '2026-12-16'
  where item = 'bano' and tipo_cliente = 'particular' and empresa_id is null and vigente_hasta is null and precio_unitario = 110000;

insert into public.tarifas (item, tipo_cliente, empresa_id, precio_unitario, unidad, vigente_desde)
values
  ('bano', 'particular', null, 120000, 'mes', '2026-12-17'),
  ('combo_obrador_bano', 'particular', null, 250000, 'mes', '2026-12-17');
