import type { Metadata } from "next"
import { CatalogListing } from "@/components/catalog-listing"

export const metadata: Metadata = {
  title: "Ev & Yaşam | ROSVENA",
  description: "Evinizin her köşesi için sade, zarif ve kullanışlı detaylar.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/ev-yasam",
  },
}

export const dynamic = "force-dynamic"

export default function EvYasamPage() {
  return (
    <CatalogListing
      category="ev-yasam"
      title="Ev & Yaşam"
      description="Evinizin her köşesi için sade, zarif ve kullanışlı detaylar."
    />
  )
}
