"use client"

import Link from "next/link"
import { useActionState, useState } from "react"
import {
  Eye,
  EyeOff,
  LoaderCircle,
  ArrowRight,
  AlertCircle,
  Mail,
  LockKeyhole,
} from "lucide-react"
import { login, type AuthState } from "@/app/auth/actions"
import { useTurnstileForm } from "./use-turnstile-form"
import { TurnstileWidget } from "@/components/account/turnstile-widget"

const initialState: AuthState = {}

const inputClass =
  "h-14 w-full rounded-lg border-2 border-[#C8C0B4] bg-white pl-12 pr-4 text-base font-medium text-[#242321] outline-none transition-colors placeholder:font-normal placeholder:text-[#716B62] hover:border-[#A69B8C] focus:border-[#B58B55] focus:ring-2 focus:ring-[#B58B55]/20"

export function LoginForm() {
  const [state, action, pending] = useActionState(
    login,
    initialState
  )

  const [showPassword, setShowPassword] = useState(false)
  const captcha = useTurnstileForm(pending)

  return (
    <form action={action} {...captcha.formEvents} className="space-y-6">

      <div className="space-y-2.5">
        <label
          htmlFor="login-email"
          className="block text-sm font-semibold text-[#242321]"
        >
          E-posta Adresiniz
        </label>

        <div className="relative">
          <Mail
            size={20}
            strokeWidth={1.7}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#94703D]"
          />

          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="ornek@email.com"
            maxLength={254}
            required
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <label
          htmlFor="login-password"
          className="block text-sm font-semibold text-[#242321]"
        >
          Şifreniz
        </label>

        <div className="relative">

          <LockKeyhole
            size={20}
            strokeWidth={1.7}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#94703D]"
          />

          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Şifrenizi girin"
            maxLength={128}
            required
            className={`${inputClass} !pr-14`}
          />

          <button
            type="button"
            aria-label={
              showPassword
                ? "Şifreyi gizle"
                : "Şifreyi göster"
            }
            aria-pressed={showPassword}
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-1 right-1 flex w-12 items-center justify-center rounded-md text-[#51483D] hover:bg-[#F0EDE7]"
          >
            {showPassword ? (
              <EyeOff size={20} strokeWidth={1.7} />
            ) : (
              <Eye size={20} strokeWidth={1.7} />
            )}
          </button>
        </div>

        <div className="flex justify-end pt-1">
          <Link href="/sifremi-unuttum" className="text-xs font-medium text-[#665E53] underline-offset-4 hover:underline">
            Şifremi unuttum
          </Link>
        </div>
      </div>

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm leading-5 text-red-800"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {state.error}
        </div>
      )}

      <TurnstileWidget
        action="login"
        onToken={captcha.setPrimary}
        resetKey={captcha.resetKey}
      />

      <input
        type="hidden"
        name="turnstileToken"
        value={captcha.turnstileToken}
      />

      <button
        type="submit"
        disabled={captcha.disabled}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-lg border border-[#242321] bg-[#242321] text-base font-semibold text-white shadow-sm transition-colors hover:border-[#856332] hover:bg-[#856332] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? (
          <>
            <LoaderCircle size={19} className="animate-spin" />
            Giriş yapılıyor...
          </>
        ) : (
          <>
            Giriş Yap
            <ArrowRight
              size={19}
              className="text-[#F1D4A6]"
            />
          </>
        )}
      </button>

      <p className="text-center text-sm text-[#51483D]">
        Henüz hesabınız yok mu?{" "}
        <Link
          href="/uye-ol"
          className="font-semibold text-[#856332] underline-offset-4 hover:underline"
        >
          Üye Ol
        </Link>
      </p>

      <p className="text-center text-sm text-[#51483D]">
        <Link href="/e-posta-dogrula" className="font-semibold text-[#856332] underline-offset-4 hover:underline">
          Doğrulama e-postasını tekrar gönder
        </Link>
      </p>
    </form>
  )
}
