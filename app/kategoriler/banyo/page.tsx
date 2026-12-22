import type { Metadata } from "next"
import { CatalogListing } from "@/components/catalog-listing"

export const metadata: Metadata = {
  title: "Banyo | ROSVENA",
  description:
    "Banyonuz için estetik ve işlevsel düzenleme çözümlerini keşfedin.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/banyo",
  },
}

export const dynamic = "force-dynamic"

export default function BanyoPage() {
  return (
    <CatalogListing
      category="banyo"
      title="Banyo"
      description="Banyonuz için estetik ve işlevsel çözümler."
    />
  )
}
