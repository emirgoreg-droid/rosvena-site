import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { ProductDetail } from "@/components/product-detail"
import { products } from "@/lib/products"
import { demoProducts } from "@/lib/demo-products"

interface ProductPageProps {
  params: Promise<{
    slug: string
  }>
}

function findProduct(slug: string) {
  const realProduct = products.find(
    (product) => product.slug === slug
  )

  if (realProduct) {
    return {
      product: realProduct,
      isDemo: false,
    }
  }

  if (process.env.NODE_ENV === "development") {
    const demoProduct = demoProducts.find(
      (product) => product.slug === slug
    )

    if (demoProduct) {
      return {
        product: demoProduct,
        isDemo: true,
      }
    }
  }

  return null
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params
  const result = findProduct(slug)

  if (!result) {
    return {
      title: "Ürün Bulunamadı | ROSVENA",
      robots: {
        index: false,
        follow: false,
      },
    }
  }

  const { product, isDemo } = result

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
          alt: product.name,
        },
      ],
    },
  }
}

export default async function ProductPage({
  params,
}: ProductPageProps) {
  const { slug } = await params
  const result = findProduct(slug)

  if (!result) {
    notFound()
  }

  const { product, isDemo } = result

  const catalog = isDemo ? demoProducts : products

  const relatedProducts = catalog
    .filter(
      (item) =>
        item.category === product.category &&
        item.id !== product.id
    )
    .slice(0, 4)

  return (
    <ProductDetail
      key={product.id}
      product={product}
      relatedProducts={relatedProducts}
      isDemo={isDemo}
    />
  )
}
