import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server Supabase client. Service-role ONLY (bypasses RLS). RLS is locked so the
 * anon key reads/writes nothing — all data access goes through this server client,
 * reached via cookie-gated API routes. Returns null when unconfigured so callers
 * fall back to the bundled default dataset (the no-DB seed/dev story).
 */
export function getServerSupabase(): SupabaseClient | null {
  // SUPABASE_URL (sin prefijo público) tiene prioridad; NEXT_PUBLIC_SUPABASE_URL queda
  // como alternativa. Se recortan espacios/saltos de línea y "/" o "/rest/v1" finales,
  // que provocan "Invalid path specified in request URL".
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/rest\/v1\/?$/, "")
    .replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}
