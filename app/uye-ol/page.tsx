import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { AuthShell } from "@/components/auth-shell"
import { RegisterForm } from "@/components/account/register-form"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Üye Ol | ROSVENA",
  robots: {
    index: false,
    follow: true,
  },
}

export default async function RegisterPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (!error && data.user) {
    redirect("/hesabim")
  }

  return (
    <AuthShell
      mode="register"
      title="ROSVENA'ya Katılın"
      description="Yaşam alanınıza değer katacak ürünleri keşfedin."
    >
      <RegisterForm />
    </AuthShell>
  )
}
