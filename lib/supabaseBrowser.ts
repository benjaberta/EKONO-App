import { createClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase con la clave pública, para el navegador.
 * Solo se usa para subir el comprobante con un enlace firmado por el servidor:
 * la clave pública no puede leer ni listar el bucket (es privado y sin políticas).
 */
export function supabaseNavegador() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}
