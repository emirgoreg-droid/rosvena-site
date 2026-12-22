"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getSiteUrl } from "@/lib/supabase/site-url"
import { authorizeEmailAction, readCaptcha, trustedOrigin } from "@/lib/security/auth-guard"
import { isolatedClient } from "@/lib/supabase/isolated"
import { beginRecovery, clearRecovery, finishRecovery, signedOut } from "@/lib/security/recovery"

export type AuthState = {
  error?: string
  success?: string
}

const emailSchema = z.string().trim().email().max(254).toLowerCase()

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
})

// Aynı alan için iki farklı değer geldiğinde ilkini sessizce seçme.
function singleFields(form: FormData, names: string[]) {
  return form instanceof FormData && names.every(name => form.getAll(name).length === 1)
}

export async function login(
  _previousState: AuthState,
  formData: FormData
): Promise<AuthState> {
  if (!singleFields(formData, ["email", "password"])) return { error: "Geçersiz istek." }
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  })

  if (!parsed.success) {
    return {
      error: "Lütfen e-posta adresinizi ve şifrenizi kontrol edin.",
    }
  }

  const token = readCaptcha(formData)
  if (!token || !(await trustedOrigin())) {
    return { error: "Lütfen güvenlik doğrulamasını tamamlayın." }
  }

  const failure = { error: "Giriş yapılamadı. Bilgilerinizi ve e-posta doğrulamanızı kontrol edin." }
  try {
    const supabase = await createClient({ writeCookies: true })
    const { data, error } = await supabase.auth.signInWithPassword({
      ...parsed.data,
      options: { captchaToken: token },
    })
    if (error || !data.session || !data.user) return failure
    await clearRecovery()
  } catch {
    return failure
  }

  redirect("/hesabim")
}

export async function logout() {
  if (!(await trustedOrigin())) throw new Error("Geçersiz istek.")
  await clearRecovery()
  const supabase = await createClient({ writeCookies: true })
  const { error } = await supabase.auth.signOut()

  if (error) {
    throw new Error("Oturum kapatılamadı.")
  }

  redirect("/giris-yap")
}

const passwordSchema = z.string()
  .min(12)
  .max(72)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/[0-9]/)
  .refine((value) => new TextEncoder().encode(value).length <= 72)

const nameSchema = z.string().trim().min(2).max(100).regex(/^[^\x00-\x1f\x7f]+$/)

const registerSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  phone: z.string().trim().max(30)
    .transform((value) => value.replace(/[\s()-]/g, ""))
    .refine(
      (value) => /^(?:\+90|90|0)?5\d{9}$/.test(value),
      { message: "Geçerli bir cep telefonu numarası girin." }
    )
    .transform((value) => "+90" + value.slice(-10)),
  password: passwordSchema,
  confirmPassword: z.string().min(12).max(72),
  termsAccepted: z.literal(true),
  privacyAcknowledged: z.literal(true),
  emailMarketing: z.boolean(),
  smsMarketing: z.boolean(),
}).refine(
  (data) => data.password === data.confirmPassword,
  {
    message: "Şifreler birbiriyle eşleşmiyor.",
    path: ["confirmPassword"],
  }
)

export async function register(
  _previousState: AuthState,
  formData: FormData
): Promise<AuthState> {
  if (!singleFields(formData, [
    "email", "password", "confirmPassword", "firstName", "lastName",
    "phone", "termsAccepted", "privacyAcknowledged",
  ]) || ["emailMarketing", "smsMarketing"].some(name => formData.getAll(name).length > 1)) {
    return { error: "Geçersiz istek." }
  }
  const parsed = registerSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    termsAccepted: formData.get("termsAccepted") === "on",
    privacyAcknowledged: formData.get("privacyAcknowledged") === "on",
    emailMarketing: formData.get("emailMarketing") === "on",
    smsMarketing: formData.get("smsMarketing") === "on",
  })

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.path[0] === "phone"
        ? "Lütfen geçerli bir cep telefonu numarası girin."
        : "Lütfen bilgilerinizi kontrol edin. Şifreleriniz eşleşmeli; en az 12 karakter, bir büyük harf, bir küçük harf ve bir rakam içermelidir.",
    }
  }

  const customer = parsed.data
  const email = customer.email

  const testEmail = process.env.ROSVENA_REGISTRATION_TEST_EMAIL
    ?.trim()
    .toLowerCase()

  if (
    process.env.NODE_ENV !== "development" ||
    !testEmail ||
    email !== testEmail
  ) {
    return {
      error: "Üyelik sistemi henüz kullanıma açılmadı.",
    }
  }

  const emailCaptchaToken = await authorizeEmailAction("register", email, formData)
  if (!emailCaptchaToken) {
    return { error: "Güvenlik doğrulaması tamamlanamadı. Lütfen daha sonra tekrar deneyin." }
  }

  const genericError: AuthState = {
    error: "Kayıt işlemi tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
  }

  const genericSuccess: AuthState = {
    success: "E-posta adresinizi kontrol edin. Doğrulama bağlantısı gönderilmişse bağlantıyı kullanarak hesabınızı etkinleştirebilirsiniz.",
  }

  try {
    const siteUrl = getSiteUrl()
    const admin = createAdminClient()
    const supabase = isolatedClient()

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: customer.password,
      email_confirm: false,
      app_metadata: {
        rosvena_registration: {
          first_name: customer.firstName,
          last_name: customer.lastName,
          phone: customer.phone,
          terms_accepted: customer.termsAccepted,
          privacy_acknowledged: customer.privacyAcknowledged,
          email_marketing: customer.emailMarketing,
          sms_marketing: customer.smsMarketing,
          terms_version: "test-v1",
          privacy_version: "test-v1",
        },
      },
    })

    if (error) {
      if (
        error.code === "email_exists" ||
        error.code === "user_already_exists"
      ) {
        return genericSuccess
      }

      console.error("Registration creation failed")
      return genericError
    }

    if (!data.user) {
      return genericError
    }

    const userId = data.user.id

    const cleanup = await admin.auth.admin.updateUserById(
      userId,
      {
        app_metadata: {
          rosvena_registration: null,
        },
      }
    )

    if (
      cleanup.error ||
      !cleanup.data.user ||
      Object.hasOwn(
        cleanup.data.user.app_metadata,
        "rosvena_registration"
      )
    ) {
      console.error("Registration metadata cleanup failed")

      const rollback = await admin.auth.admin.deleteUser(userId)

      if (rollback.error) {
        console.error("Registration rollback failed")
      }

      return genericError
    }

    // Gönderim sonucu belirsiz olsa bile oluşturulan hesabı silme.
    try {
      await supabase.auth.resend({
        type: "signup",
        email,
        options: {
          emailRedirectTo: `${siteUrl}/auth/confirm`,
          captchaToken: emailCaptchaToken,
        },
      })
    } catch {
      // Kullanıcı bağımsız yeniden gönderim sayfasını kullanabilir.
    }
    return genericSuccess
  } catch {
    return genericError
  }
}

async function requestEmail(kind: "resend" | "recovery", form: FormData): Promise<AuthState> {
  if (!singleFields(form, ["email"])) return { error: "Geçersiz istek." }
  const parsed = emailSchema.safeParse(form.get("email"))
  if (!parsed.success) return { error: "Geçerli bir e-posta adresi girin." }
  const email = parsed.data
  const failure = { error: "İşlem tamamlanamadı. Lütfen daha sonra tekrar deneyin." }
  const response = {
    success: kind === "resend"
      ? "Doğrulama gerekiyorsa bağlantı e-posta adresinize gönderilecektir. Gereksiz e-posta klasörünü de kontrol edin."
      : "Bu adresle bir hesabınız varsa şifre yenileme bağlantısı gönderilecektir. Bağlantıyı 15 dakika içinde bu tarayıcıda açın.",
  }
  try {
    if (kind === "recovery" && !(await signedOut())) return failure
    const captchaToken = await authorizeEmailAction(kind, email, form)
    if (!captchaToken) return failure
    const client = isolatedClient()
    const redirectTo = kind === "recovery"
      ? await beginRecovery(email)
      : getSiteUrl() + "/auth/confirm"

    try {
      if (kind === "recovery") {
        await client.auth.resetPasswordForEmail(email, { redirectTo, captchaToken })
      } else {
        await client.auth.resend({
          type: "signup", email, options: { emailRedirectTo: redirectTo, captchaToken },
        })
      }
    } catch {
      // Sağlayıcı hataları üzerinden hesap varlığını açıklama.
    }
    return response
  } catch {
    return failure
  }
}

export async function resendVerification(_: AuthState, form: FormData) {
  return requestEmail("resend", form)
}

export async function requestRecovery(_: AuthState, form: FormData) {
  return requestEmail("recovery", form)
}

// Yalnız kısa süreli arayüz bildirimi. Yetkilendirme için kullanılmaz.
async function setNotice(value: "password" | "confirmed") {
  const jar = await cookies()
  jar.set("__Host-rosvena-notice", value, {
    httpOnly: true, secure: true, path: "/", sameSite: "lax", maxAge: 60,
  })
}

export async function resetPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const invalid = { error: "Bağlantı geçersiz veya süresi dolmuş olabilir. Yeni bir bağlantı isteyin." }
  if (!singleFields(form, ["type", "flow", "token_hash", "password", "confirmPassword"])) return invalid
  const flow = form.get("flow")
  const token = form.get("token_hash")
  if (form.get("type") !== "recovery" || typeof flow !== "string" ||
      typeof token !== "string" || !/^[a-zA-Z0-9_-]{32,256}$/.test(token) ||
      !(await trustedOrigin())) return invalid

  const password = passwordSchema.safeParse(form.get("password"))
  if (!password.success || password.data !== form.get("confirmPassword")) {
    return { error: "Şifreler eşleşmeli, 12–72 karakter olmalı, 72 baytı aşmamalı ve büyük harf, küçük harf ve rakam içermelidir." }
  }

  try {
    if (!(await finishRecovery(flow, token, password.data))) return invalid
  } catch {
    return invalid
  }
  await setNotice("password")
  redirect("/giris-yap?password=updated")
}

export async function confirmEmail() {
  const failure = "/giris-yap?verification=failed"
  if (!(await trustedOrigin())) redirect(failure)
  const jar = await cookies()
  const name = "__Host-rosvena-confirm"
  const hash = jar.get(name)?.value
  if (!hash || !/^[A-Za-z0-9_-]{32,256}$/.test(hash)) redirect(failure)
  jar.set(name, "", { httpOnly: true, secure: true, path: "/", sameSite: "lax", maxAge: 0 })
  let confirmed = false
  try {
    // Bağlantının açıldığı tarayıcıdaki hesabı değiştirme.
    const client = isolatedClient()
    const { data, error } = await client.auth.verifyOtp({ type: "email", token_hash: hash })
    confirmed = !error && !!data.user?.email_confirmed_at
    if (data.session) await client.auth.signOut({ scope: "local" })
  } catch {
    confirmed = false
  }
  if (confirmed) await setNotice("confirmed")
  redirect(confirmed ? "/giris-yap?verification=confirmed" : failure)
}
