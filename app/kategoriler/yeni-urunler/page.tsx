import type { Metadata } from "next"
import { CatalogListing } from "@/components/catalog-listing"

export const metadata: Metadata = {
  title: "Yeni Ürünler | ROSVENA",
  description: "ROSVENA koleksiyonuna yeni eklenen ürünleri keşfedin.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/yeni-urunler",
  },
}

export const dynamic = "force-dynamic"

export default function YeniUrunlerPage() {
  return (
    <CatalogListing
      newOnly
      title="Yeni Ürünler"
      description="ROSVENA koleksiyonuna yeni eklenen ürünleri keşfedin."
    />
  )
}
