import { demoProducts } from "@/lib/demo-products"

export const catalog = process.env.NODE_ENV === "development" ? "development" : "production"
export const preview = catalog === "development" ? demoProducts : []

export function favoriteKey(id: unknown): id is string {
  return typeof id === "string" && (
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id) ||
    preview.some(product => product.id === id)
  )
}
