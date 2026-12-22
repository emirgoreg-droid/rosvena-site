import type { ReactNode } from "react"
import Link from "next/link"
import { ShieldCheck, ArrowLeft, LogIn, UserPlus } from "lucide-react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"

interface AuthShellProps {
  mode: "login" | "register" | "help"
  title: string
  description: string
  children: ReactNode
}

export function AuthShell({
  mode,
  title,
  description,
  children,
}: AuthShellProps) {
  const tabClass =
    "flex min-h-[48px] items-center justify-center gap-2 rounded-lg border-2 border-solid px-3 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#94703D]"

  const activeClass =
    "border-[#242321] bg-[#242321] text-[#F1D4A6] shadow-sm"

  const inactiveClass =
    "border-[#B9AD9B] bg-[#EFEEE9] text-[#51483D] hover:border-[#94703D] hover:bg-[#E7E4DE]"

  return (
    <div className="min-h-screen bg-[#EAE8E4]">
      <Header />

      <main className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-8 md:py-12">

        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#51483D] hover:text-[#94703D]"
        >
          <ArrowLeft size={17} />
          Ana Sayfaya Dön
        </Link>

        <div className="mx-auto mt-8 max-w-[520px] md:mt-10">

          <div className="mb-8 text-center">
            <p className="text-xs font-semibold tracking-[0.22em] text-[#856332]">
              ROSVENA AYRICALIKLARI
            </p>

            <h1 className="mt-3 font-serif text-3xl font-semibold text-[#242321] md:text-4xl">
              {title}
            </h1>

            <p className="mt-3 text-sm font-medium leading-6 text-[#514D46]">
              {description}
            </p>
          </div>

          <div className="rounded-2xl border-2 border-[#D0C8BC] bg-white p-5 shadow-[0_8px_30px_rgba(36,35,33,0.06)] md:p-8">

            <nav
              aria-label="Üyelik işlemleri"
              className="mb-8 grid grid-cols-2 gap-2 rounded-xl border-2 border-solid border-[#B9AD9B] bg-[#E7E4DE] p-2"
            >
              <Link
                href="/giris-yap"
                aria-current={mode === "login" ? "page" : undefined}
                className={`${tabClass} ${
                  mode === "login" ? activeClass : inactiveClass
                }`}
              >
                <LogIn size={18} />
                Giriş Yap
              </Link>

              <Link
                href="/uye-ol"
                aria-current={mode === "register" ? "page" : undefined}
                className={`${tabClass} ${
                  mode === "register" ? activeClass : inactiveClass
                }`}
              >
                <UserPlus size={18} />
                Üye Ol
              </Link>
            </nav>

            {children}

            <div className="mt-8 flex items-center justify-center gap-2 border-t border-[#D8D0C4] pt-6">
              <ShieldCheck
                size={19}
                className="text-[#94703D]"
              />
              <span className="text-xs font-medium text-[#51483D]">
                ROSVENA Üyelik Sistemi
              </span>
            </div>

          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
