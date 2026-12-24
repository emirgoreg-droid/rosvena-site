export type ProductCategory = string

export interface Variant {
  variantId: string
  sku: string
  color?: string
  dimensions?: string
  price: number
  originalPrice?: number
  inStock: boolean
}

export interface Product {
  variantId?: string
  id: string
  slug: string
  name: string
  category: ProductCategory
  subcategory: string
  image: string
  description: string
  // Fiyatlar ve hesaplanan tutarlar tam sayı TRY kuruşudur.
  price: number | null
  categoryName?: string
  brand?: string
  details?: string
  createdAt?: string
  saleEnabled?: boolean
  inStock?: boolean
  variants?: Variant[]
  imageAlts?: string[]
  originalPrice?: number
  stock: number | null
  color?: string
  isNew?: boolean
  images?: string[]
  sku?: string
  material?: string
  dimensions?: string
  technical?: [string,string][]
  features?: string[]
  installation?: string
  careInstructions?: string
}

export const SALES_ENABLED = false

export function parsePrice(value: string) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim())
  if (!match) return NaN
  const cents = Number(match[1] + (match[2] ?? "").padEnd(2, "0"))
  return Number.isSafeInteger(cents) ? cents : NaN
}

export function available(product: Product) {
  return product.inStock ?? (product.stock ?? 0) > 0
}

export function formatPrice(price: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
  }).format(price / 100)
}


export const categoryNames: Record<ProductCategory, string> = {
  banyo: "Banyo",
  mutfak: "Mutfak",
  duzenleyiciler: "Düzenleyiciler",
  "ev-yasam": "Ev & Yaşam",
  "kisisel-bakim": "Kişisel Bakım",
}

export type ProductSort =
  | "recommended"
  | "price-asc"
  | "price-desc"
  | "newest"
  | "name-asc"
  | "name-desc"

export interface ProductFilters {
  categories?: string[]
  subcategories?: string[]
  minPrice?: number
  maxPrice?: number
  inStock?: boolean
  search?: string
  sort?: ProductSort
}

function normalizeSearch(value: string) {
  return value
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .trim()
}

export function filterProducts(
  items: Product[],
  filters: ProductFilters = {}
): Product[] {
  const query = normalizeSearch(filters.search ?? "")

  const words = query ? query.split(/\s+/) : []
  const result = items.flatMap((product): Product[] => {
    const category = product.categoryName ?? categoryNames[product.category]
    if (filters.categories?.length && !filters.categories.includes(category)) return []
    if (filters.subcategories?.length && !filters.subcategories.includes(product.subcategory)) return []

    // Fiyat, stok ve arama sözcükleri aynı seçenekte karşılanmalıdır.
    for (const variant of product.variants ?? [null]) {
      const item = variant ? { ...product, ...variant } : product
      if (filters.minPrice !== undefined && (item.price === null || item.price < filters.minPrice)) continue
      if (filters.maxPrice !== undefined && (item.price === null || item.price > filters.maxPrice)) continue
      if (filters.inStock && !available(item)) continue
      if (words.length) {
        const searchable = normalizeSearch([
          item.name, item.description, item.details, item.brand, item.sku, item.subcategory,
          category, item.color, item.dimensions,
        ].join(" "))
        if (!words.every(word => searchable.includes(word))) continue
      }
      return [item]
    }
    return []
  })

  return result.sort((a, b) => {
    switch (filters.sort) {
      case "price-asc":
      case "price-desc":
        if (a.price === null && b.price === null) return 0
        if (a.price === null) return 1
        if (b.price === null) return -1

        return filters.sort === "price-asc"
          ? a.price - b.price
          : b.price - a.price

      case "newest":
        if (a.createdAt && b.createdAt) return Date.parse(b.createdAt) - Date.parse(a.createdAt)
        return Number(Boolean(b.isNew)) - Number(Boolean(a.isNew))

      case "name-asc":
        return a.name.localeCompare(b.name, "tr")

      case "name-desc":
        return b.name.localeCompare(a.name, "tr")

      default:
        return 0
    }
  })
}
