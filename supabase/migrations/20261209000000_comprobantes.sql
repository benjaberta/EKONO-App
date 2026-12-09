-- Comprobantes de transferencia que sube el cliente desde /pedido/[codigo].
-- Los archivos van a un bucket privado: solo el servidor (service role) firma
-- enlaces de subida y de lectura. Nadie puede listar ni leer con la clave pública.

alter table public.pedidos
  add column if not exists comprobante_path text,
  add column if not exists comprobante_subido_en timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comprobantes',
  'comprobantes',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
