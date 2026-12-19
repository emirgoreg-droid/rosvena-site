import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getSiteUrl } from "@/lib/supabase/site-url"

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash")
  const type = request.nextUrl.searchParams.get("type")
  const siteUrl = getSiteUrl()

  if (tokenHash && type === "email") {
    const supabase = await createClient()

    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
    })

    if (!error) {
      return NextResponse.redirect(
        new URL("/hesabim", siteUrl)
      )
    }
  }

  return NextResponse.redirect(
    new URL("/giris-yap?verification=failed", siteUrl)
  )
}
