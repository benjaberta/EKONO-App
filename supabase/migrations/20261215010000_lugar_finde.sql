-- Ordenanza municipal: un volquete en la calle no puede pasar el fin de semana en la vía pública.
-- Dónde eligió el cliente dejarlo (terreno, vereda, lote o coordinar con EKONO).
alter table public.pedidos add column if not exists lugar_finde text
  check (lugar_finde in ('terreno', 'vereda', 'lote', 'coordinar'));
