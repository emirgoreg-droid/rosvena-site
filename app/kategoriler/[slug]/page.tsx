import { CatalogListing } from "@/components/catalog-listing"

export const dynamic = "force-dynamic"

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <CatalogListing category={slug} title="" description="" />
}
