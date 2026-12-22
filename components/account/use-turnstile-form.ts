"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"

export type Verification = { token: string; valid: () => boolean }

export function useTurnstileForm(pending: boolean, requireEmailToken = false) {
  const [resetKey, setResetKey] = useState(0)
  const [primary, setPrimary] = useState<Verification | null>(null)
  const [secondary, setSecondary] = useState<Verification | null>(null)
  const submitted = useRef(false)
  const ready = !!primary && (!requireEmailToken ||
    (!!secondary && secondary.token !== primary.token))

  const reset = useCallback(() => {
    submitted.current = false
    setPrimary(null)
    setSecondary(null)
    setResetKey(key => key + 1)
  }, [])

  // React'in otomatik form sıfırlaması gerçekleşmezse yanıt sonrası yenile.
  useEffect(() => {
    if (!pending && submitted.current) reset()
  }, [pending, reset])

  function submit(event: FormEvent<HTMLFormElement>) {
    if (pending || submitted.current || !ready || !primary?.valid() ||
        (requireEmailToken && !secondary?.valid())) {
      event.preventDefault()
      return
    }

    const fields = new FormData(event.currentTarget)
    if (fields.get("turnstileToken") !== primary.token ||
        (requireEmailToken && fields.get("emailCaptchaToken") !== secondary?.token)) {
      event.preventDefault()
      reset()
      return
    }
    // React FormData'yı aldıktan sonra sıfırla. Aynı turdaki ikinci gönderimi engelle.
    submitted.current = true
  }

  return {
    resetKey, setPrimary, setSecondary,
    turnstileToken: primary?.token ?? "",
    emailCaptchaToken: secondary?.token ?? "",
    disabled: pending || !ready,
    formEvents: { onSubmit: submit, onReset: reset },
  }
}
