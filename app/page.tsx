
import { Header } from "@/components/header"
import { Hero } from "@/components/hero"
import { TrustBadges } from "@/components/trust-badges"
import { Categories } from "@/components/categories"
import { PromoBanners } from "@/components/promo-banners"
import { LivingSpaces } from "@/components/living-spaces"
import { InstagramSection } from "@/components/instagram-section"
import { BrandStory } from "@/components/brand-story"
import { Footer } from "@/components/footer"
import { brandGraph, publicPage, summary } from "@/lib/brand"

export const metadata = publicPage("/", "ROSVENA | Yaşam Alanını Kolaylaştır", summary)

export default function Home() {
  return (
    <main className="min-h-screen">
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(brandGraph).replace(/</g, "\\u003c") }} />
      <Header />
      <Hero />
      <TrustBadges />
      <Categories />
      <PromoBanners />
      <LivingSpaces />
      <InstagramSection />
      <BrandStory />
      <Footer />
    </main>
  )
}
