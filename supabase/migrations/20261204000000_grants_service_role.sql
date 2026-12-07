-- El backend de la app (server actions) usa la clave secreta = rol service_role.
-- Las tablas se crearon sin permisos de lectura/escritura para ese rol, por eso
-- Supabase responde "permission denied". Esto da acceso SOLO al backend:
-- anon y authenticated (el navegador) siguen sin poder leer ni escribir nada.

grant select, insert, update, delete on
  public.pedidos,
  public.pedido_items,
  public.empresas,
  public.tarifas,
  public.cambios_estado_pedido
to service_role;
