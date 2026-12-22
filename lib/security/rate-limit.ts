import "server-only"

import { createHmac } from "node:crypto"
import { isIP } from "node:net"
import { z } from "zod"

const actionSchema = z.enum(["login", "register", "resend", "recovery"])
const emailSchema = z.string().email().max(254)

export type RateLimitAction = z.infer<typeof actionSchema>
type SubjectType = "email" | "ip"

function normalizeSubject(type: SubjectType, value: string): string {
  if (typeof value !== "string" || value.length > 512 || /[\x00-\x1f\x7f]/.test(value)) {
    throw new Error("Geçersiz istek sınırı tanımlayıcısı.")
  }
  if (type === "email") {
    const email = value.trim().toLowerCase()
    if (emailSchema.safeParse(email).success) return email
  }

  // IP kaynağının güvenilirliğini çağıran taraf doğrulamalıdır.
  if (type === "ip" && !value.includes("%")) {
    const version = isIP(value)
    if (version === 4) return value
    if (version === 6) return new URL(`http://[${value}]/`).hostname.slice(1, -1)
  }
  throw new Error("Geçersiz istek sınırı tanımlayıcısı.")
}

function getHmacKey(): Buffer {
  const secret = process.env.ROSVENA_RATE_LIMIT_HMAC_SECRET
  // 32 rastgele baytın 64 onaltılık karakterle kodlanmış hali.
  if (!secret || !/^[0-9a-f]{64}$/i.test(secret) || /^(..)\1+$/i.test(secret)) {
    throw new Error("İstek sınırı anahtarı yapılandırması geçersiz.")
  }
  return Buffer.from(secret, "hex")
}

export function createRateLimitSubjectHash(
  action: RateLimitAction,
  type: SubjectType,
  value: string
): string {
  if (!actionSchema.safeParse(action).success) {
    throw new Error("Geçersiz istek sınırı işlemi.")
  }

  const subject = normalizeSubject(type, value)
  const message = JSON.stringify(["rosvena:rate-limit:v1", action, type, subject])
  return createHmac("sha256", getHmacKey()).update(message).digest("hex")
}

// Kota tanımlayıcıları ile kurtarma kanıtlarını ayrı amaç etiketleriyle türet.
export function recoveryProof(
  flow: string,
  expires: number,
  purpose: "target" | "cookie",
  value: string
) {
  const key = createHmac("sha256", getHmacKey()).update("rosvena:recovery:v1").digest()
  return createHmac("sha256", key)
    .update(JSON.stringify([flow, expires, purpose, value]))
    .digest("hex")
}
