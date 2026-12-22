import { confirmEmail } from "@/app/auth/actions"
import { AuthShell } from "@/components/auth-shell"
import { EmailRequestForm } from "@/components/account/help-forms"

export const metadata = {
  title: "E-postanızı Doğrulayın | ROSVENA",
  robots: { index: false, follow: false },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ confirm?: string }> }) {
  if ((await searchParams).confirm === "1") {
    return (
      <AuthShell mode="help" title="E-postanızı Doğrulayın" description="Üyelik talebi size aitse e-posta adresinizi doğrulayın.">
        <form action={confirmEmail}>
          <button type="submit" className="min-h-14 w-full rounded-lg bg-[#242321] px-3 text-base font-semibold text-white hover:bg-[#856332]">
            E-postamı Doğrula
          </button>
        </form>
      </AuthShell>
    )
  }

  return (
    <AuthShell mode="help" title="E-postanızı Doğrulayın" description="Doğrulama bağlantısı ulaşmadıysa üyelikte kullandığınız e-posta adresini girin.">
      <EmailRequestForm kind="resend" />
    </AuthShell>
  )
}
