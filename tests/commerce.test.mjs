import { test } from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"

process.env = {NODE_ENV:"production"}
globalThis.fetch = async () => { throw new Error("offline") }
const mocks = {
  "@/lib/supabase/server":"export const createClient=async()=>globalThis.db",
  "@/lib/security/auth-guard":"export const trustedOrigin=async()=>globalThis.trusted",
  "next/cache":"export const revalidatePath=()=>{}",
  "next/navigation":"export const notFound=()=>{throw Error('404')}",
}
const hooks = registerHooks({ resolve(id,context,next) {
  if (Object.hasOwn(mocks,id)) return {url:"data:text/javascript,"+encodeURIComponent(mocks[id]),shortCircuit:true}
  if (id==="server-only") return next("next/dist/compiled/server-only/empty.js",context)
  if (id.startsWith("@/")) return next(new URL("../"+id.slice(2)+".ts",import.meta.url).href,context)
  return next(id,context)
}})
const {applyDelta,summarize,decodeCart,claimGuest,command} = await import("../lib/cart.ts")
const {readCart,writeCart} = await import("../app/sepet/actions.ts")
const migration = name => readFileSync(new URL("../supabase/migrations/20261222"+name+".sql",import.meta.url),"utf8")
const cart = migration("000400_customer_cart")
const a=crypto.randomUUID(), b=crypto.randomUUID()
const op = {request:crypto.randomUUID(),action:"delta",variantId:a,delta:1}
test("varyantlar ayrı, tekrar ekleme ve azaltma aynı satırda",()=>{
  let lines=applyDelta([],op)
  lines=applyDelta(lines,{...op,variantId:b})
  lines=applyDelta(lines,op)
  assert.equal(lines.length,2)
  assert.equal(lines.find(l=>l.variantId===a).quantity,2)
  lines=applyDelta(lines,{...op,delta:-1})
  assert.equal(lines[1].quantity,1)
  assert.equal(applyDelta(lines,{...op,action:"remove"}).length,1)
  assert.deepEqual(applyDelta(lines,{variantId:null,action:"clear",delta:0}),[])
  assert.equal(command.safeParse({...op,delta:0.1}).success,false)
})
test("misafir birleştirme tek kez ve bekleyen işlem oturuma özel",()=>{
  const data=decodeCart(null)
  data.guest=applyDelta([],op)
  claimGuest(data,a,()=>op.request)
  const saved=decodeCart(JSON.stringify(data))
  claimGuest(saved,b,()=>crypto.randomUUID())
  claimGuest(saved,a,()=>crypto.randomUUID())
  assert.deepEqual(saved.pending[a],[op])
  assert.deepEqual(saved.pending[b],[])
  assert.deepEqual(saved.guest,[])
})
test("istemci fiyatı ve tutarı yok sayılır, uygun olmayan stok toplama girmez",async()=>{
  globalThis.db={auth:{getUser:async()=>({data:{user:null},error:{name:"AuthSessionMissingError"}})},
    rpc:async(name,args)=>{
      assert.deepEqual(args.p_lines,[{variantId:a,quantity:3}])
      return {data:[{variantId:a,quantity:3,price:29,valid:true}]}
    }}
  const rows=[{variantId:a,quantity:3,price:1,seen:1,total:1,stock:100}]
  const result=await readCart(null,rows)
  assert.equal(result.subtotal,87)
  assert.equal(result.items[0].changed,true)
  assert.equal(summarize(rows,[{variantId:a,quantity:3,price:29,valid:false}]).subtotal,0)
})
test("yabancı sepet ve oturumsuz yazma veritabanına ulaşmaz",async()=>{
  globalThis.trusted=true
  globalThis.db={auth:{getUser:async()=>({data:{user:null},error:{}})}}
  assert.equal(await writeCart(a,op),null)
  db.auth.getUser=async()=>({data:{user:{id:b}}})
  assert.equal(await writeCart(a,op),null)
  assert.equal(await readCart(a,[]),null)
  globalThis.trusted=false
  assert.equal(await writeCart(b,op),null)
})
test("sepet kısıtları işlem kimliği, kilit, sahip ve varyantı doğrular, stok yazmaz",()=>{
  assert.match(cart,/PRIMARY KEY\(user_id,request_id\)/)
  assert.match(cart,/FOREIGN KEY \(product_id,variant_id\)/)
  assert.match(cart,/FOR UPDATE/)
  assert.match(cart,/available>=n/)
  assert.match(cart,/USING \(user_id=\(SELECT auth.uid\(\)\)\)/)
  assert.doesNotMatch(cart,/UPDATE public.product_variants/)
})

const orders = migration("000500_order_preparation")
test("sipariş işlevleri özel ve kapalı, anlık görüntüler değişmez, ödeme açılamaz",()=>{
  assert.match(orders,/REVOKE ALL ON FUNCTION private.prepare_order/)
  assert.doesNotMatch(orders,/GRANT EXECUTE/)
  assert.match(orders,/CHECK \(payment_status='not_started'\)/)
  assert.equal(orders.match(/BEFORE UPDATE OR DELETE/g).length,3)
  assert.match(orders,/OLD.order_status<>'reserved'/)
  assert.match(orders,/NEW.order_status NOT IN \('cancelled','expired'\)/)
  assert.match(orders,/ORDER BY v.id FOR UPDATE OF v/)
  assert.match(orders,/IF locked_count<>expected THEN/)
  assert.match(orders,/WHERE user_id=customer AND id=p_address/)
})
test("sentetik rezervasyon modeli tekrarları, stok aşımını ve ikinci iadeyi önler",()=>{
  const memory=new DatabaseSync(":memory:")
  try {
    const check=cart.match(/CHECK \(reserved BETWEEN 0 AND stock\)/)[0]
    const unique=orders.match(/UNIQUE\(user_id,request_id\)/)[0]
    memory.exec("CREATE TABLE inventory(stock INTEGER,reserved INTEGER "+check+"); INSERT INTO inventory VALUES(3,0)")
    memory.exec("CREATE TABLE orders(user_id TEXT,request_id TEXT,order_status TEXT,qty INTEGER,"+unique+")")
    function reserve(request,qty) {
      memory.exec("BEGIN")
      const created=memory.prepare("INSERT OR IGNORE INTO orders VALUES('a',?,'reserved',?)").run(request,qty)
      if(!created.changes){memory.exec("ROLLBACK");return false}
      const updated=memory.prepare("UPDATE inventory SET reserved=reserved+? WHERE stock-reserved>=?").run(qty,qty)
      memory.exec(updated.changes?"COMMIT":"ROLLBACK")
      return !!updated.changes
    }
    function release(status) {
      const row=memory.prepare("UPDATE orders SET order_status=? WHERE order_status='reserved' RETURNING qty").get(status)
      if(row) memory.prepare("UPDATE inventory SET reserved=reserved-?").run(row.qty)
    }
    assert.equal(reserve("one",2),true)
    assert.equal(reserve("one",2),false)
    assert.equal(reserve("two",2),false)
    assert.throws(()=>memory.exec("UPDATE inventory SET stock=1"),/CHECK/)
    release("cancelled")
    release("expired")
    assert.equal(memory.prepare("SELECT reserved FROM inventory").get().reserved,0)
    assert.equal(reserve("two",3),true)
  } finally {memory.close()}
})

const {staff, forms} = await import("../lib/staff.ts")
const {staffSave} = await import("../app/yonetim/actions.ts")
hooks.deregister()
const registry = migration("000600_staff_management")
function staffFixture(permissions) {
  globalThis.trusted=true
  const calls=[]
  globalThis.db={
    auth:{getUser:async()=>({data:{user:{id:a,user_metadata:{admin:true,role:"admin"}}}})},
    rpc(name,args){
      calls.push({name,args})
      if(name==="staff_permissions") return {data:permissions}
      return {retry:(flag)=>({data:flag===false})}
    },
  }
  return calls
}
function staffForm(values) {
  const f=new FormData()
  for (const [k,v] of Object.entries(values)) f.append(k,v)
  return f
}
const stockForm={action:"stock",id:a,delta:"-2",reason:"Sentetik test"}
test("müşteri metadata alanı, bilinmeyen rol ve oturumsuz istek yönetici olamaz",async()=>{
  for(const permissions of [[],["admin"],null]){
    const calls=staffFixture(permissions)
    assert.equal(await staff(),null)
    assert.doesNotMatch(await staffSave("",staffForm(stockForm)),/kaydedildi/)
    assert.equal(calls.some(c=>c.name==="staff_write"),false)
  }
  const calls=staffFixture(["stock"])
  db.auth.getUser=async()=>({data:{user:null},error:{}})
  assert.equal(await staff(),null)
  assert.equal(calls.length,0)
})
test("ürün yetkisi stok veya maliyet vermez, form rol yükseltemez",async()=>{
  const calls=staffFixture(["products"])
  assert.equal(await staff("stock"),null)
  assert.equal(await staff("cost"),null)
  await staffSave("",staffForm({...stockForm,role:"stock"}))
  await staffSave("",staffForm({action:"role",role:"admin"}))
  await staffSave("",staffForm({action:"__proto__"}))
  assert.equal(calls.some(c=>c.name==="staff_write"),false)
})
test("stok işlemi sahip ve yetki girdilerini yok sayar, bozuk kaynak ve eksik nedeni reddeder",async()=>{
  const calls=staffFixture(["stock"])
  globalThis.trusted=false
  await staffSave("",staffForm(stockForm))
  globalThis.trusted=true
  await staffSave("",staffForm({...stockForm,reason:""}))
  await staffSave("",staffForm({...stockForm,delta:"0"}))
  const result=await staffSave("",staffForm({...stockForm,actor:b,stock:"999",role:"admin"}))
  assert.match(result,/kaydedildi/)
  assert.deepEqual(calls.filter(c=>c.name==="staff_write").map(c=>c.args),[
    {p_action:"stock",p_data:{id:a,delta:-2,reason:"Sentetik test"}},
  ])
})
test("SKU fiyat birimi, indirim doğrulaması, seçenek ile stok alanı ayrımı",()=>{
  const item={id:null,parent:a,sku:"TEST-1",color:"",size:"",price:"1,01",discount:"1",stock:"500"}
  const variant=forms.variant.parse(item)
  assert.equal(variant.price,101)
  assert.equal(variant.discount,100)
  assert.equal("stock" in variant,false)
  for(const discount of ["1,02","1,01","0","0,001"]) assert.equal(forms.variant.safeParse({...item,discount}).success,false)
  assert.equal(forms.image.safeParse({id:null,parent:a,path:"/images/../a.jpg",alt:"test",position:"0"}).success,false)
})
test("SQL rol kilidi, stok alt sınırı, denetim ve harekette aynı kimlik",()=>{
  assert.match(registry,/m.user_id=actor_id AND m.enabled FOR SHARE/)
  assert.match(registry,/actor_id uuid := auth.uid\(\)/)
  assert.match(registry,/stock\+movement>=reserved/)
  assert.match(registry,/INSERT INTO private.stock_movements/)
  assert.match(registry,/INSERT INTO private.staff_audit/)
  assert.doesNotMatch(registry,/DELETE FROM public.products|INSERT INTO private.staff_members|UPDATE private.staff_roles/)
})
