import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"

export const metadata: Metadata = {
  title: "Yeni Ürünler | ROSVENA",
  description: "ROSVENA koleksiyonuna yeni eklenen ürünleri keşfedin.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/yeni-urunler",
  },
}

export default function YeniUrunlerPage() {
  return (
    <CategoryShop
      newOnly
      title="Yeni Ürünler"
      description="ROSVENA koleksiyonuna yeni eklenen ürünleri keşfedin."
      subcategories={["Banyo", "Mutfak", "Düzenleyiciler", "Ev & Yaşam", "Kişisel Bakım"]}
    />
  )
}
