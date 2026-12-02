import { createClient, SupabaseClient } from "@supabase/supabase-js";

let _supabaseAdminInstance: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase client initialized with the service role key.
 * Fails closed if SUPABASE_SERVICE_ROLE_KEY is missing so privileged queries never
 * silently downgrade to the public anon key.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (_supabaseAdminInstance) return _supabaseAdminInstance;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL must be set in environment.");
  }

  if (!serviceRoleKey) {
    throw new Error(
      "CRITICAL: SUPABASE_SERVICE_ROLE_KEY environment variable is required for server-side database operations."
    );
  }

  _supabaseAdminInstance = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return _supabaseAdminInstance;
}
