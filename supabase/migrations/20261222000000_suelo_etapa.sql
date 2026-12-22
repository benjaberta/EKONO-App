-- Movimiento de suelo tiene su propia gestión: consulta → presupuesto → trabajo agendado → terminado.
-- suelo_etapa solo se completa en pedidos que son únicamente de movimiento de suelo; null = pedido común.
alter table public.pedidos add column if not exists suelo_etapa text
  check (suelo_etapa in ('para_llamar', 'presupuestado', 'agendado', 'terminado', 'no_se_hizo'));

create index if not exists pedidos_suelo_etapa_idx on public.pedidos (suelo_etapa) where suelo_etapa is not null;
