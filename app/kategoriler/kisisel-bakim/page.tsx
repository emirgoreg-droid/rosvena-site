import type { Metadata } from "next"
import { CatalogListing } from "@/components/catalog-listing"

export const metadata: Metadata = {
  title: "Kişisel Bakım | ROSVENA",
  description: "Günlük bakım rutinlerinizi kolaylaştıran pratik aksesuarlar.",
  alternates: {
    canonical: "https://rosvena.com/kategoriler/kisisel-bakim",
  },
}

export const dynamic = "force-dynamic"

export default function KisiselBakimPage() {
  return (
    <CatalogListing
      category="kisisel-bakim"
      title="Kişisel Bakım"
      description="Günlük bakım rutinlerinizi kolaylaştıran pratik aksesuarlar."
    />
  )
}
