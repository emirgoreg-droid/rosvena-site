import { NextRequest, NextResponse } from "next/server"
import { getSiteUrl } from "@/lib/supabase/site-url"

// GET yalnızca bağlantıyı hazırlar. E-posta tarayıcısı OTP'yi tüketmez.
export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const hash = params.get("token_hash")
  const valid = params.get("type") === "email" && params.getAll("type").length === 1 &&
    params.getAll("token_hash").length === 1 && hash && /^[A-Za-z0-9_-]{32,256}$/.test(hash)
  const path = valid ? "/e-posta-dogrula?confirm=1" : "/giris-yap?verification=failed"
  const response = NextResponse.redirect(new URL(path, getSiteUrl()), 303)
  response.headers.set("Cache-Control", "private, no-store")
  response.headers.set("Referrer-Policy", "no-referrer")
  if (valid && hash) {
    response.cookies.set("__Host-rosvena-confirm", hash, {
      httpOnly: true, secure: true, path: "/", sameSite: "lax", maxAge: 600,
    })
  }
  return response
}
