import type { Metadata } from "next"
import { CatalogListing } from "@/components/catalog-listing"

export const metadata: Metadata = {
  title: "Mutfak | ROSVENA",
  description: "Mutfağınız için pratik, estetik ve işlevsel çözümler.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/mutfak",
  },
}

export const dynamic = "force-dynamic"

export default function MutfakPage() {
  return (
    <CatalogListing
      category="mutfak"
      title="Mutfak"
      description="Mutfağınız için pratik, estetik ve işlevsel çözümler."
    />
  )
}
