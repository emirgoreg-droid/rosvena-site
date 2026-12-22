import "server-only"

import { getSiteUrl } from "@/lib/supabase/site-url"

type TurnstileAction =
  | "login"
  | "register"
  | "recovery"
  | "resend"

type TurnstileResponse = {
  success?: boolean
  hostname?: string
  action?: string
}

export async function verifyTurnstile(
  token: unknown,
  expectedAction: TurnstileAction
): Promise<boolean> {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 2048
  ) {
    return false
  }

  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()

  if (!secret) {
    console.error("Turnstile configuration is missing.")
    return false
  }

  try {
    const expectedHostname = new URL(getSiteUrl()).hostname

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          secret,
          response: token,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    )

    if (!response.ok) {
      return false
    }

    const result: TurnstileResponse = await response.json()

    return (
      result.success === true &&
      result.hostname === expectedHostname &&
      result.action === expectedAction
    )
  } catch {
    console.error("Turnstile verification failed.")
    return false
  }
}
