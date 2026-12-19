"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getSiteUrl } from "@/lib/supabase/site-url"

export type AuthState = {
  error?: string
  success?: string
}

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
})

export async function login(
  _previousState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  })

  if (!parsed.success) {
    return {
      error: "Lütfen e-posta adresinizi ve şifrenizi kontrol edin.",
    }
  }

  const supabase = await createClient()

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return {
      error: "Giriş yapılamadı. Bilgilerinizi ve e-posta doğrulamanızı kontrol edin.",
    }
  }

  redirect("/hesabim")
}

export async function logout() {
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut()

  if (error) {
    throw new Error("Oturum kapatılamadı.")
  }

  redirect("/giris-yap")
}

const registerSchema = z.object({
  firstName: z.string().trim().min(2).max(100),
  lastName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30)
    .transform((value) => value.replace(/[\s()-]/g, ""))
    .refine(
      (value) => /^(?:\+90|90|0)?5\d{9}$/.test(value),
      { message: "Geçerli bir cep telefonu numarası girin." }
    )
    .transform((value) => "+90" + value.slice(-10)),
  password: z.string()
    .min(12)
    .max(72)
    .regex(/[A-Z]/)
    .regex(/[a-z]/)
    .regex(/[0-9]/)
    .refine((value) => new TextEncoder().encode(value).length <= 72),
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
  const email = customer.email.toLowerCase()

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

  const genericError: AuthState = {
    error: "Kayıt işlemi tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
  }

  const genericSuccess: AuthState = {
    success: "E-posta adresinizi kontrol edin. Doğrulama bağlantısı gönderilmişse bağlantıyı kullanarak hesabınızı etkinleştirebilirsiniz.",
  }

  try {
    const siteUrl = getSiteUrl()
    const admin = createAdminClient()
    const supabase = await createClient()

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

      console.error("Registration creation failed:", error.code)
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

    const { error: emailError } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: `${siteUrl}/auth/confirm`,
      },
    })

    if (emailError) {
      console.error("Registration email failed:", emailError.code)
      return genericError
    }

    return genericSuccess
  } catch {
    console.error("Unexpected registration failure")
    return genericError
  }
}
