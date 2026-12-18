import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"
import { categoryNames } from "@/lib/products"

interface ProductsPageProps {
  searchParams: Promise<{
    ara?: string | string[]
  }>
}

function getQuery(value?: string | string[]) {
  const query = Array.isArray(value) ? value[0] : value

  return (query ?? "").trim().slice(0, 120)
}

export async function generateMetadata({
  searchParams,
}: ProductsPageProps): Promise<Metadata> {
  const params = await searchParams
  const query = getQuery(params.ara)

  return {
    title: query
      ? "Arama Sonuçları | ROSVENA"
      : "Tüm Ürünler | ROSVENA",

    description:
      "ROSVENA'nın yaşam alanınızı kolaylaştıran ürün koleksiyonunu keşfedin.",

    alternates: {
      canonical: "https://rosvena.com/urunler",
    },

    robots: {
      index: !query,
      follow: true,
    },
  }
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams
  const query = getQuery(params.ara)

  return (
    <CategoryShop
      key={query}
      allProducts
      searchQuery={query}
      title={query ? "Arama Sonuçları" : "Tüm Ürünler"}
      description={
        query
          ? `"${query}" için arama sonuçları.`
          : "Yaşam alanınız için tüm ROSVENA ürünlerini keşfedin."
      }
      subcategories={Object.values(categoryNames)}
    />
  )
}
