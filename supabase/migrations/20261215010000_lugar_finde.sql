-- Ordenanza municipal: los volquetes no pueden quedar en la vía pública el fin de semana.
-- Volquete en la calle: dónde eligió el cliente dejarlo si lo tiene el finde (opcional).
alter table public.pedidos add column if not exists lugar_finde text;
alter table public.pedidos drop constraint if exists pedidos_lugar_finde_check;
alter table public.pedidos add constraint pedidos_lugar_finde_check
  check (lugar_finde in ('no_finde', 'terreno', 'vereda', 'lote', 'coordinar'));
