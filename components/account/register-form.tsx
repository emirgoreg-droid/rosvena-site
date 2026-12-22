"use client"

import Link from "next/link"
import { useActionState, useState } from "react"
import {
  UserRound,
  Mail,
  Phone,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react"
import { register, type AuthState } from "@/app/auth/actions"
import { useTurnstileForm } from "./use-turnstile-form"
import { TurnstileWidget } from "@/components/account/turnstile-widget"

const initialState: AuthState = {}

const inputClass =
  "h-14 w-full rounded-lg border-2 border-[#C8C0B4] bg-white pl-12 pr-4 text-base font-medium text-[#242321] outline-none transition-colors placeholder:font-normal placeholder:text-[#716B62] hover:border-[#A69B8C] focus:border-[#B58B55] focus:ring-2 focus:ring-[#B58B55]/20"

const labelClass =
  "block text-sm font-semibold text-[#242321]"

const iconClass =
  "pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#94703D]"

export function RegisterForm() {
  const [state, action, pending] = useActionState(
    register,
    initialState
  )

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)

  const captcha = useTurnstileForm(pending, true)

  return (
    <form action={action} {...captcha.formEvents} className="space-y-6">

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2.5">
          <label htmlFor="firstName" className={labelClass}>
            Adınız
          </label>
          <div className="relative">
            <UserRound size={20} strokeWidth={1.7} className={iconClass} />
            <input
              id="firstName"
              name="firstName"
              autoComplete="given-name"
              placeholder="Adınız"
              minLength={2}
              maxLength={100}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <label htmlFor="lastName" className={labelClass}>
            Soyadınız
          </label>
          <div className="relative">
            <UserRound size={20} strokeWidth={1.7} className={iconClass} />
            <input
              id="lastName"
              name="lastName"
              autoComplete="family-name"
              placeholder="Soyadınız"
              minLength={2}
              maxLength={100}
              required
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        <label htmlFor="register-email" className={labelClass}>
          E-posta Adresiniz
        </label>
        <div className="relative">
          <Mail size={20} strokeWidth={1.7} className={iconClass} />
          <input
            id="register-email"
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
        <label htmlFor="register-phone" className={labelClass}>
          Telefon Numaranız

        </label>
        <div className="relative">
          <Phone size={20} strokeWidth={1.7} className={iconClass} />
          <input
            id="register-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="05XX XXX XX XX"
            maxLength={30}
            required
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-2.5">
        <label htmlFor="register-password" className={labelClass}>
          Şifreniz
        </label>
        <div className="relative">
          <LockKeyhole size={20} strokeWidth={1.7} className={iconClass} />
          <input
            id="register-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{12,72}"
            title="En az 12 karakter, büyük harf, küçük harf ve rakam"
            placeholder="En az 12 karakter"
            minLength={12}
            maxLength={72}
            required
            className={`${inputClass} !pr-14`}
          />
          <button
            type="button"
            aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-1 right-1 flex w-12 items-center justify-center rounded-md text-[#51483D] hover:bg-[#F0EDE7]"
          >
            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        <label htmlFor="confirm-password" className={labelClass}>
          Şifreniz Tekrar
        </label>
        <div className="relative">
          <LockKeyhole size={20} strokeWidth={1.7} className={iconClass} />
          <input
            id="confirm-password"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Şifrenizi tekrar girin"
            minLength={12}
            maxLength={72}
            required
            className={`${inputClass} !pr-14`}
          />
          <button
            type="button"
            aria-label={showConfirmPassword ? "Şifre tekrarını gizle" : "Şifre tekrarını göster"}
            aria-pressed={showConfirmPassword}
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            className="absolute inset-y-1 right-1 flex w-12 items-center justify-center rounded-md text-[#51483D] hover:bg-[#F0EDE7]"
          >
            {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </div>
      </div>

      <div className="space-y-3 border-t border-[#C8BDAE] pt-5">

        <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-[#51483D]">
          <input
            type="checkbox"
            name="termsAccepted"
            required
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#856332]"
          />
          <span>
            <span className="font-semibold text-[#856332]">
              Üyelik Sözleşmesi
            </span>'ni kabul ediyorum.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-[#51483D]">
          <input
            type="checkbox"
            name="privacyAcknowledged"
            required
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#856332]"
          />
          <span>
            <span className="font-semibold text-[#856332]">
              KVKK Aydınlatma Metni
            </span>'ni okudum.
          </span>
        </label>

        <div className="space-y-2 pt-2">
          <p className="text-xs font-medium text-[#665E53]">
            Kampanya bildirimleri (İsteğe bağlı)
          </p>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-[#51483D]">
              <input
                type="checkbox"
                name="emailMarketing"
                className="h-4 w-4 accent-[#856332]"
              />
              E-posta
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-[#51483D]">
              <input
                type="checkbox"
                name="smsMarketing"
                className="h-4 w-4 accent-[#856332]"
              />
              SMS
            </label>
          </div>
        </div>
      </div>

      {state.error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm leading-5 text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {state.error}
        </div>
      )}

      {state.success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-green-300 bg-green-50 p-4 text-sm leading-5 text-green-800">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          {state.success}
        </div>
      )}

      <TurnstileWidget
        action="register"
        onToken={captcha.setPrimary}
        resetKey={captcha.resetKey}
      />

      <input
        type="hidden"
        name="turnstileToken"
        value={captcha.turnstileToken}
      />

      <TurnstileWidget
        action="register_email"
        onToken={captcha.setSecondary}
        resetKey={captcha.resetKey}
        appearance="interaction-only"
      />

      <input
        type="hidden"
        name="emailCaptchaToken"
        value={captcha.emailCaptchaToken}
      />

      <button
        type="submit"
        disabled={captcha.disabled}
        className="flex h-14 w-full items-center justify-center gap-3 rounded-lg border border-[#242321] bg-[#242321] text-base font-semibold text-white shadow-sm transition-colors hover:border-[#856332] hover:bg-[#856332] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? (
          <>
            <LoaderCircle size={19} className="animate-spin" />
            Hesap oluşturuluyor...
          </>
        ) : (
          <>
            Hesap Oluştur
            <ArrowRight size={19} className="text-[#F1D4A6]" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-[#51483D]">
        Zaten hesabınız var mı?{" "}
        <Link
          href="/giris-yap"
          className="font-semibold text-[#856332] underline-offset-4 hover:underline"
        >
          Giriş Yap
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
