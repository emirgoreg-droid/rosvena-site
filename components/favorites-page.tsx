"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Heart, ChevronRight, Trash2, ArrowRight } from "lucide-react"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ProductCard } from "@/components/product-card"
import { resolveFavorites, useFavorites } from "@/components/favorites-provider"

import type { Product } from "@/lib/products"

export function FavoritesPage() {
  const {
    favoriteIds,
    clearFavorites,
    isReady: synced,
    error: syncError,
    retry,
    owner,
  } = useFavorites()

  const [confirmClear, setConfirmClear] = useState<string | null | undefined>(undefined)

  const [results, setResults] = useState<{ ids: string[]; items: Map<string, Product> | null }>()
  useEffect(() => {
    if (!synced || !favoriteIds.length) return
    let current = true
    resolveFavorites(favoriteIds).then(items => {
      if (current) setResults({ ids: favoriteIds, items })
    }).catch(() => {
      if (current) setResults({ ids: favoriteIds, items: null })
    })
    return () => { current = false }
  }, [favoriteIds, synced])

  const error = syncError || (results?.ids === favoriteIds && !results.items)
  const isReady = synced && !error && (
    results?.ids === favoriteIds || favoriteIds.every(id => results?.items?.has(id))
  )
  const favoriteProducts = favoriteIds
    .map(id => results?.items?.get(id))
    .filter((product) => product !== undefined)

  const hasDemo = favoriteProducts.some(
    (product) => product.id.startsWith("demo-")
  )

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F1] text-[#242321]">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-[1600px] px-5 md:px-10 lg:px-14">

          <nav
            aria-label="Sayfa yolu"
            className="flex items-center gap-2 pb-6 pt-12 text-xs text-[#77736D]"
          >
            <Link href="/" className="hover:text-[#957344]">
              Ana Sayfa
            </Link>

            <ChevronRight size={12} />

            <span aria-current="page" className="text-[#242321]">
              Favorilerim
            </span>
          </nav>

          <div className="pb-8">
            <h1 className="font-serif text-3xl md:text-4xl">
              Favorilerim
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#77736D]">
              {isReady && owner === null ? "Misafir favorileriniz bu tarayıcıda saklanır. Giriş yaptığınızda hesabınıza eklenir." : "Beğendiğiniz ürünleri bir arada keşfedin."}
            </p>
          </div>

          {hasDemo && (
            <p className="mb-5 rounded-md border border-[#E2DED7] bg-[#FCFBF9] p-3 text-xs text-[#77736D]">
              Tasarım önizlemesi — Listede temsili ürünler bulunmaktadır.
            </p>
          )}

          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 border-y border-[#E2DED7] py-3">
            <span aria-live="polite" className="text-xs text-[#77736D]">
              {isReady
                ? `${favoriteProducts.length} favori ürün`
                : error ? "Eşitleme başarısız" : "Favoriler yükleniyor..."}
            </span>

            {favoriteProducts.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClear(owner)}
                className="flex items-center gap-2 text-xs text-[#77736D] transition-colors hover:text-[#957344]"
              >
                <Trash2 size={15} strokeWidth={1.5} />
                Tümünü Temizle
              </button>
            )}
          </div>

          {confirmClear === owner && favoriteProducts.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#E2DED7] bg-[#FCFBF9] p-5">
              <p className="text-sm">
                Tüm favorilerinizi kaldırmak istediğinizden emin misiniz?
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmClear(undefined)}
                  className="rounded-md border border-[#E2DED7] px-4 py-2.5 text-xs"
                >
                  Vazgeç
                </button>

                <button
                  type="button"
                  onClick={() => {
                    clearFavorites()
                    setConfirmClear(undefined)
                  }}
                  className="rounded-md bg-[#242321] px-4 py-2.5 text-xs text-white hover:bg-[#957344]"
                >
                  Evet, Temizle
                </button>
              </div>
            </div>
          )}

          <section className="min-h-[420px] py-10 md:py-14">

            {error ? (
              <div role="alert" className="py-12 text-center text-[#51483D]">
                <p>Favorileriniz eşitlenemedi. Bağlantınızı kontrol edip tekrar deneyin.</p>
                <button onClick={retry} className="mt-4 rounded-lg bg-[#242321] px-5 py-3 text-white">Yeniden Dene</button>
              </div>
            ) : !isReady ? (
              <div className="flex min-h-[320px] items-center justify-center text-sm text-[#77736D]">
                Favorileriniz yükleniyor...
              </div>
            ) : favoriteProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 lg:gap-6">
                {favoriteProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    detailEnabled
                  />
                ))}
              </div>
            ) : (
              <div className="flex min-h-[320px] flex-col items-center justify-center text-center">

                <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#E2DED7] bg-[#EDEBE7]">
                  <Heart
                    size={32}
                    strokeWidth={1.2}
                    className="text-[#A17C4D]"
                  />
                </div>

                <h2 className="mt-6 font-serif text-2xl">
                  Henüz favori ürününüz yok.
                </h2>

                <p className="mt-3 max-w-sm text-sm leading-6 text-[#77736D]">
                  Beğendiğiniz ürünlerin kalp simgesine
                  dokunarak kendi koleksiyonunuzu oluşturabilirsiniz.
                </p>

                <Link
                  href="/kategoriler"
                  className="mt-7 inline-flex items-center gap-3 rounded-md bg-[#242321] px-6 py-3.5 text-xs font-medium text-white transition-colors hover:bg-[#957344]"
                >
                  Koleksiyonu Keşfet
                  <ArrowRight size={15} />
                </Link>

              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
