"use server"

import { createClient } from "@/lib/supabase/server"
import { trustedOrigin } from "@/lib/security/auth-guard"
import { preview } from "@/lib/favorite-catalog"
import { command, line, summarize, type Command, type Line, type Quote } from "@/lib/cart"

export async function writeCart(owner: string, input: Command) {
  const parsed = command.safeParse(input)
  if (!parsed.success || !(await trustedOrigin())) return null
  const c = parsed.data
  if (c.variantId?.startsWith("demo-")) return null
  const db = await createClient()
  const {data:{user},error} = await db.auth.getUser()
  if (error || !user || user.id !== owner) return null
  const result = await db.rpc("change_cart", {
    p_request:c.request, p_action:c.action, p_variant:c.variantId, p_delta:c.delta,
  }).retry(false)
  return result.error || typeof result.data !== "boolean" ? null : result.data
}

export async function readCart(owner: string | null, local: Line[]) {
  const db = await createClient()
  const {data:{user},error} = await db.auth.getUser()
  let lines = line.array().max(100).parse(local)
  if (owner !== null) {
    if (error || !user || user.id !== owner || lines.some(l => !l.variantId.startsWith("demo-"))) return null
    const result = await db.from("cart_items").select("variant_id,quantity,seen_price")
      .eq("user_id",user.id).order("variant_id")
    if (result.error || !result.data) return null
    lines = [...result.data.map(row => line.parse({
      variantId:row.variant_id, quantity:row.quantity, seen:row.seen_price,
    })), ...lines]
  } else if (user || error?.name !== "AuthSessionMissingError") return null

  const real = lines.filter(l => !l.variantId.startsWith("demo-"))
  const quotes: Quote[] = []
  if (real.length) {
    const result = await db.rpc("cart_quote",{p_lines:real.map(({variantId,quantity})=>({variantId,quantity}))})
    if (result.error || !Array.isArray(result.data)) return null
    quotes.push(...result.data)
  }
  for (const row of lines) {
    const demo = preview.find(p => p.id === row.variantId)
    if (!demo) continue
    const stock = demo.stock ?? 0
    quotes.push({...row, price:demo.price,name:demo.name,slug:demo.slug,image:demo.image,
      color:demo.color ?? null, size:null, sku:null, valid:stock>=row.quantity, more:stock>row.quantity})
  }
  return summarize(lines,quotes)
}
