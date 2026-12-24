import { contentSchema, commonFields, extraFields } from "@/lib/product-content"
import { imageUrl } from "@/lib/image-path"
import { z } from "zod"
import type { Product, Variant } from "@/lib/products"

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
const path = z.string().regex(/^(?:\/images\/|products\/)(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp|avif)$/)
const order = z.number().int().nonnegative()
const cents = z.number().int().positive().max(2147483647)
const option = z.object({
  id: z.string().uuid(), sku: z.string().min(1), color: z.string(), size_label: z.string(),
  price_kurus: cents, discount_kurus: cents.nullable(), currency: z.literal("TRY"),
  in_stock: z.boolean(), active: z.literal(true), sort_order: order,
}).refine(row => row.discount_kurus === null || row.discount_kurus < row.price_kurus)
const image = z.object({
  id: z.string().uuid().optional(), image_path: path, alt_text: z.string().min(1), is_cover: z.boolean(), sort_order: order,
})
const category = z.object({ slug, name: z.string().min(1), active: z.literal(true) })
export const directorySchema = category.extend({
  description: z.string(), image_path: path.nullable(), sort_order: order,
  subcategories: z.array(category.extend({ sort_order: order })),
})
const schema = z.object({
  id: z.string().uuid(), slug, name: z.string().min(1), brand: z.string().min(1),
  content:z.unknown().optional(), short_description: z.string(), description: z.string(), status: z.literal("published"),
  created_at: z.string().datetime({ offset: true }), sale_enabled: z.boolean(), is_new: z.boolean(),
  categories: category, subcategories: category.nullable(),
  product_variants: z.array(option).min(1), product_images: z.array(image),
})

export function mapProduct(row: unknown): Product {
  const data = schema.parse(row)
  const content = contentSchema(data.categories.slug).safeParse(data.content).data
  const technical = Object.entries({...commonFields,...extraFields(data.categories.slug)})
    .flatMap(([labelKey,label])=>{
      const value=content?.[labelKey]
      return typeof value==="string" ? [[label,value] as [string,string]] : []
    })
  const variants: Variant[] = data.product_variants
    .sort((a,b) => Number(b.in_stock) - Number(a.in_stock) || a.sort_order - b.sort_order || a.sku.localeCompare(b.sku))
    .map(v => ({
      variantId: v.id, sku: v.sku, color: v.color || undefined, dimensions: v.size_label || undefined,
      inStock: v.in_stock, price: v.discount_kurus ?? v.price_kurus,
      originalPrice: v.discount_kurus === null ? undefined : v.price_kurus,
    }))
  const images = data.product_images.flatMap(item => {
    const url = imageUrl(data.id, item.id, item.image_path)
    return url ? [{...item, image_path:url}] : []
  })
    .sort((a,b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order ||
      a.image_path.localeCompare(b.image_path))
  return {
    id: data.id, slug: data.slug, name: data.name, brand: data.brand,
    category: data.categories.slug, categoryName: data.categories.name,
    subcategory: data.subcategories?.name ?? "",
    description: data.short_description || data.description, details: data.description,
    createdAt: data.created_at, saleEnabled: data.sale_enabled, isNew: data.is_new,
    image: images[0]?.image_path ?? "/placeholder.svg",
    images: images.map(item => item.image_path), imageAlts: images.map(item => item.alt_text),
    technical, features:content?.features,
    stock: null, variants, ...variants[0],
  }
}
