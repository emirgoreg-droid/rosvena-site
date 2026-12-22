import "server-only"

import { createHash } from "node:crypto"
import { headers } from "next/headers"
import { getSiteUrl } from "@/lib/supabase/site-url"
import { verifyTurnstile } from "@/lib/security/turnstile"
import { consumeAuthRateLimit } from "@/lib/security/consume-auth-rate-limit"

export async function trustedOrigin() {
  try {
    const h = await headers()
    const origin = h.get("origin")
    const expected = getSiteUrl()

    if (origin === expected) return true

    const name = process.env.CODESPACE_NAME
    const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN

    if (
      process.env.NODE_ENV !== "development" ||
      !name ||
      !domain
    ) {
      return false
    }

    const codespacesHost = `${name}-3000.${domain}`

    return (
      expected === `https://${codespacesHost}` &&
      origin === "http://localhost:3000" &&
      h.get("x-forwarded-host") === codespacesHost &&
      h.get("x-forwarded-proto") === "https" &&
      h.get("sec-fetch-site") === "same-origin"
    )
  } catch {
    return false
  }
}

export function readCaptcha(form: FormData, name = "turnstileToken") {
  const values = form.getAll(name)
  const value = values[0]
  return values.length === 1 && typeof value === "string" &&
    value.length > 0 && value.length <= 2048 && !/\s/.test(value) ? value : null
}

// Aynı tokenla eş zamanlı iki Siteverify/RPC zinciri başlatma.
const verifying = new Set<string>()

// İlk token yalnızca Siteverify'a gider. İkincisini Supabase doğrular.
export async function authorizeEmailAction(
  action: "register" | "resend" | "recovery",
  email: string,
  form: FormData
) {
  const primary = readCaptcha(form)
  const secondary = readCaptcha(form, "emailCaptchaToken")
  if (!primary || !secondary || primary === secondary || !(await trustedOrigin())) return null
  const key = createHash("sha256").update(primary).digest("hex")
  if (verifying.has(key)) return null
  verifying.add(key)
  try {
    if (!(await verifyTurnstile(primary, action))) return null
    return await consumeAuthRateLimit(action, email) ? secondary : null
  } finally {
    verifying.delete(key)
  }
}
