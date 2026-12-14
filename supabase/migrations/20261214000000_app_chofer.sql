-- App del chofer: acceso personal por enlace (se guarda solo el hash del código),
-- quién marcó la parada como hecha, lo cobrado en efectivo y los problemas en la entrega.

alter table public.choferes
  add column if not exists acceso_hash text unique,
  add column if not exists acceso_creado_en timestamptz;

alter table public.pedidos
  add column if not exists hecho_por_chofer_id uuid references public.choferes (id) on delete set null,
  add column if not exists cobrado_monto numeric(12,2) check (cobrado_monto is null or cobrado_monto >= 0),
  add column if not exists cobrado_en timestamptz,
  add column if not exists problema text check (problema is null or length(problema) <= 300),
  add column if not exists problema_en timestamptz;

create index if not exists pedidos_hecho_por_chofer_idx on public.pedidos (hecho_por_chofer_id);
