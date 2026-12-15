-- Protección contra pedidos automáticos: huella de la conexión (hash, nunca la IP en claro)
-- para limitar cuántos pedidos entran desde el mismo lugar en una hora.
alter table public.pedidos add column if not exists conexion_hash text;
create index if not exists pedidos_conexion_hash_idx on public.pedidos (conexion_hash, creado_en) where conexion_hash is not null;
create index if not exists pedidos_whatsapp_creado_idx on public.pedidos (whatsapp, creado_en);
