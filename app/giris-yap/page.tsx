import { cookies } from "next/headers"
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

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ password?: string; verification?: string }> }) {
  const query = await searchParams
  const notice = (await cookies()).get("__Host-rosvena-notice")?.value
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
      {query.password === "updated" && notice === "password" && (
        <p role="status" className="mb-5 text-sm text-[#51483D]">Şifreniz yenilendi. Yeni şifrenizle giriş yapabilirsiniz.</p>
      )}
      {query.verification === "confirmed" && notice === "confirmed" && (
        <p role="status" className="mb-5 text-sm text-[#51483D]">E-posta adresiniz doğrulandı. Giriş yapabilirsiniz.</p>
      )}
      {query.verification === "failed" && (
        <p role="alert" className="mb-5 text-sm text-red-800">Doğrulama bağlantısı geçersiz veya süresi dolmuş. Yeni bir bağlantı isteyebilirsiniz.</p>
      )}
      <LoginForm />
    </AuthShell>
  )
}
