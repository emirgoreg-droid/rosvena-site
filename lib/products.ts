export type ProductCategory =
  | "banyo"
  | "mutfak"
  | "duzenleyiciler"
  | "ev-yasam"
  | "kisisel-bakim"

export interface Product {
  id: string
  slug: string
  name: string
  category: ProductCategory
  subcategory: string
  image: string
  description: string
  price: number | null
  originalPrice?: number
  stock: number | null
  color?: string
  isNew?: boolean
  images?: string[]
  sku?: string
  material?: string
  dimensions?: string
  features?: string[]
  installation?: string
  careInstructions?: string
}

export const SALES_ENABLED = false

export const products: Product[] = []

export function getProductsByCategory(category: ProductCategory) {
  return products.filter((product) => product.category === category)
}

export function getProductBySlug(slug: string) {
  return products.find((product) => product.slug === slug)
}

export function formatPrice(price: number) {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
  }).format(price)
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

  const result = items.filter((product) => {
    if (
      filters.categories?.length &&
      !filters.categories.includes(categoryNames[product.category])
    ) {
      return false
    }

    if (
      filters.subcategories?.length &&
      !filters.subcategories.includes(product.subcategory)
    ) {
      return false
    }

    if (
      filters.minPrice !== undefined &&
      (product.price === null || product.price < filters.minPrice)
    ) {
      return false
    }

    if (
      filters.maxPrice !== undefined &&
      (product.price === null || product.price > filters.maxPrice)
    ) {
      return false
    }

    if (
      filters.inStock &&
      (product.stock === null || product.stock <= 0)
    ) {
      return false
    }

    if (query) {
      const searchable = normalizeSearch(
        [
          product.name,
          product.description,
          product.subcategory,
          categoryNames[product.category],
          product.color ?? "",
        ].join(" ")
      )

      if (!query.split(/\s+/).every((word) => searchable.includes(word))) {
        return false
      }
    }

    return true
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
