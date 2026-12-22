import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ProductDetail } from "@/components/product-detail"
import { bySlug, published } from "@/lib/catalog-server"
import { CatalogUnavailable, CatalogError } from "@/components/catalog-state"

export const dynamic = "force-dynamic"

interface ProductPageProps {
  searchParams: Promise<{ sku?: string | string[] }>
  params: Promise<{
    slug: string
  }>
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const product = await bySlug(slug)

  if (!product) {
    return {
      title: product === null ? "Katalog | ROSVENA" : "Ürün Bulunamadı | ROSVENA",
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const isDemo = product.id.startsWith("demo-")

  return {
    title: `${product.name} | ROSVENA`,
    description: product.description,

    alternates: {
      canonical: `https://rosvena.com/urun/${product.slug}`,
    },

    robots: {
      index: !isDemo,
      follow: !isDemo,
    },

    openGraph: {
      title: `${product.name} | ROSVENA`,
      description: product.description,
      images: [
        {
          url: product.image.startsWith("/")
            ? `https://rosvena.com${product.image}`
            : product.image,
          alt: product.imageAlts?.[0] ?? product.name,
        },
      ],
    },
  }
}

export default async function ProductPage({
  params, searchParams,
}: ProductPageProps) {
  const { slug } = await params
  const product = await bySlug(slug)

  if (product === null) return <CatalogUnavailable />
  if (!product) {
    notFound()
  }

  const isDemo = product.id.startsWith("demo-")

  const catalog = isDemo && process.env.NODE_ENV === "development"
    ? (await import("@/lib/demo-products")).demoProducts
    : await published({ category: product.category, limit: 5 })

  const relatedProducts = (catalog ?? [])
    .filter(
      (item) =>
        item.category === product.category &&
        item.id !== product.id
    )
    .slice(0, 4)

  const { sku } = await searchParams
  const selected = product.variants?.find(variant => variant.sku === sku)
  return (
    <>
      {!catalog && <CatalogError />}
      <ProductDetail
        key={product.id + (selected?.sku ?? "")}
        product={selected ? { ...product, ...selected } : product}
        relatedProducts={relatedProducts}
        isDemo={isDemo}
      />
    </>
  )
}
