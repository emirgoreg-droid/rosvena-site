import type { Metadata } from "next"
import { CartPage } from "@/components/cart-page"

export const metadata: Metadata = {
  title: "Alışveriş Sepetim | ROSVENA",
  description:
    "ROSVENA alışveriş sepetinizdeki ürünleri inceleyin ve düzenleyin.",
  robots: {
    index: false,
    follow: true,
  },
}

export default function Page() {
  return <CartPage />
}
