import Link from "next/link"
import { redirect } from "next/navigation"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { createClient } from "@/lib/supabase/server"
import { readCart } from "@/app/sepet/actions"
import { formatPrice } from "@/lib/products"

export const metadata = { title:"Sipariş Hazırlığı | ROSVENA", robots:{index:false,follow:false} }
export const dynamic = "force-dynamic"

export default async function Prepare() {
  const db = await createClient()
  const { data:{ user },error } = await db.auth.getUser()
  if (error || !user) redirect("/giris-yap")
  const [addresses, profile, cart] = await Promise.all([
    db.from("customer_addresses").select("id,title,recipient,phone,city,district,neighborhood,street,postal_code,is_default")
      .eq("user_id",user.id).order("is_default",{ascending:false}),
    db.from("profiles").select("phone").eq("id",user.id).maybeSingle(),
    readCart(user.id,[]).catch(()=>null),
  ])
  return <div className="min-h-screen bg-[#F5F4F1] text-[#242321]">
    <Header />
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Link href="/sepet" className="text-sm underline">Sepete dön</Link>
      <h1 className="my-5 font-serif text-3xl">Sipariş Hazırlığı</h1>
      <p className="mb-7 text-sm">Bu ekran ön izlemedir. Sipariş, stok rezervasyonu ve ödeme oluşturulmaz.</p>
      {!cart || addresses.error || profile.error ? <p role="alert">Bilgiler alınamadı. Lütfen yeniden deneyin.</p>
        : !cart.eligible ? <p>Sepetiniz boş veya bazı ürünler uygun değil. Sepetinizi kontrol edin.</p>
        : <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-[#E2DED7] bg-[#FCFBF9] p-6">
            <fieldset>
              <legend className="mb-3 font-serif text-2xl">Teslimat Adresi</legend>
              {!addresses.data?.length && <p>Kayıtlı adresiniz yok.</p>}
              {addresses.data?.map(a=><label key={a.id} className="flex items-start gap-3 border-b border-[#E2DED7] py-4 text-sm leading-6">
                <input type="radio" name="address" value={a.id} defaultChecked={a.is_default} className="mt-1 accent-[#856332]" />
                <span className="break-words"><strong>{a.title}</strong><br/>{a.recipient} · {a.phone}<br/>
                  {a.neighborhood} {a.street} {a.postal_code} {a.district} / {a.city}</span>
              </label>)}
            </fieldset>
            <Link href="/hesabim?bolum=adresler" className="my-4 inline-block text-sm underline">Adreslerimi yönet</Link>
            <h2 className="my-3 font-serif text-xl">İletişim Bilgileri</h2>
            <p className="break-all text-sm leading-6">{user.email}<br/>{profile.data?.phone}</p>
          </section>
          <section className="rounded-2xl border border-[#E2DED7] bg-[#FCFBF9] p-6">
            <h2 className="font-serif text-2xl">Sipariş Özeti</h2>
            {cart.items.map(i=><div key={i.variantId} className="border-b border-[#E2DED7] py-4 text-sm">
              {i.product.name} · {i.product.color} · {i.quantity} adet · {formatPrice(i.lineTotal)}
              {i.changed && <p>Ürünün fiyatı güncellendi.</p>}
            </div>)}
            <p className="my-5">Ürün toplamı {formatPrice(cart.subtotal)}</p>
            <p className="text-sm">Kargo ve genel toplam henüz belirlenmedi.</p>
            <button disabled className="mt-6 w-full rounded-lg bg-[#E5E1DA] p-4 text-sm">Ödeme henüz açık değil</button>
          </section>
        </div>}
    </main>
    <Footer />
  </div>
}
