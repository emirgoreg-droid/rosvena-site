"use client"

import { useEffect, useRef, useState } from "react"
import { loadTurnstile, type TurnstileOptions } from "./turnstile-loader"
import type { Verification } from "./use-turnstile-form"

type TurnstileWidgetProps = {
  action: TurnstileOptions["action"]
  onToken: (verification: Verification | null) => void
  resetKey: number
  appearance?: TurnstileOptions["appearance"]
}

export function TurnstileWidget({
  action,
  onToken,
  resetKey,
  appearance = "always",
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading")
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

  useEffect(() => {
    const container = containerRef.current
    if (!siteKey || !container) return

    let active = true
    let current = ""
    let remove: (() => void) | undefined
    setStatus("loading")

    function invalidate() {
      if (!active) return
      current = ""
      onToken(null)
      setStatus("failed")
    }

    async function mount() {
      const api = await loadTurnstile()
      if (!active || !container || !siteKey) return

      const id = api.render(container, {
        sitekey: siteKey,
        action,
        theme: "light",
        language: "tr",
        size: "flexible",
        appearance,
        "response-field": false,
        callback(token) {
          if (!active) return
          if (typeof token !== "string" || !token || token.length > 2048 || /\s/.test(token)) {
            return invalidate()
          }
          current = token
          setStatus("ready")
          onToken({
            token,
            valid() {
              if (!active || current !== token) return false
              try {
                if (!api.isExpired(id) && api.getResponse(id) === token) return true
              } catch {
                // Kaldırılmış veya erişilemeyen widget ile gönderim yapılamaz.
              }
              invalidate()
              return false
            },
          })
        },
        "expired-callback": invalidate,
        "error-callback": invalidate,
        "timeout-callback": invalidate,
      })
      if (!id) return invalidate()
      remove = () => api.remove(id)
      setStatus(previous => previous === "loading" ? "ready" : previous)
    }

    void mount().catch(invalidate)
    return () => {
      active = false
      current = ""
      onToken(null)
      remove?.()
    }
  }, [siteKey, action, onToken, resetKey, appearance, attempt])

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="min-w-0 w-full"
      />

      {status === "loading" && siteKey && (
        <p
          role="status"
          className="text-xs text-[#665E53]"
        >
          Güvenlik doğrulaması yükleniyor...
        </p>
      )}

      {(!siteKey || status === "failed") && (
        <div
          role="alert"
          className="space-y-2 text-xs text-red-700"
        >
          <p>
            Güvenlik doğrulaması tamamlanamadı.
          </p>

          {siteKey && (
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => setAttempt(value => value + 1)}
            >
              Tekrar dene
            </button>
          )}
        </div>
      )}
    </div>
  )
}
