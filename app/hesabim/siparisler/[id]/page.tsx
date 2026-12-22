import Link from "next/link"
import { redirect, notFound } from "next/navigation"
import { z } from "zod"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { createClient } from "@/lib/supabase/server"
import { orderStatus } from "@/lib/orders"
import { formatPrice } from "@/lib/products"

export const metadata = { title:"Sipariş Detayı | ROSVENA", robots:{index:false,follow:false} }
export const dynamic = "force-dynamic"

export default async function OrderDetail({params}:{params:Promise<{id:string}>}) {
  const db = await createClient()
  const { data:{user}, error } = await db.auth.getUser()
  if (error || !user) redirect("/giris-yap")
  const {id} = await params
  if (!z.string().uuid().safeParse(id).success) notFound()
  const result = await db.from("orders").select(`
    order_number,order_status,payment_status,subtotal_kurus,
    order_items(sku,product_name,color,size_label,quantity,total_kurus),
    order_addresses(recipient,phone,street,district,city,neighborhood,postal_code),
    order_history(order_status,recorded_at)
  `).eq("user_id",user.id).eq("id",id).maybeSingle()
  const order = result.data
  if (!result.error && !order) notFound()
  const address = Array.isArray(order?.order_addresses) ? order.order_addresses[0] : order?.order_addresses
  return <div className="min-h-screen bg-[#F5F4F1] text-[#242321]">
    <Header />
    <main className="mx-auto max-w-3xl px-5 py-10">
      <Link href="/hesabim?bolum=siparisler" className="text-sm underline">Siparişlerim</Link>
      <h1 className="my-5 font-serif text-3xl">Sipariş Detayı</h1>
      {result.error || !order ? <p>Bilgiler şu anda alınamıyor.</p> :
        <section className="space-y-4 rounded-2xl border border-[#E2DED7] bg-[#FCFBF9] p-6 text-sm">
          <p className="break-all">{order.order_number}</p>
          <p>{orderStatus(order.order_status)} · Ödeme başlatılmadı</p>
          {order.order_items.map(item=><p key={item.sku} className="border-b border-[#E2DED7] pb-3">
            {item.product_name} · {item.sku} {item.color} {item.size_label} · {item.quantity} adet · {formatPrice(item.total_kurus)}
          </p>)}
          <strong className="block">Ürün toplamı {formatPrice(order.subtotal_kurus)}</strong>
          {address && <p>{address.recipient} · {address.phone}<br/>{address.neighborhood} {address.street} {address.postal_code} {address.district} / {address.city}</p>}
          <h2 className="font-serif text-xl">Durum Geçmişi</h2>
          {order.order_history.sort((a,b)=>a.recorded_at.localeCompare(b.recorded_at)).map(h=>
            <p key={h.recorded_at}>{new Date(h.recorded_at).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"})} · {orderStatus(h.order_status)}</p>)}
        </section>}
    </main>
    <Footer />
  </div>
}
