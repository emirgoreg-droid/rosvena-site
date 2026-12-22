"use client"

export type TurnstileOptions = {
  sitekey: string
  action: "login" | "register" | "recovery" | "resend" | "recovery_email" | "resend_email" | "register_email"
  theme: "light"
  language: "tr"
  size: "flexible"
  appearance: "always" | "interaction-only"
  "response-field": false
  callback: (token: string) => void
  "expired-callback": () => void
  "error-callback": () => void
  "timeout-callback": () => void
}

export type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string
  remove: (id: string) => void
  getResponse: (id: string) => string | undefined
  isExpired: (id: string) => boolean
}

const scriptId = "rosvena-turnstile"
let loading: Promise<TurnstileApi> | undefined

function currentApi() {
  return (window as Window & { turnstile?: TurnstileApi }).turnstile
}

// Yükleme sayfa geçişlerinde sürer. Widget kaldırılırken ortak betiği silmeyin.
export function loadTurnstile(): Promise<TurnstileApi> {
  const api = currentApi()
  if (api) return Promise.resolve(api)
  if (loading) return loading

  loading = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.getElementById(scriptId)
    const script = existing ?? document.createElement("script")
    const timer = window.setTimeout(fail, 15000)

    function cleanup() {
      window.clearTimeout(timer)
      script.removeEventListener("load", ready)
      script.removeEventListener("error", fail)
    }

    function fail() {
      cleanup()
      script.remove()
      reject(new Error("Turnstile yüklenemedi."))
    }

    function ready() {
      const loaded = currentApi()
      if (!loaded) return fail()
      cleanup()
      resolve(loaded)
    }

    script.addEventListener("load", ready)
    script.addEventListener("error", fail)
    if (!existing && script instanceof HTMLScriptElement) {
      script.id = scriptId
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      script.async = true
      document.head.appendChild(script)
    }
  }).finally(() => {
    loading = undefined
  })
  return loading
}
