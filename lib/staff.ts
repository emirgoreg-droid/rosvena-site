import "server-only"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { parsePrice } from "@/lib/products"

import { contentSchema } from "@/lib/product-content"

function validateContent<T extends {category:string;content?:unknown}>(item:T,ctx:z.RefinementCtx) {
  const result=contentSchema(item.category).safeParse(item.content ?? {})
  if (!result.success || item.content===null) {
    ctx.addIssue({code:"custom",message:"Geçersiz ürün içeriği"})
    return z.NEVER
  }
  return {...item,content:result.data}
}

const rights = z.enum(["products","stock","cost","orders"])
export type Permission = z.infer<typeof rights>
export async function staff(required?:Permission) {
  const db = await createClient()
  const {data:{user},error} = await db.auth.getUser()
  if (error || !user) return null
  const result = await db.rpc("staff_permissions")
  const permissions = rights.array().min(1).safeParse(result.data)
  if (result.error || !permissions.success || (required && !permissions.data.includes(required))) return null
  return {db,userId:user.id,permissions:permissions.data}
}

const uuid = z.string().uuid()
const id = uuid.nullable()
const short = z.string().trim().min(1).max(200)
const amount = z.string().transform(parsePrice).pipe(z.number().int().positive().max(2147483647))
const number = z.string().regex(/^-?\d+$/).transform(Number).pipe(z.number().int().min(-2147483647).max(2147483647))
const flag = z.literal("on").optional().transform(value=>value==="on")
const status = z.enum(["draft","published","archived"])
const sku = z.string().regex(/^[A-Z0-9][A-Z0-9._/-]{0,79}$/)
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const label = z.string().trim().max(100)
const nonnegative = number.refine(n=>n>=0)

export const forms = {
  product:z.object({id,name:short,brand:short,slug,category:slug,sub:slug.nullable(),
    description:z.string().trim().max(12000),short:z.string().trim().max(500),sale:flag,fresh:flag,status,content:z.unknown().optional()}).transform(validateContent),
  variant:z.object({id,parent:uuid,sku,color:label,size:label,price:amount,discount:amount.nullable(),active:flag})
    .refine(v=>v.discount===null || v.discount<v.price),
  image:z.object({id:z.null(),parent:uuid,path:z.string().regex(/^\/images\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpg|jpeg|webp|avif)$/),
    alt:short,cover:flag,position:nonnegative}),
  stock:z.object({id:uuid,delta:number.refine(n=>n!==0),reason:z.string().trim().min(3).max(300)}),
  threshold:z.object({id:uuid,threshold:nonnegative}),
}

const category = z.object({name:z.string(),slug,active:z.boolean()})
const variant = z.object({id:uuid,sku,color:z.string(),size:z.string(),price:z.number(),discount:z.number().nullable(),active:z.boolean()})
const picture = z.object({id:uuid,path:z.string(),alt:z.string(),cover:z.boolean(),position:z.number()})
export const dashboard = z.object({
  products:z.number().optional(),empty:z.number().optional(),orders:z.number().optional(),reserved:z.number().optional(),
})
export const catalog = z.object({
  categories:category.extend({children:category.array()}).array(),
  products:z.object({id:uuid,name:z.string(),slug,status,brand:z.string(),short:z.string(),description:z.string(),
    category:slug,sub:slug.nullable(),sale:z.boolean(),fresh:z.boolean(),variants:variant.array(),images:picture.array(),content:z.unknown().optional()}).transform(validateContent).array(),
})
export const warehouse = z.object({
  variants:z.object({id:uuid,sku,name:z.string(),stock:z.number(),reserved:z.number(),threshold:z.number().nullable()}).array(),
  history:z.object({sku,delta:z.number(),resulting_stock:z.number(),reason:z.string(),actor:uuid,recorded_at:z.string()}).array(),
})
export const orderList = z.object({orders:z.object({
  order_number:z.string(),order_status:z.string(),payment_status:z.string(),subtotal_kurus:z.number(),created_at:z.string(),
}).array()})
