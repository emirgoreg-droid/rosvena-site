import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"

export const metadata: Metadata = {
  title: "Ev & Yaşam | ROSVENA",
  description: "Evinizin her köşesi için sade, zarif ve kullanışlı detaylar.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/ev-yasam",
  },
}

export default function EvYasamPage() {
  return (
    <CategoryShop
      category="ev-yasam"
      title="Ev & Yaşam"
      description="Evinizin her köşesi için sade, zarif ve kullanışlı detaylar."
      subcategories={["Ev Aksesuarları", "Dekoratif Ürünler", "Ev Düzenleyicileri", "Yaşam Alanı Aksesuarları"]}
    />
  )
}
