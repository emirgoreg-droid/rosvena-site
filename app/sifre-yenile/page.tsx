import { AuthShell } from "@/components/auth-shell"
import { PasswordResetForm } from "@/components/account/help-forms"
import { canRecover } from "@/lib/security/recovery"

export const metadata = {
  title: "Şifre Yenile | ROSVENA",
  robots: { index: false, follow: false },
}

export default async function Page({ searchParams }: {
  searchParams: Promise<{ flow?: string | string[] }>
}) {
  const { flow } = await searchParams
  const allowed = typeof flow === "string" && await canRecover(flow)
  return (
    <AuthShell mode="help" title="Şifre Yenile" description="Hesabınız için yeni bir şifre belirleyin.">
      <PasswordResetForm flow={allowed ? flow : null} />
    </AuthShell>
  )
}
