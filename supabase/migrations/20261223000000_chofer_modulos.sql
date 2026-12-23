-- Módulos de la app del chofer: gasoil cargado desde el celular, foto de la entrega y avisos.

-- Las cargas del chofer van a la misma tabla que las de la oficina; esto solo dice de dónde vino.
alter table public.cargas_gasoil add column if not exists desde_app boolean not null default false;

-- Foto de cómo quedó el volquete (bucket privado: solo el servidor firma enlaces).
alter table public.pedidos add column if not exists foto_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-entrega', 'fotos-entrega', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

-- Celulares que pidieron avisos.
create table if not exists public.avisos_chofer (
  id uuid primary key default gen_random_uuid(),
  chofer_id uuid not null references public.choferes (id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  creado_en timestamptz not null default now()
);
create index if not exists avisos_chofer_chofer_idx on public.avisos_chofer (chofer_id);

alter table public.avisos_chofer enable row level security;
revoke all on public.avisos_chofer from anon, authenticated;
grant select, insert, update, delete on public.avisos_chofer to service_role;
