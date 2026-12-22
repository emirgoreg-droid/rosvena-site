import "server-only"

import { createClient } from "@supabase/supabase-js"
import { getSupabaseConfig } from "@/lib/supabase/config"

// Yalnız bu istek boyunca bellekte yaşar. Tarayıcı oturumunu okumaz veya değiştirmez.
export function isolatedClient() {
  const { url, publishableKey } = getSupabaseConfig()
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
