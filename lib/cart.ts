import { z } from "zod"
import { preview } from "@/lib/favorite-catalog"

const key = z.string().refine(id => z.string().uuid().safeParse(id).success || preview.some(p => p.id === id))
export const line = z.object({
  variantId: key, quantity: z.number().int().min(1).max(999),
  seen: z.number().int().positive().optional(),
})
export const command = z.object({
  request: z.string().uuid(), action: z.enum(["delta","remove","clear"]),
  variantId: key.nullable(), delta: z.number().int().min(-999).max(999),
}).refine(c => (c.action === "clear") === (c.variantId === null) && (c.action === "delta") === (c.delta !== 0))
export type Line = z.infer<typeof line>
export type Command = z.infer<typeof command>
export type Quote = {
  variantId: string; quantity: number; price: number | null; name: string | null; slug: string | null
  color: string | null; size: string | null; image: string | null; sku: string | null; valid: boolean; more: boolean
}

export function applyDelta(lines: Line[], c: Command) {
  if (!c.variantId) return []
  const old = lines.find(row => row.variantId === c.variantId)
  const rest = lines.filter(row => row.variantId !== c.variantId)
  if (c.action === "remove") return rest
  return line.array().max(100).parse([...rest,line.parse({
    ...old, variantId:c.variantId, quantity:(old?.quantity ?? 0)+c.delta,
  })])
}

export function summarize(lines: Line[], quotes: Quote[]) {
  if (lines.length !== quotes.length) throw new Error("Eksik sepet")
  const items = quotes.map(q => {
    const source = lines.find(l => l.variantId === q.variantId)
    if (!source || q.quantity !== source.quantity) throw new Error("Sepet değişti")
    const valid = q.valid && q.price !== null && Number.isSafeInteger(q.price) && q.price > 0
    const lineTotal = valid ? q.price! * q.quantity : 0
    return {
      variantId:q.variantId, quantity:q.quantity, valid, more:q.more && valid, lineTotal,
      changed:source.seen !== undefined && source.seen !== q.price,
      product: { name:q.name ?? "Artık listelenmeyen ürün", slug:q.slug,
        image:q.image ?? "/placeholder.svg", price:q.price, sku:q.sku,
        color:[q.color,q.size].filter(Boolean).join(" / ") },
    }
  })
  const subtotal = items.reduce((sum,item) => sum + item.lineTotal,0)
  if (!Number.isSafeInteger(subtotal)) throw new Error("Tutar sınırı aşıldı")
  return { items, subtotal, cartCount:items.reduce((sum,item) => sum + item.quantity,0),
    eligible: items.length > 0 && items.every(i => i.valid && !i.variantId.startsWith("demo-")) }
}

const local = z.object({
  guest: line.array().max(100), pending:z.record(z.string(),command.array()),
  demos:z.record(z.string(),line.array().max(100)),
})
export type LocalCart = z.infer<typeof local>
export function decodeCart(raw: string | null) {
  const value = JSON.parse(raw ?? "[]")
  if (!Array.isArray(value)) return local.parse(value)
  return local.parse({guest:value.map(v => ({variantId:v.productId,quantity:v.quantity})),pending:{},demos:{}})
}

export function claimGuest(data: LocalCart, owner: string, uuid: () => string) {
  const pending = data.pending[owner] ??= []
  for (const row of data.guest) {
    const op: Command = { request:uuid(), action:"delta", variantId:row.variantId, delta:row.quantity }
    if (row.variantId.startsWith("demo-")) data.demos[owner] = applyDelta(data.demos[owner] ?? [], op)
    else pending.push(op)
  }
  data.guest = []
}
