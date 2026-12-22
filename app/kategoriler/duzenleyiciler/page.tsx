import type { Metadata } from "next"
import { CatalogListing } from "@/components/catalog-listing"

export const metadata: Metadata = {
  title: "Düzenleyiciler | ROSVENA",
  description: "Yaşam alanlarınızda düzeni kolaylaştıran çözümler.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/duzenleyiciler",
  },
}

export const dynamic = "force-dynamic"

export default function DuzenleyicilerPage() {
  return (
    <CatalogListing
      category="duzenleyiciler"
      title="Düzenleyiciler"
      description="Yaşam alanlarınızda düzeni kolaylaştıran çözümler."
    />
  )
}
