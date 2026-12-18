import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"

export const metadata: Metadata = {
  title: "Banyo | ROSVENA",
  description:
    "Banyonuz için estetik ve işlevsel düzenleme çözümlerini keşfedin.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/banyo",
  },
}

export default function BanyoPage() {
  return (
    <CategoryShop
      category="banyo"
      title="Banyo"
      description="Banyonuz için estetik ve işlevsel çözümler."
      subcategories={[
        "Duş Rafları",
        "Havluluklar",
        "Banyo Düzenleyicileri",
        "Sabunluklar",
        "Banyo Aksesuarları",
      ]}
    />
  )
}
