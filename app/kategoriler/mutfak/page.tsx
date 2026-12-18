import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"

export const metadata: Metadata = {
  title: "Mutfak | ROSVENA",
  description: "Mutfağınız için pratik, estetik ve işlevsel çözümler.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/mutfak",
  },
}

export default function MutfakPage() {
  return (
    <CategoryShop
      category="mutfak"
      title="Mutfak"
      description="Mutfağınız için pratik, estetik ve işlevsel çözümler."
      subcategories={["Mutfak Rafları", "Mutfak Düzenleyicileri", "Baharatlıklar", "Yardımcı Mutfak Gereçleri", "Mutfak Aksesuarları"]}
    />
  )
}
