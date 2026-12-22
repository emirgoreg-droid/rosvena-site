import type { z } from "zod"
import type { catalog, warehouse } from "@/lib/staff"
import { StaffForm } from "./form"

type Catalog = z.infer<typeof catalog>
type Item = Catalog["products"][number]
const field = "mt-1 block w-full min-w-0 rounded-lg border border-[#DCD7CF] bg-white p-3 text-base"
const box = "my-4 min-w-0 rounded-xl border border-[#E2DED7] bg-[#FCFBF9] p-4 [overflow-wrap:anywhere]"
const statuses = {draft:"Taslak",published:"Yayında",archived:"Arşivlenmiş"}

function Input({name,label,value,optional=false,type="text"}:{
  name:string;label:string;value?:string|number;optional?:boolean;type?:string
}) {
  return <label className="min-w-0 text-sm">{label}
    <input className={field} name={name} type={type} required={!optional} defaultValue={value}/>
  </label>
}
function Check({name,label,value}:{name:string;label:string;value?:boolean}) {
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={value}/>{label}</label>
}
function ProductForm({item,categories}:{item?:Item;categories:Catalog["categories"]}) {
  return <StaffForm kind="product">
    <input type="hidden" name="id" value={item?.id ?? ""}/>
    <Input name="name" label="Ürün adı" value={item?.name}/>
    <Input name="brand" label="Marka" value={item?.brand}/>
    <Input name="slug" label="Bağlantı adı" value={item?.slug}/>
    <label>Durum<select name="status" className={field} defaultValue={item?.status ?? "draft"}>
      {Object.entries(statuses).map(([v,title])=><option key={v} value={v}>{title}</option>)}
    </select></label>
    <label>Kategori<select name="category" required className={field} defaultValue={item?.category ?? ""}>
      <option value="">Seçin</option>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}
    </select></label>
    <label>Alt kategori<select name="sub" className={field} defaultValue={item?.sub ?? ""}>
      <option value="">Yok</option>{categories.map(c=><optgroup label={c.name} key={c.slug}>
        {c.children.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}
      </optgroup>)}
    </select></label>
    <Input name="short" label="Kısa açıklama" value={item?.short} optional/>
    <label>Ürün açıklaması<textarea className={field} name="description" defaultValue={item?.description}/></label>
    <Check name="fresh" label="Yeni ürün" value={item?.fresh}/>
    <Check name="sale" label="Sepete eklenebilir" value={item?.sale}/>
  </StaffForm>
}

function Options({item}:{item:Item}) {
  return <>
    <p className="my-4">Stok girişlerini stok yönetiminden yapın. Görsellerde yalnız mevcut yerel dosyalar kullanılabilir.</p>
    {[...item.variants,undefined].map(v=><details key={v?.id ?? "new"} className={box}>
      <summary>{v?.sku ?? "Varyant ekle"}</summary>
      <StaffForm kind="variant">
        <input type="hidden" name="parent" value={item.id}/><input type="hidden" name="id" value={v?.id ?? ""}/>
        <Input name="sku" label="SKU" value={v?.sku}/>
        <Input name="color" label="Renk" value={v?.color} optional/>
        <Input name="size" label="Ölçü" value={v?.size} optional/>
        <Input name="price" label="Satış fiyatı (TL)" value={v && (v.price/100).toFixed(2)}/>
        <Input name="discount" label="İndirimli fiyat (TL)" value={v?.discount ? (v.discount/100).toFixed(2) : ""} optional/>
        <Check name="active" label="Etkin" value={v?.active}/>
      </StaffForm>
    </details>)}
    {[...item.images,undefined].map(i=><details key={i?.id ?? "image"} className={box}>
      <summary>{i?.alt ?? "Görsel ekle"}</summary>
      <StaffForm kind="image">
        <input type="hidden" name="parent" value={item.id}/><input type="hidden" name="id" value={i?.id ?? ""}/>
        <Input name="path" label="Görsel yolu (/images/…)" value={i?.path}/>
        <Input name="alt" label="Alternatif metin" value={i?.alt}/>
        <Input name="position" label="Sıra" type="number" value={i?.position ?? 0}/>
        <Check name="cover" label="Kapak görseli" value={i?.cover}/>
      </StaffForm>
    </details>)}
  </>
}

export function ProductsPanel({data,q,status,sort}:{data:Catalog;q:string;status:string;sort:string}) {
  const items=data.products.filter(p=>(!status || status===p.status) &&
    [p.name,p.brand,p.slug,...p.variants.map(v=>v.sku)].join(" ").toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")))
  if(sort==="name") items.sort((a,b)=>a.name.localeCompare(b.name,"tr"))
  if(sort==="reverse") items.sort((a,b)=>b.name.localeCompare(a.name,"tr"))
  return <>
    <details className={box}><summary>Yeni ürün</summary>
      <p className="mt-4">Kaydettikten sonra ürünü açarak SKU, fiyat ve görsel ekleyebilirsiniz.</p>
      <ProductForm categories={data.categories}/>
    </details>
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="bolum" value="urunler"/>
      <input aria-label="Ürün ara" className={field} name="q" defaultValue={q} placeholder="Ürün, marka veya SKU"/>
      <select aria-label="Durum" name="status" className={field} defaultValue={status}>
        <option value="">Tüm durumlar</option>
        {Object.entries(statuses).map(([v,title])=><option key={v} value={v}>{title}</option>)}
      </select>
      <select aria-label="Sıralama" name="sort" defaultValue={sort} className={field}>
        <option value="">En yeni</option><option value="name">Ad A–Z</option><option value="reverse">Ad Z–A</option>
      </select>
      <button className="rounded-lg border border-[#DCD7CF] p-3">Filtrele</button>
    </form>
    {!items.length && <p className="py-6">Ürün bulunamadı.</p>}
    {items.map(item=><details key={item.id} className={box}>
      <summary>{item.name} · {statuses[item.status]}</summary>
      <ProductForm categories={data.categories} item={item}/><Options item={item}/>
    </details>)}
  </>
}

export function StockPanel({data}:{data:z.infer<typeof warehouse>}) {
  return <>
    {!data.variants.length && <p>Henüz varyant bulunmuyor.</p>}
    {data.variants.map(v=>{
      const free=v.stock-v.reserved
      return <details key={v.id} className={box}>
        <summary>{v.name} · {v.sku} · Kullanılabilir {free}
          {free===0 ? " · Tükendi" : v.threshold!==null && free<=v.threshold ? " · Düşük stok" : ""}
        </summary>
        <p className="mt-4">Fiziksel stok {v.stock} · Ayrılan {v.reserved}</p>
        <StaffForm kind="stock">
          <input type="hidden" name="id" value={v.id}/>
          <Input name="delta" type="number" label="Hareket (+ giriş, − çıkış)"/>
          <Input name="reason" label="İşlem nedeni"/>
        </StaffForm>
        <StaffForm kind="threshold">
          <input type="hidden" name="id" value={v.id}/>
          <Input name="threshold" type="number" label="Düşük stok eşiği" value={v.threshold ?? undefined}/>
        </StaffForm>
      </details>
    })}
    <h2 className="mt-8 font-serif text-2xl">Son stok hareketleri</h2>
    {!data.history.length && <p>Henüz hareket yok.</p>}
    {data.history.map((h,i)=><p key={i} className={box}>
      {new Date(h.recorded_at).toLocaleString("tr-TR",{timeZone:"Europe/Istanbul"})} · {h.sku} · {h.delta} · Son stok {h.resulting_stock}<br/>
      {h.reason} · Yetkili {h.actor}
    </p>)}
  </>
}
