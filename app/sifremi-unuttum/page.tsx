import { AuthShell } from "@/components/auth-shell"
import { EmailRequestForm } from "@/components/account/help-forms"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export const metadata = {
  title: "Şifremi Unuttum | ROSVENA",
  robots: { index: false, follow: false },
}

export default async function Page() {
  const client = await createClient()
  const { data } = await client.auth.getUser()
  if (data.user) redirect("/hesabim")
  return (
    <AuthShell mode="help" title="Şifremi Unuttum" description="Şifrenizi yenilemek için e-posta adresinizi girin. Gelen bağlantıyı aynı tarayıcıda açın.">
      <EmailRequestForm kind="recovery" />
    </AuthShell>
  )
}
