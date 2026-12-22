import { Header } from "@/components/header"
import { Footer } from "@/components/footer"

export function CatalogError() {
  return (
    <p role="alert" className="mx-auto max-w-[1500px] px-5 py-10 text-center text-sm text-[#51483D]">
      Katalog şu anda yüklenemiyor. Lütfen daha sonra tekrar deneyin.
    </p>
  )
}

export function CatalogUnavailable() {
  return <div className="min-h-screen bg-[#F5F4F1]"><Header /><main className="min-h-[55vh]"><CatalogError /></main><Footer /></div>
}
