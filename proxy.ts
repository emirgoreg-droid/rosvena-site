import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { getSupabaseConfig } from "@/lib/supabase/config"

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const { url, publishableKey } = getSupabaseConfig()

  const supabase = createServerClient(url, publishableKey, {
    cookieOptions: { secure: true, sameSite: "lax", httpOnly: true, path: "/" },
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })

        const previous = response.cookies.getAll()
        response = NextResponse.next({ request })
        previous.forEach(cookie => response.cookies.set(cookie))
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value)
        }

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  await supabase.auth.getUser()

  response.headers.set("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0")
  return response
}

export const config = {
  matcher: [
    "/hesabim/:path*",
    "/siparis-hazirla/:path*",
    "/yonetim/:path*",
    "/giris-yap/:path*",
    "/uye-ol/:path*",
    "/sifremi-unuttum/:path*",
    "/e-posta-dogrula/:path*",
    "/sifre-yenile/:path*",
  ],
}
