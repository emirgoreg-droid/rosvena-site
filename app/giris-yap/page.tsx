import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AuthShell } from "@/components/auth-shell"
import { LoginForm } from "@/components/account/login-form"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Giriş Yap | ROSVENA",
  robots: {
    index: false,
    follow: true,
  },
}

export default async function LoginPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (!error && data.user) {
    redirect("/hesabim")
  }

  return (
    <AuthShell
      mode="login"
      title="Hoş Geldiniz"
      description="Hesabınıza giriş yapın, alışverişinize devam edin."
    >
      <LoginForm />
    </AuthShell>
  )
}
