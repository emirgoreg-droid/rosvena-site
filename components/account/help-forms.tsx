"use client"

import Link from "next/link"
import { useActionState, useEffect, useRef, useState } from "react"
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react"
import { requestRecovery, resendVerification, resetPassword, type AuthState } from "@/app/auth/actions"
import { TurnstileWidget } from "./turnstile-widget"
import { useTurnstileForm } from "./use-turnstile-form"

const inputClass = "h-14 w-full rounded-lg border-2 border-[#C8C0B4] bg-white pl-12 pr-4 text-base font-medium text-[#242321] outline-none transition-colors placeholder:font-normal placeholder:text-[#716B62] hover:border-[#A69B8C] focus:border-[#B58B55] focus:ring-2 focus:ring-[#B58B55]/20"
const labelClass = "block text-sm font-semibold text-[#242321]"
const iconClass = "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#94703D]"
const buttonClass = "flex min-h-14 w-full items-center justify-center rounded-lg border border-[#242321] bg-[#242321] px-3 py-3 text-base font-semibold text-white shadow-sm transition-colors hover:border-[#856332] hover:bg-[#856332] disabled:cursor-not-allowed disabled:opacity-60"
const linkClass = "block text-center text-sm font-semibold text-[#856332] underline-offset-4 hover:underline"

function Notice({ state }: { state: AuthState }) {
  if (state.error) return <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">{state.error}</p>
  if (state.success) return <p role="status" className="rounded-lg border border-green-300 bg-green-50 p-4 text-sm text-green-800">{state.success}</p>
  return null
}

export function EmailRequestForm({ kind }: { kind: "resend" | "recovery" }) {
  const recovery = kind === "recovery"
  const [state, action, pending] = useActionState(recovery ? requestRecovery : resendVerification, {})
  const captcha = useTurnstileForm(pending, true)
  return (
    <form action={action} {...captcha.formEvents} className="space-y-6">
      <div className="space-y-2.5">
        <label className={labelClass} htmlFor="help-email">E-posta Adresiniz</label>
        <div className="relative">
          <Mail size={20} className={iconClass} aria-hidden />
          <input className={inputClass} id="help-email" type="email" name="email"
            placeholder="ornek@email.com" autoComplete="email" maxLength={254} required />
        </div>
      </div>
      <Notice state={state} />
      <TurnstileWidget action={kind} onToken={captcha.setPrimary} resetKey={captcha.resetKey} />
      <input type="hidden" name="turnstileToken" value={captcha.turnstileToken} />
      <TurnstileWidget action={recovery ? "recovery_email" : "resend_email"}
        onToken={captcha.setSecondary} resetKey={captcha.resetKey} appearance="interaction-only" />
      <input type="hidden" name="emailCaptchaToken" value={captcha.emailCaptchaToken} />
      <button className={buttonClass} type="submit" disabled={captcha.disabled}>
        {pending ? "Gönderiliyor..." : recovery ? "Şifre Yenileme Bağlantısı Gönder" : "Doğrulama Bağlantısı Gönder"}
      </button>
      <Link className={linkClass} href="/giris-yap">Giriş sayfasına dön</Link>
    </form>
  )
}

function PasswordField({ name, label }: { name: string; label: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="space-y-2.5">
      <label className={labelClass} htmlFor={name}>{label}</label>
      <div className="relative">
        <LockKeyhole size={20} className={iconClass} aria-hidden />
        <input id={name} name={name} type={visible ? "text" : "password"} className={inputClass + " !pr-14"}
          autoComplete="new-password" minLength={12} maxLength={72} required aria-describedby="password-policy" />
        <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible}
          aria-label={label + (visible ? " alanını gizle" : " alanını göster")}
          className="absolute inset-y-1 right-1 flex w-12 items-center justify-center rounded-md text-[#51483D] hover:bg-[#F0EDE7]">
          {visible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
    </div>
  )
}

export function PasswordResetForm({ flow }: { flow: string | null }) {
  const [state, action, pending] = useActionState(resetPassword, {})
  const [token, setToken] = useState<string | null>(null)
  const processed = useRef<string | null>(null)
  useEffect(() => {
    if (processed.current === flow && flow) return
    processed.current = flow
    const params = new URLSearchParams(location.hash.slice(1))
    const hash = params.get("token_hash") ?? ""
    history.replaceState(history.state, "", location.pathname + location.search)
    setToken(params.getAll("type").length === 1 && params.get("type") === "recovery" &&
      params.getAll("token_hash").length === 1 && /^[a-zA-Z0-9_-]{32,256}$/.test(hash) ? hash : "")
  }, [flow])

  const retry = <Link className={linkClass} href="/sifremi-unuttum">Yeni bağlantı iste</Link>
  if (token === null) return <p role="status">Bağlantı kontrol ediliyor...</p>
  if (!flow || !token) {
    return <div className="space-y-6">
      <p role="alert" className="text-sm text-red-800">Bağlantı geçersiz, süresi dolmuş veya farklı bir tarayıcıda açılmış olabilir.</p>
      {retry}
    </div>
  }
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="type" value="recovery" />
      <input type="hidden" name="flow" value={flow} />
      <input type="hidden" name="token_hash" value={token} />
      <p className="text-sm text-[#51483D]" id="password-policy">
        12–72 karakter kullanın. Şifreniz büyük harf, küçük harf ve rakam içermeli, 72 baytı aşmamalıdır.
      </p>
      <PasswordField name="password" label="Yeni Şifreniz" />
      <PasswordField name="confirmPassword" label="Yeni Şifreniz (Tekrar)" />
      <Notice state={state} />
      <button className={buttonClass} type="submit" disabled={pending}>
        {pending ? "Kaydediliyor..." : "Şifremi Yenile"}
      </button>
      {retry}
    </form>
  )
}
