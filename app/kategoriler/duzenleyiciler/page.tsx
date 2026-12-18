import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"

export const metadata: Metadata = {
  title: "Düzenleyiciler | ROSVENA",
  description: "Yaşam alanlarınızda düzeni kolaylaştıran çözümler.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/duzenleyiciler",
  },
}

export default function DuzenleyicilerPage() {
  return (
    <CategoryShop
      category="duzenleyiciler"
      title="Düzenleyiciler"
      description="Yaşam alanlarınızda düzeni kolaylaştıran çözümler."
      subcategories={["Çekmece Düzenleyicileri", "Dolap Düzenleyicileri", "Saklama Kutuları", "Çok Amaçlı Düzenleyiciler", "Askılar ve Raflar"]}
    />
  )
}
