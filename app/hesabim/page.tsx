import type { Metadata } from "next"
import { redirect } from "next/navigation"
import Link from "next/link"
import { UserRound, LogOut, MapPin, Package, Heart, ShieldCheck, Mail, ArrowUpRight } from "lucide-react"
import { Addresses, Preferences, ProfileForm } from "@/components/account/settings"
import { AccountFavorites } from "@/components/favorites-provider"
import { formatPrice } from "@/lib/products"
import { orderStatus } from "@/lib/orders"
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

const sections = [
  { id: "profil", title: "Kişisel Bilgilerim", icon: UserRound },
  { id: "adresler", title: "Adreslerim", icon: MapPin },
  { id: "siparisler", title: "Siparişlerim", icon: Package },
  { id: "favoriler", title: "Favorilerim", icon: Heart },
  { id: "guvenlik", title: "Güvenlik", icon: ShieldCheck },
  { id: "iletisim", title: "İletişim Tercihleri", icon: Mail },
] as const

function Details({ rows }: { rows: [string, string | undefined | null][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="min-w-0 border-b border-[#E2DED7] pb-4">
          <dt className="text-sm text-[#68625B]">{label}</dt>
          <dd className="mt-2 font-medium [overflow-wrap:anywhere]">{value?.trim() || "Belirtilmedi"}</dd>
        </div>
      ))}
    </dl>
  )
}

export default async function AccountPage(props: {
  searchParams?: Promise<{ bolum?: string | string[] }>
}) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect("/giris-yap")

  const requested = (await props.searchParams)?.bolum
  const section = sections.find(item => item.id === requested) ?? sections[0]
  const { id, icon: Icon } = section
  const result = await supabase.from("profiles")
    .select("first_name, last_name, phone")
    .eq("id", user.id)
    .maybeSingle()
  const profile = result.error ? null : result.data
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ")

  const orders = id === "siparisler" ? await supabase.from("orders")
    .select("id,order_number,order_status,subtotal_kurus,created_at")
    .eq("user_id",user.id).order("created_at",{ascending:false}) : null
  const addresses = id === "adresler" ? await supabase.from("customer_addresses")
    .select("id, title, recipient, phone, city, district, neighborhood, street, postal_code, is_default")
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at")
    .order("id") : null

  const preferences = id === "iletisim" ? await supabase.from("customer_consents")
    .select("email_marketing, sms_marketing")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle() : null

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F1] text-[#242321]">
      <Header />
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-9 md:px-8 md:py-14">
        <h1 className="font-serif text-3xl md:text-4xl">Hesabım</h1>
        <p className="mt-2 text-[#68625B] [overflow-wrap:anywhere]">
          Hoş geldiniz{fullName && `, ${fullName}`}.
        </p>

        <div className="mt-7 grid items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-8">
          <aside className="rounded-2xl border border-[#E2DED7] bg-[#FCFBF9] p-3">
            <nav aria-label="Hesap menüsü" className="grid grid-cols-2 gap-1 lg:grid-cols-1">
              {sections.map(({ id: key, title, icon: ItemIcon }) => (
                <Link
                  key={key}
                  href={key === "profil" ? "/hesabim" : `/hesabim?bolum=${key}`}
                  prefetch={false}
                  aria-current={key === id ? "page" : undefined}
                  className="flex min-h-12 items-center gap-2 rounded-xl px-2 py-2 text-sm text-[#51483D] hover:bg-[#F5F4F1] aria-[current=page]:bg-[#EAE1D3] aria-[current=page]:font-medium sm:gap-3 sm:px-4"
                >
                  <ItemIcon size={18} aria-hidden className="shrink-0" />
                  <span className="[overflow-wrap:anywhere]">{title}</span>
                </Link>
              ))}
            </nav>
            <form action={logout} className="mt-2 border-t border-[#E2DED7] pt-2">
              <button type="submit" className="flex min-h-12 w-full items-center gap-3 rounded-xl px-4 text-sm text-[#51483D] hover:bg-[#F5F4F1]">
                <LogOut size={18} aria-hidden /> Çıkış Yap
              </button>
            </form>
          </aside>

          <section aria-labelledby="account-title" className="min-w-0 rounded-2xl border border-[#E2DED7] bg-[#FCFBF9] p-5 md:p-9">
            <div className="mb-8 flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#EAE1D3] text-[#856332]">
                <Icon size={23} strokeWidth={1.5} aria-hidden />
              </span>
              <h2 id="account-title" className="font-serif text-2xl">{section.title}</h2>
            </div>

            {id === "profil" && (
              <>
                {!profile && <p role="status" className="mb-5">Profil bilgileriniz şu anda alınamıyor.</p>}
                {profile ? <ProfileForm key={user.id} owner={user.id} profile={profile} email={user.email} />
                  : <Details rows={[["E-posta adresi", user.email]]} />}
              </>
            )}
            {id === "guvenlik" && (
              <>
                <Details rows={[
                  ["E-posta adresi", user.email],
                  ["E-posta doğrulaması", user.email_confirmed_at ? "Doğrulandı" : "Doğrulanmadı"],
                ]} />
                <h3 className="mt-7 font-serif text-xl">Şifre yenileme</h3>
                <p className="mt-2 text-sm leading-6 text-[#68625B]">
                  Şifrenizi yenilemek için çıkış yapın ve giriş sayfasında “Şifremi Unuttum” bağlantısını seçin.
                  E-postanıza gelen bağlantıyı aynı tarayıcıda açın.
                </p>
              </>
            )}
            {id === "iletisim" && (
              preferences?.error ? <p>İletişim tercihleriniz şu anda alınamıyor.</p> :
              preferences?.data ? (
                <Preferences key={user.id} owner={user.id} email={preferences.data.email_marketing} sms={preferences.data.sms_marketing} />
              ) : <p>Henüz kayıtlı bir iletişim tercihiniz bulunmuyor.</p>
            )}
            {id === "adresler" && (addresses?.error || !addresses?.data
              ? <p role="status">Adresleriniz şu anda alınamıyor. Lütfen daha sonra tekrar deneyin.</p>
              : <Addresses key={user.id} owner={user.id} rows={addresses.data} />
            )}
            {id === "siparisler" && (orders?.error ? <p>Siparişleriniz alınamadı.</p>
              : orders?.data?.length ? orders.data.map(order=>(
                <Link key={order.id} href={`/hesabim/siparisler/${order.id}`}
                  className="block break-all border-b border-[#E2DED7] py-4 text-sm leading-7">
                  {order.order_number}<br/>{orderStatus(order.order_status)} · {formatPrice(order.subtotal_kurus)} · Detaylar
                </Link>
              )) : <p>Henüz siparişiniz yok. <Link className="underline" href="/urunler">Ürünleri keşfet</Link></p>)}
            {id === "favoriler" && (
              <div className="rounded-xl bg-[#F5F4F1] px-5 py-10 text-center">
                <p className="mx-auto max-w-sm leading-7 text-[#51483D]">
                  {id === "favoriler" && <AccountFavorites userId={user.id} />}
                </p>
                  <Link href={id === "favoriler" ? "/favoriler" : "/urunler"}
                    className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-lg bg-[#242321] px-5 text-sm text-white hover:bg-[#856332]">
                    {id === "favoriler" ? "Favorilerimi Gör" : "Ürünleri Keşfet"} <ArrowUpRight size={16} aria-hidden />
                  </Link>
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
