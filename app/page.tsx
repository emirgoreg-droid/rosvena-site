
import { Header } from "@/components/header"
import { Hero } from "@/components/hero"
import { TrustBadges } from "@/components/trust-badges"
import { Categories } from "@/components/categories"
import { PromoBanners } from "@/components/promo-banners"
import { LivingSpaces } from "@/components/living-spaces"
import { InstagramSection } from "@/components/instagram-section"
import { BrandStory } from "@/components/brand-story"
import { Footer } from "@/components/footer"

import { directory, published } from "@/lib/catalog-server"
import { ProductCard } from "@/components/product-card"
import { CatalogError } from "@/components/catalog-state"

export const dynamic = "force-dynamic"

export default async function Home() {
  const [categories, arrivals] = await Promise.all([
    directory(), published({ newOnly: true, limit: 4 }),
  ])
  return (
    <main className="min-h-screen">
      <Header />
      <Hero />
      <TrustBadges />
      <Categories />
      {categories && (arrivals === null ? <CatalogError /> : arrivals.length > 0 && (
        <section className="mx-auto max-w-[1500px] px-5 pb-14 md:px-7">
          <h2 className="mb-8 font-serif text-2xl text-[#1A1A1A] md:text-3xl">Yeni Ürünler</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
            {arrivals.map(product => <ProductCard key={product.id} product={product} detailEnabled />)}
          </div>
        </section>
      ))}
      <PromoBanners />
      <LivingSpaces />
      <InstagramSection />
      <BrandStory />
      <Footer />
    </main>
  )
}
