import type { Metadata } from "next"
import { CategoryShop } from "@/components/category-shop"

export const metadata: Metadata = {
  title: "Kişisel Bakım | ROSVENA",
  description: "Günlük bakım rutinlerinizi kolaylaştıran pratik aksesuarlar.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/kisisel-bakim",
  },
}

export default function KisiselBakimPage() {
  return (
    <CategoryShop
      category="kisisel-bakim"
      title="Kişisel Bakım"
      description="Günlük bakım rutinlerinizi kolaylaştıran pratik aksesuarlar."
      subcategories={["Bakım Aksesuarları", "Makyaj Düzenleyicileri", "Kişisel Bakım Düzenleyicileri", "Seyahat Aksesuarları"]}
    />
  )
}
