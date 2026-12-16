-- Sin disponibilidad para la fecha pedida: EKONO propone otra y el cliente la acepta o pide otra.
alter table public.pedidos
  add column if not exists fecha_propuesta date,
  add column if not exists horario_propuesto text check (horario_propuesto in ('todo', 'manana', 'tarde')),
  add column if not exists propuesta_en timestamptz,
  add column if not exists propuesta_respuesta text check (propuesta_respuesta in ('aceptada', 'otra')),
  add column if not exists propuesta_respondida_en timestamptz;
