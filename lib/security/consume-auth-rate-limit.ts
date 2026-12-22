import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import { createRateLimitSubjectHash, type RateLimitAction } from "@/lib/security/rate-limit"

const RPC_TIMEOUT_MS = 5000

// Her çağrı kota tüketebilir. Belirsiz sonuçlarda aynı işlemi tekrar göndermeyin.
export async function consumeAuthRateLimit(
  action: RateLimitAction,
  email: string
): Promise<boolean> {
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const subjectHash = createRateLimitSubjectHash(action, "email", email)
    const request = createAdminClient()
      .schema("public")
      .rpc("consume_auth_rate_limit", {
        p_action: action,
        p_subject_hash: subjectHash,
      })
      .retry(false)
      .abortSignal(controller.signal)

    const deadline = new Promise<false>((resolve) => {
      timer = setTimeout(() => {
        resolve(false)
        controller.abort()
      }, RPC_TIMEOUT_MS)
    })

    const result = await Promise.race([request, deadline])
    return result !== false && result.error === null && result.data === true
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}
