import "server-only"
import { cache } from "react"
import { isolatedClient } from "@/lib/supabase/isolated"
import { directorySchema, mapProduct } from "@/lib/catalog-model"
import type { Product } from "@/lib/products"

const fields = `
  id,slug,name,brand,short_description,description,content,status,created_at,sale_enabled,is_new,
  categories!inner(slug,name,active),subcategories(slug,name,active),
  product_variants!inner(id,sku,color,size_label,currency,price_kurus,discount_kurus,in_stock,active,sort_order),
  product_images(id,image_path,alt_text,is_cover,sort_order)
` as const

export const directory = cache(async () => {
  try {
    const { data, error } = await isolatedClient().from("categories")
      .select("slug,name,description,image_path,sort_order,active,subcategories(slug,name,sort_order,active)")
      .order("sort_order").order("slug")
    if (error || !data) return null
    return directorySchema.array().parse(data).map((row, i) => ({
      slug: row.slug, name: row.name, description: row.description,
      number: String(i + 1).padStart(2, "0"), featured: row.slug === "banyo",
      href: "/kategoriler/" + row.slug, image: row.image_path ?? "/placeholder.svg",
      children: row.subcategories.sort((a,b) => a.sort_order - b.sort_order).map(sub => sub.name),
    }))
  } catch {
    return null
  }
})

type Query = { category?: string; slug?: string; ids?: string[]; limit?: number; newOnly?: boolean }
export async function published(query: Query = {}): Promise<Product[] | null> {
  try {
    const client = isolatedClient()
    const result: Product[] = []
    const size = 100
    for (let offset = 0; ; offset += size) {
      let request = client.from("products").select(fields)
        .eq("status", "published").eq("product_variants.active", true)
        .order("created_at", { ascending: false }).order("id")
      if (query.category) request = request.eq("category_slug", query.category)
      if (query.slug) request = request.eq("slug", query.slug)
      if (query.ids) request = request.in("id", query.ids)
      if (query.newOnly) request = request.eq("is_new", true)
      const count = Math.min(size, (query.limit ?? Infinity) - offset)
      const { data, error } = await request.range(offset, offset + count - 1)
      if (error || !data) return null
      result.push(...data.map(mapProduct))
      if (data.length < count || result.length === query.limit) return result
    }
  } catch {
    return null
  }
}

export const bySlug = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return undefined
  if (process.env.NODE_ENV === "development" && slug.startsWith("demo-")) {
    const { demoProducts } = await import("@/lib/demo-products")
    return demoProducts.find(p => p.slug === slug)
  }
  const matches = await published({ slug, limit: 1 })
  return matches === null ? null : matches[0]
})
