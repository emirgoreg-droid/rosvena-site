import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { UserRound, LogOut } from "lucide-react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { createClient } from "@/lib/supabase/server"
import { logout } from "@/app/auth/actions"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Hesabım | ROSVENA",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function AccountPage() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    redirect("/giris-yap")
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", data.user.id)
    .maybeSingle()

  const fullName = [
    profile?.first_name,
    profile?.last_name,
  ].filter(Boolean).join(" ")

  return (
    <div className="min-h-screen bg-[#F5F4F1]">
      <Header />

      <main className="mx-auto min-h-[55vh] max-w-[1440px] px-4 py-12 md:px-8">
        <h1 className="font-serif text-3xl text-[#242321]">
          Hesabım
        </h1>

        <div className="mt-8 rounded-2xl border border-[#E2DED7] bg-[#FCFBF9] p-6 md:p-8">

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EAE1D3] text-[#957344]">
              <UserRound size={28} strokeWidth={1.5} />
            </div>

            <div className="min-w-0">
              <h2 className="font-serif text-2xl text-[#242321]">
                Hoş Geldiniz{fullName ? `, ${fullName}` : ""}
              </h2>

              <p className="mt-1 break-all text-sm text-[#77736D]">
                {data.user.email}
              </p>
            </div>
          </div>

          <p className="mt-6 text-sm leading-6 text-[#77736D]">
            {profileError || !profile ? "Profil bilgileriniz şu anda alınamıyor." : "ROSVENA müşteri paneliniz hazırlanıyor."}
          </p>

          <form action={logout} className="mt-6">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg border border-[#DCD7CF] px-5 py-3 text-sm text-[#51483D] hover:border-[#B58B55]"
            >
              <LogOut size={16} />
              Çıkış Yap
            </button>
          </form>

        </div>
      </main>

      <Footer />
    </div>
  )
}
