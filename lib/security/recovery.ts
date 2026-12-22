import "server-only"

import { randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { isolatedClient } from "@/lib/supabase/isolated"
import { getSiteUrl } from "@/lib/supabase/site-url"
import { recoveryProof } from "@/lib/security/rate-limit"

const name = "__Host-rosvena-recovery"
const options = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const
const lifetime = 15 * 60
const hex = /^[a-f0-9]{64}$/
// Yalnız aynı süreçteki çakışmaları önler. Tek kullanımı Supabase doğrular.
const processing = new Set<string>()

function matches(value: string, expected: string) {
  return hex.test(value) && timingSafeEqual(Buffer.from(value), Buffer.from(expected))
}

export async function clearRecovery() {
  const jar = await cookies()
  if (jar.has(name)) jar.set(name, "", { ...options, maxAge: 0 })
}

export async function signedOut() {
  const client = await createClient()
  const { data, error } = await client.auth.getUser()
  return !data.user && error?.name === "AuthSessionMissingError"
}

export async function beginRecovery(email: string) {
  const flow = randomBytes(32).toString("hex")
  const expires = Date.now() + lifetime * 1000
  const target = recoveryProof(flow, expires, "target", email)
  const proof = recoveryProof(flow, expires, "cookie", target)
  const jar = await cookies()
  jar.set(name, [expires, proof, target].join("."), { ...options, maxAge: lifetime })
  return getSiteUrl() + "/sifre-yenile?flow=" + flow
}

async function recoveryTarget(flow: string) {
  if (!hex.test(flow)) return null
  const value = (await cookies()).get(name)?.value
  if (!value) return null
  const [stamp, proof, target, ...extra] = value.split(".")
  const expires = Number(stamp)
  if (extra.length || String(expires) !== stamp || !Number.isSafeInteger(expires) ||
      expires <= Date.now() || !hex.test(target) ||
      !matches(proof, recoveryProof(flow, expires, "cookie", target))) return null
  return { expires, target }
}

export async function canRecover(flow: string) {
  try {
    return !!(await recoveryTarget(flow)) && await signedOut()
  } catch {
    return false
  }
}

// GET hiçbir OTP tüketmez. Kurtarma oturumu yalnızca bu POST içinde kullanılır.
export async function finishRecovery(flow: string, token: string, password: string) {
  const grant = await recoveryTarget(flow)
  if (!grant || !(await signedOut()) || grant.expires <= Date.now() || processing.has(flow)) return false
  processing.add(flow)
  try {
    return await redeem(grant, flow, token, password)
  } finally {
    processing.delete(flow)
  }
}

async function redeem(
  grant: { expires: number; target: string },
  flow: string,
  token: string,
  password: string
) {
  await clearRecovery()
  const client = isolatedClient()
  const { data, error } = await client.auth.verifyOtp({ type: "recovery", token_hash: token })
  if (error || !data.session) return false

  let updated = false
  try {
    if (!data.session.access_token || !data.user?.id || data.session.user?.id !== data.user.id) {
      return false
    }
    const verified = await client.auth.getUser(data.session.access_token)
    const user = verified.data.user
    if (verified.error || !user?.email || user.id !== data.user.id || Date.now() >= grant.expires ||
        !matches(grant.target, recoveryProof(flow, grant.expires, "target", user.email.trim().toLowerCase()))) {
      return false
    }
    const result = await client.auth.updateUser({ password })
    updated = !result.error && result.data.user?.id === user.id
    return updated
  } finally {
    try {
      const result = await client.auth.signOut({ scope: updated ? "global" : "local" })
      if (result.error) console.error("Kurtarma oturumu kapatılamadı.")
    } catch {
      console.error("Kurtarma oturumu kapatılamadı.")
    }
  }
}
