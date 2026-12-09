-- Dónde se deja el volquete, punto en el mapa y pedidos "lo antes posible".
alter table public.pedidos
  add column if not exists ubicacion_volquete text
    check (ubicacion_volquete in ('calle', 'terreno')),
  add column if not exists latitud double precision
    check (latitud between -90 and 90),
  add column if not exists longitud double precision
    check (longitud between -180 and 180),
  add column if not exists lo_antes_posible boolean not null default false;
