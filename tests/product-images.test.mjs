import test from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { readFileSync } from "node:fs"
import sharp from "sharp"

const hooks = registerHooks({
  resolve(id,context,next) {
    const mocks = {
      "server-only":"",
      "next/cache":"export function revalidatePath(){}",
      "@/lib/security/auth-guard":"export const trustedOrigin=()=>globalThis.allowed",
      "@/lib/staff":"export const staff=right=>right==='products' && globalThis.editor",
      "@/lib/supabase/admin":"export const createAdminClient=()=>globalThis.db",
    }
    if(Object.hasOwn(mocks,id)) return {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(mocks[id])}
    if(id.startsWith("@/")) return next(new URL("../"+id.slice(2)+".ts",import.meta.url).href,context)
    return next(id,context)
  }
})
const {GET,POST,PUT} = await import("../app/api/product-images/[product]/route.ts")
const {boundedBody,webp,limit} = await import("../lib/image-upload.ts")
const {imageKey} = await import("../lib/image-path.ts")
hooks.deregister()

const product=crypto.randomUUID(), picture=crypto.randomUUID(), other=crypto.randomUUID()
const context={params:Promise.resolve({product})}
const key=imageKey(product,picture)
const url="https://test.invalid/api/product-images/"+product+"?image="+picture
const create=(width=5)=>sharp({create:{width,height:3,channels:3,background:"red"}})
const png=await create().png().toBuffer()
const request=()=>new Request(url,{method:"POST",body:png,headers:{"content-type":"image/png"}})

test("decode, strip metadata, enforce pixel, byte and type limits",async()=>{
  for(const format of ["png","jpeg","webp"]) {
    const input=await create().withMetadata({orientation:6}).toFormat(format).toBuffer()
    const result=await sharp(await webp(input,"image/"+format)).metadata()
    assert.equal(result.format,"webp")
    assert.equal(result.exif,undefined)
    assert.equal(result.icc,undefined)
  }
  await assert.rejects(webp(png,"image/jpeg"))
  await assert.rejects(webp(png.subarray(0,20),"image/png"))
  await assert.rejects(webp(Buffer.alloc(limit+1),"image/png"),RangeError)
  await assert.rejects(webp(await create(8193).png().toBuffer(),"image/png"))
  let cancelled=false
  const body=new ReadableStream({pull(c){c.enqueue(new Uint8Array(8))},cancel(){cancelled=true}})
  await assert.rejects(boundedBody({body},10),RangeError)
  assert.ok(cancelled)
})

test("origin, role, preview, publication and canonical path gate",async()=>{
  assert.throws(()=>imageKey(product,"../"+picture))
  globalThis.allowed=false
  globalThis.editor={userId:other}
  assert.equal((await POST(request(),context)).status,403)
  globalThis.allowed=true
  globalThis.editor=null
  assert.equal((await POST(request(),context)).status,403)
  let downloads=0
  globalThis.db={rpc:(_,args)=>({data:args.editor===other ? key : null}),
    storage:{from:()=>({download:()=>{ downloads++; return {data:new Blob([png])} }})}}
  const preview=new Request(url+"&preview=1")
  assert.equal((await GET(preview,context)).status,404)
  globalThis.editor={userId:other}
  assert.equal((await GET(new Request(url),context)).status,404)
  const response=await GET(preview,context)
  assert.equal(response.status,200)
  assert.match(response.headers.get("cache-control"),/private, no-store/)
  db.rpc=()=>({data:imageKey(other,picture)})
  assert.equal((await GET(new Request(url),context)).status,404)
  assert.equal(downloads,1)
})

test("upload binds generated path and returned object ID, ambiguous save never removes",async()=>{
  globalThis.allowed=true
  globalThis.editor={userId:other}
  let path,saved,removed=false
  globalThis.db={
    storage:{from:()=>({upload:(k,b,options)=>{
      path=k
      if(options.upsert!==false) throw Error()
      return {data:{path,id:picture}}
    },remove:()=>{removed=true}})},
    rpc:(name,args)=>name==="image_members"?{data:[]}:{retry:()=>{saved=args;throw Error("timeout")}}
  }
  assert.equal((await POST(request(),context)).ok,false)
  assert.equal(saved.object_id,picture)
  assert.equal(path,imageKey(product,saved.picture))
  assert.notEqual(saved.picture,picture)
  assert.equal(removed,false)
})

test("only complete permutations with one cover reach the atomic RPC",async()=>{
  globalThis.allowed=true
  globalThis.editor={userId:other}
  const a={id:picture,alt:"A",cover:true}, b={id:other,alt:"B",cover:false}
  const calls=[]
  globalThis.db={rpc:(name,args)=>name==="image_members"?{data:[picture,other]}:
    {retry:()=>{calls.push(args.items);return {data:true}}}}
  const save=items=>PUT(new Request(url,{method:"PUT",body:JSON.stringify(items),
    headers:{"content-type":"application/json"}}),context)
  for(const bad of [[a],[b,b],[a,{...b,cover:true}],[b,{...a,cover:false}],
    [a,{...b,id:product}],[a,{...b,path:key}],[a,{...b,id:picture}]]) assert.equal((await save(bad)).ok,false)
  assert.equal((await save([b,a])).status,204)
  assert.deepEqual(calls,[[b,a]])
})

test("migration enforces storage, visibility, lock and audit boundaries",()=>{
  const sql=readFileSync("supabase/migrations/20261223000100_product_images.sql","utf8")
  for(const check of ["AS RESTRICTIVE","FOR ALL TO anon,authenticated","o.id=object_id","o.name=path",
    "o.id=i.storage_id","p.status='published' AND v.active","AND c.active","AND s.active",
    "WHERE id=parent FOR UPDATE","i.product_id=parent AND i.id=","WITH ORDINALITY","changed<>total",
    "INSERT INTO private.staff_audit","FROM PUBLIC,anon,authenticated","TO service_role"])
    assert.ok(sql.includes(check),check)
})
