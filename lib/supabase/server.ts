import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { getSupabaseConfig } from "./config"

export async function createClient({ writeCookies = false } = {}) {
  const cookieStore = await cookies()
  const { url, publishableKey } = getSupabaseConfig()

  return createServerClient(url, publishableKey, {
    cookieOptions: { secure: true, sameSite: "lax", httpOnly: true, path: "/" },
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        // Sayfalarda yenilemeyi proxy yapar. Giriş ve çıkışta yazma hatasını gizleme.
        if (!writeCookies) return
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options)
        }
      },
    },
  })
}
