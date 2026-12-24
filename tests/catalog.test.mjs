import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { registerHooks } from "node:module"
import { readFileSync } from "node:fs"

process.env = {
  NODE_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://catalog.invalid",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "synthetic",
}
globalThis.fetch = async () => { throw new Error("offline") }
const hooks = registerHooks({
  resolve(id, context, next) {
    if (id === "server-only") return next("next/dist/compiled/server-only/empty.js", context)
    if (id.startsWith("@/")) return next(new URL("../" + id.slice(2) + ".ts", import.meta.url).href, context)
    return next(id, context)
  },
})
const { mapProduct } = await import("../lib/catalog-model.ts")
const { published, directory, bySlug } = await import("../lib/catalog-server.ts")
const { parsePrice, formatPrice, filterProducts } = await import("../lib/products.ts")
const { favoriteKey, preview } = await import("../lib/favorite-catalog.ts")
hooks.deregister()

const sql = readFileSync(new URL("../supabase/migrations/20261222000300_product_catalog.sql",import.meta.url),"utf8")
// Sadece bellek içi doğrulama verisi. Site kataloğuna ve harici servislere gönderilmez.
const id = "00000000-0000-4000-8000-000000000001"
const option = { id:"00000000-0000-4000-8000-000000000011", sku:"FIXTURE-1", color:"", size_label:"", price_kurus:101, discount_kurus:99,
  currency:"TRY", in_stock:true, active:true, sort_order:1 }
const category = { slug:"banyo", name:"Banyo", active:true }
const row = { id, slug:"test", name:"Test", brand:"Test", status:"published", description:"",short_description:"",
  created_at:"2026-01-01T00:00:00Z", sale_enabled:false, is_new:true, categories:category,
  subcategories:{ slug:"dus-raflari",name:"Duş Rafları",active:true },
  product_variants:[option], product_images:[] }

test("TRY tutarları tam sayı kuruş ve filtre sınırları kayıpsız", () => {
  assert.equal(parsePrice("0,29") + parsePrice("0.01"),30)
  assert.equal(parsePrice("100"),10000)
  for (const value of ["0.001","-1","1e3","1,2.3"]) assert.ok(Number.isNaN(parsePrice(value)))
  const product = mapProduct(row)
  assert.equal(product.price,99)
  assert.equal(product.originalPrice,101)
  assert.match(formatPrice(99),/0,99/)
  assert.equal(filterProducts([product],{minPrice:99,maxPrice:99}).length,1)
  assert.equal(filterProducts([product],{minPrice:100}).length,0)
})

test("geçersiz fiyat, para birimi, pasif varyant ve yayında olmayan ürün reddedilir", () => {
  for (const override of [{price_kurus:0},{price_kurus:0.1},{discount_kurus:0},
    {discount_kurus:101},{discount_kurus:102},{currency:"USD"},{active:false}]) {
    assert.throws(() => mapProduct({...row,product_variants:[{...option,...override}]}))
  }
  for (const override of [{status:"draft"},{status:"archived"},{product_variants:[]},
    {categories:{...category,active:false}},{subcategories:{...category,active:false}}]) {
    assert.throws(() => mapProduct({...row,...override}))
  }
})

test("stokta olan varyant tercih edilir, stok filtresi ve Türkçe arama çalışır", () => {
  const absent = {...option,sku:"FIXTURE-2",sort_order:0,color:"İnci",size_label:"XXS",in_stock:false}
  const product = mapProduct({...row,product_variants:[absent,option]})
  assert.equal(product.sku,option.sku)
  assert.equal(product.variants[1].inStock,false)
  const out = mapProduct({...row,product_variants:[absent]})
  assert.deepEqual(filterProducts([out,product],{inStock:true}),[product])
  assert.equal(filterProducts([product],{categories:["Banyo"],search:"inci dus xxs"}).length,1)
  assert.equal(filterProducts([product],{subcategories:["Farklı"]}).length,0)
  const newer = mapProduct({...row, id:"00000000-0000-4000-8000-000000000002",
    created_at:"2026-02-01T00:00:00Z", product_variants:[{...option,sku:"FIXTURE-3",discount_kurus:1}]})
  for (const sort of ["newest","price-asc"]) assert.deepEqual(filterProducts([product,newer],{sort})[0],newer)
  assert.deepEqual(filterProducts([newer,product],{sort:"price-desc"})[0],product)
})

test("kapak, alt metin, güvenli yol ve özel alanların ayıklanması", () => {
  const image = { image_path:"/images/test.jpg", alt_text:"Test", is_cover:false, sort_order:0 }
  const cover = {...image,image_path:"/images/cover.png",alt_text:"Kapak",is_cover:true,sort_order:9}
  const product = mapProduct({...row, supplier_reference:"hidden", product_variants:[{...option,stock:10,cost_kurus:1}],
    product_images:[image,cover]})
  assert.equal(product.image,cover.image_path)
  assert.deepEqual(product.imageAlts,["Kapak","Test"])
  assert.equal(product.stock,null)
  assert.doesNotMatch(JSON.stringify(product),/cost_kurus|supplier_reference/)
  for (const image_path of ["/images/../x.jpg","https://other.invalid/x.jpg","/images/a.svg","//x.jpg"]) {
    assert.throws(() => mapProduct({...row,product_images:[{...image,image_path}]}))
  }
})

test("Supabase SDK yalnız açık alanları ve yayındaki ürünleri sorgular, ağ hatası boş sonuç değildir", async () => {
  let request
  globalThis.fetch = async url => {
    request = new URL(url)
    return Response.json([row])
  }
  assert.equal((await published({category:"banyo",newOnly:true}))[0].id,id)
  assert.equal(request.hostname,"catalog.invalid")
  assert.equal(request.searchParams.get("status"),"eq.published")
  assert.equal(request.searchParams.get("category_slug"),"eq.banyo")
  assert.equal(request.searchParams.get("product_variants.active"),"eq.true")
  assert.equal(request.searchParams.get("is_new"),"eq.true")
  assert.doesNotMatch(request.searchParams.get("select"),/\bstock\b|supplier|cost_kurus|\*/)
  globalThis.fetch = async () => Response.json([])
  assert.deepEqual(await published(),[])
  assert.equal(await bySlug("demo-1"),undefined)
  globalThis.fetch = async () => Response.json({message:"synthetic"},{status:403})
  assert.equal(await published(),null)
  assert.equal(await directory(),null)
  assert.equal(await bySlug("test"),null)
})

test("ana ve alt kategoriler mevcut bağlantılardan gelir ve sıra korunur", async () => {
  globalThis.fetch = async () => Response.json([{...category,description:"",sort_order:1,image_path:null,
    subcategories:[{...category,name:"İkinci",sort_order:2},{...category,name:"İlk",sort_order:1}]}])
  const [result] = await directory()
  assert.equal(result.href,"/kategoriler/banyo")
  assert.deepEqual(result.children,["İlk","İkinci"])
  const roots = sql.split("INSERT INTO public.categories")[1].split(";")[0]
  assert.equal(roots.match(/^  \('/gm).length,5)
  assert.equal(sql.split("INSERT INTO public.subcategories")[1].split(";")[0].match(/^  \('/gm).length,23)
  for (const slug of ["banyo","mutfak","duzenleyiciler","ev-yasam","kisisel-bakim"]) {
    assert.ok(roots.includes("('"+slug+"'"))
  }
})

test("SQL fiyat, stok, SKU ve seçenek kısıtları bellek içinde uygulanır", () => {
  const db=new DatabaseSync(":memory:")
  try {
    const table = sql.split("CREATE TABLE public.product_variants (")[1].split("\n);")[0]
    const columns = ["price_kurus","discount_kurus","stock","currency","in_stock"].map(name =>
      table.split("\n").find(line => line.trim().startsWith(name+" ")).trim().replace(/,$/,""))
    assert.match(table,/sku text NOT NULL UNIQUE/)
    assert.match(table,/UNIQUE \(product_id, color, size_label\)/)
    db.exec("CREATE TABLE v ("+columns.join(",")+")")
    const insert = db.prepare("INSERT INTO v(price_kurus,discount_kurus,stock,currency) VALUES(?,?,?,?)")
    insert.run(100,50,0,"TRY")
    insert.run(100,null,1,"TRY")
    assert.deepEqual(db.prepare("SELECT in_stock FROM v").all().map(row=>row.in_stock),[0,1])
    for (const args of [[0,null,1,"TRY"],[100,100,1,"TRY"],[100,-1,0,"TRY"],[100,0,1,"TRY"],
      [100,null,-1,"TRY"],[100,null,0,"USD"]]) assert.throws(()=>insert.run(...args),/CHECK/)
  } finally { db.close() }
})

test("RLS ve yetkiler müşteri yazımına, ham stok ve özel veri okumaya kapalı", () => {
  for (const name of ["products","product_variants","product_images","categories","subcategories"]) {
    assert.ok(sql.includes("ALTER TABLE public."+name+" ENABLE ROW LEVEL SECURITY"))
    assert.ok(sql.includes("ON public."+name+" FOR SELECT TO anon,authenticated"))
  }
  assert.match(sql,/status='published'/)
  assert.match(sql,/s.category_slug=products.category_slug AND s.slug=products.subcategory_slug/)
  assert.match(sql,/REVOKE ALL ON private.variant_procurement FROM PUBLIC, anon, authenticated/)
  for (const grant of sql.match(/GRANT [^;]+;/g)) {
    assert.doesNotMatch(grant,/\b(UPDATE|DELETE|INSERT|ALL|stock|cost_kurus|supplier_reference)\b/)
    if (grant.includes("product_variants")) assert.match(grant,/SELECT \([^)]*in_stock/)
  }
})

test("gerçek ürün UUID ilişkisi zorunlu, demo istisnası geliştirmeye özel, silme kısıtlı", () => {
  assert.equal(preview.length,0)
  assert.equal(favoriteKey(id),true)
  for (const key of ["demo-1","test","123",null]) assert.equal(favoriteKey(key),false)
  assert.match(sql,/CASE WHEN catalog='development' AND product_id IN \('demo-1','demo-2','demo-3','demo-4'\)/)
  assert.match(sql,/ELSE product_id::uuid/)
  assert.match(sql,/FOREIGN KEY \(product_ref\) REFERENCES public.products\(id\) ON DELETE RESTRICT/)
  assert.doesNotMatch(sql,/DELETE FROM public.customer_favorites|TRUNCATE/i)
  assert.equal(sql.match(/v.product_id = customer_favorites.product_ref/g).length,2)
})

test("fiyat ve stok başka bir varyanttan eşleşmez, kartta bulunan SKU seçilir", () => {
  const alternate = {...option, sku:"FIXTURE-2",price_kurus:200,discount_kurus:null,in_stock:false,color:"Mavi"}
  const product = mapProduct({...row,product_variants:[option, alternate]})
  assert.equal(filterProducts([product],{minPrice:200,inStock:true}).length,0)
  assert.equal(filterProducts([product],{maxPrice:100,search:"Mavi"}).length,0)
  const [match] = filterProducts([product],{minPrice:200})
  assert.equal(match.sku,"FIXTURE-2")
  assert.equal(match.price,200)
  assert.equal(product.sku,option.sku)
})

test("kategori çifti ve favori dış anahtarı eşleşmeyen kayıtları reddeder", () => {
  const fk = sql.match(/FOREIGN KEY \(category_slug,subcategory_slug\) REFERENCES public.subcategories\(category_slug,slug\)/)[0]
  const favorite = sql.match(/FOREIGN KEY \(product_ref\) REFERENCES public.products\(id\) ON DELETE RESTRICT/)[0]
  const db = new DatabaseSync(":memory:")
  try {
    db.exec("PRAGMA foreign_keys=ON")
    db.exec("CREATE TABLE subcategories(category_slug TEXT,slug TEXT,PRIMARY KEY(category_slug,slug))")
    db.exec("CREATE TABLE products(id TEXT PRIMARY KEY,category_slug TEXT,subcategory_slug TEXT," + fk.replace("public.","") + ")")
    db.exec("CREATE TABLE favorites(product_ref TEXT,"+favorite.replace("public.","")+")")
    db.exec("INSERT INTO subcategories VALUES ('banyo','dus-raflari')")
    assert.throws(()=>db.exec("INSERT INTO products VALUES ('test','mutfak','dus-raflari')"),/FOREIGN KEY/)
    assert.throws(()=>db.exec("INSERT INTO favorites VALUES ('test')"),/FOREIGN KEY/)
    db.exec("INSERT INTO products VALUES ('test','banyo','dus-raflari')")
    db.exec("INSERT INTO favorites VALUES ('test')")
    assert.throws(()=>db.exec("DELETE FROM products"),/FOREIGN KEY/)
  } finally { db.close() }
})

test("uploaded cover stays product-bound and requires active catalog data",()=>{
  const picture = crypto.randomUUID()
  const uploaded = {id:picture,image_path:`products/${id}/${picture}.webp`,alt_text:"Kapak",is_cover:true,sort_order:2}
  const product = {...row,product_images:[uploaded,{...uploaded,image_path:"/images/item.jpg",is_cover:false}]}
  assert.deepEqual(mapProduct(product).images,[`/api/product-images/${id}?image=${picture}`,"/images/item.jpg"])
  assert.equal(mapProduct({...product,id:crypto.randomUUID()}).image,"/images/item.jpg")
  for(const change of [{status:"draft"},{categories:{...category,active:false}},
    {subcategories:{...category,active:false}},{product_variants:[]}]) {
    assert.throws(()=>mapProduct({...product,...change}))
  }
})

test("Ürün içeriği eski kayıtları ve özellik sırasını korur, yabancı alanları yayımlamaz",()=>{
  assert.deepEqual(mapProduct(row).technical,[])
  const content={features:["İkinci","Birinci"],material:"Çelik",finish:"Mat"}
  const product=mapProduct({...row,content})
  assert.deepEqual(product.features,content.features)
  assert.deepEqual(product.technical,[["Malzeme","Çelik"],["Yüzey kaplaması","Mat"]])
  assert.deepEqual(mapProduct({...row,content:{volume:"1 L"}}).technical,[])
})
