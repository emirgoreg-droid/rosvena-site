import Link from "next/link"
import { notFound } from "next/navigation"
import { staff, dashboard, catalog, warehouse, orderList, type Permission } from "@/lib/staff"
import { orderStatus } from "@/lib/orders"
import { formatPrice } from "@/lib/products"
import { ProductsPanel, StockPanel } from "./panels"

export const dynamic = "force-dynamic"
export const metadata = { title:"Yönetim | ROSVENA", robots:{index:false,follow:false} }
const pages: {id:string;title:string;area:string;permission?:Permission}[] = [
  {id:"genel",title:"Genel Bakış",area:"overview"},
  {id:"urunler",title:"Ürünler",area:"products",permission:"products"},
  {id:"kategoriler",title:"Kategoriler",area:"products",permission:"products"},
  {id:"stok",title:"Stok Yönetimi",area:"stock",permission:"stock"},
  {id:"siparisler",title:"Siparişler",area:"orders",permission:"orders"},
  {id:"ayarlar",title:"Ayarlar",area:"settings"},
]
const labels = {products:"Ürünler",stock:"Stok",orders:"Siparişler",cost:"Maliyet"}
type Query = Record<string,string|string[]|undefined>
export default async function Management({searchParams}:{searchParams:Promise<Query>}) {
  const params = await searchParams
  const get = (key:string)=>typeof params[key]==="string" ? params[key].slice(0,120) : ""
  const page = pages.find(p=>p.id===(get("bolum")||"genel"))
  if (!page) notFound()
  const session = await staff(page.permission)
  if (!session) notFound()
  const nav = <nav aria-label="Yönetim menüsü" className="space-y-1">
    {pages.filter(p=>!p.permission || session.permissions.includes(p.permission)).map(p=>
      <Link key={p.id} href={`/yonetim?bolum=${p.id}`} aria-current={page.id===p.id?"page":undefined}
        className="block rounded-lg px-4 py-3 hover:bg-[#F5F4F1] aria-[current=page]:bg-[#EAE1D3]">{p.title}</Link>)}
    <Link href="/" className="block border-t border-[#E2DED7] px-4 py-3">Mağazaya dön</Link>
  </nav>

  const stock = page.id==="urunler" && session.permissions.includes("stock")
    ? await session.db.rpc("staff_read",{p_area:"stock"}) : null
  const inventory = warehouse.safeParse(stock?.error ? null : stock?.data)

  function content(raw:unknown) {
    if (page!.area==="settings") return <p>Hesap izinleri · {session!.permissions.map(p=>labels[p]).join(", ")}<br/>Satış ve ödeme kapalı. Dosya yükleme etkin değil.</p>
    if (page!.area==="overview") {
      const summary=dashboard.safeParse(raw)
      if (summary.success) return <dl className="grid gap-4 sm:grid-cols-2">
        {Object.entries({products:"Ürün sayısı",empty:"Tükenen ürünler",orders:"Sipariş sayısı",reserved:"Geçici rezervasyonlar"}).map(([key,title])=>{
          const value=summary.data[key as keyof typeof summary.data]
          return value===undefined ? null : <div key={key} className="rounded-xl border border-[#E2DED7] bg-[#FCFBF9] p-5">
            <dt>{title}</dt><dd className="mt-2 font-serif text-3xl">{value}</dd></div>
        })}
      </dl>
    }
    if (page!.area==="products") {
      const result=catalog.safeParse(raw)
      if (result.success) return page!.id==="urunler"
        ? <ProductsPanel inventory={inventory.data?.variants} stockError={!!stock && !inventory.success} data={result.data} q={get("q")} status={get("status")} sort={get("sort")}/>
        : result.data.categories.map(c=><div key={c.slug} className="mb-5 border-b border-[#E2DED7] py-3">
          <h2 className="font-serif text-xl">{c.name} {c.active?"":"· Pasif"}</h2>
          <p>{c.children.map(s=>s.name+(s.active?"":" (pasif)")).join(" · ")}</p>
        </div>)
    }
    if(page!.area==="stock"){
      const result=warehouse.safeParse(raw)
      if(result.success) return <StockPanel q={get("q")} filter={get("filter")} data={result.data}/>
    }
    if(page!.area==="orders"){
      const result=orderList.safeParse(raw)
      if(result.success) return result.data.orders.length ? result.data.orders.map(o=>
        <p key={o.order_number} className="break-all border-b border-[#E2DED7] py-4">
          {o.order_number} · {orderStatus(o.order_status)} · {formatPrice(o.subtotal_kurus)} · Ödeme başlatılmadı
        </p>) : <p>Henüz sipariş yok.</p>
    }
    return <p role="alert">Bu bölüm şu anda yüklenemiyor.</p>
  }
  const response=page.area==="settings" ? null : await session.db.rpc("staff_read",{p_area:page.area})
  return <main className="min-h-screen bg-[#F5F4F1] text-[#242321]">
    <div className="mx-auto max-w-[1400px] px-4 py-9 md:px-8">
      <p className="mb-8 font-serif text-xl tracking-[0.18em]">ROSVENA</p>
      <div className="grid items-start gap-6 text-sm lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden rounded-xl border border-[#E2DED7] bg-[#FCFBF9] p-3 lg:block">{nav}</aside>
        <details className="rounded-xl bg-[#FCFBF9] p-4 lg:hidden"><summary>Yönetim menüsü</summary>{nav}</details>
        <section className="min-w-0"><h1 className="mb-6 font-serif text-3xl">{page.title}</h1>
          {content(response?.error ? null : response?.data)}
        </section>
      </div>
    </div>
  </main>
}
