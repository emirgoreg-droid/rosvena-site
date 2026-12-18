import type { Metadata } from "next"
import { FavoritesPage } from "@/components/favorites-page"

export const metadata: Metadata = {
  title: "Favorilerim | ROSVENA",
  description: "Beğendiğiniz ROSVENA ürünlerini bir arada keşfedin.",
  robots: {
    index: false,
    follow: true,
  },
}

export default function Page() {
  return <FavoritesPage />
}
