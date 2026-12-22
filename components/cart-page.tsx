"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"

import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
} from "lucide-react"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { useCart } from "@/components/cart-provider"
import { formatPrice } from "@/lib/products"

export function CartPage() {
  const cart = useCart()
  const [confirmClear, setConfirmClear] = useState<string | null | undefined>(undefined)

  const hasDemo = cart.items.some((item) =>
    item.variantId.startsWith("demo-")
  )

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F1]">
      <Header />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-20 pt-7 sm:px-6 md:px-10 md:pt-10">

        {/* BREADCRUMB */}
        <nav
          aria-label="Sayfa konumu"
          className="flex items-center gap-2 text-xs text-[#77736D]"
        >
          <Link href="/" className="hover:text-[#957344]">
            Ana Sayfa
          </Link>

          <ChevronRight size={13} />

          <span
            aria-current="page"
            className="text-[#242321]"
          >
            Alışveriş Sepetim
          </span>
        </nav>

        {/* PAGE TITLE */}
        <div className="mb-8 mt-9 md:mb-10 md:mt-12">
          <span className="text-[10px] font-medium tracking-[0.22em] text-[#957344]">
            ROSVENA COLLECTION
          </span>

          <h1 className="mt-3 font-serif text-3xl text-[#242321] md:text-[42px]">
            Alışveriş Sepetim
          </h1>

          <p className="mt-3 text-sm leading-6 text-[#77736D]">
            Yaşam alanınız için seçtiğiniz ürünleri bir arada inceleyin.
          </p>
        </div>

        {/* DEMO NOTICE */}
        {process.env.NODE_ENV === "development" && hasDemo && (
          <div className="mb-6 rounded-lg border border-[#E2DED7] bg-[#FCFBF9] px-4 py-3 text-xs leading-5 text-[#957344]">
            Temsili ürünler — Sepet sistemi test edilmektedir.
            Gerçek sipariş veya ödeme oluşturulmaz.
          </div>
        )}

        {cart.notice && <p role="status" className="mb-4 text-sm">{cart.notice}</p>}
        {!!cart.pending && <div className="mb-5 text-sm">
          {cart.pending} değişiklik uygulanamadı. <button className="underline" onClick={cart.refresh}>Tekrar dene</button>
          <button className="ml-4 underline" onClick={() => {
            if (window.confirm("Bekleyen değişikliklerden vazgeçilsin mi?")) cart.discard()
          }}>Bekleyenlerden vazgeç</button>
        </div>}
        {cart.failed ? <button className="underline" onClick={cart.refresh}>Yeniden dene</button> : !cart.isReady ? (

          /* LOADING STATE */
          <div
            role="status"
            className="rounded-xl border border-[#E2DED7] bg-[#FCFBF9] px-6 py-20 text-center text-sm text-[#77736D]"
          >
            Sepetiniz yükleniyor...
          </div>

        ) : cart.items.length === 0 ? (

          /* EMPTY CART */
          <section className="rounded-xl border border-[#E2DED7] bg-[#FCFBF9] px-6 py-16 text-center md:py-24">

            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border border-[#E8D9C3] bg-[#F1EAE0]">
              <ShoppingBag
                size={38}
                strokeWidth={1.2}
                className="text-[#B58B55]"
              />
            </div>

            <h2 className="mt-7 font-serif text-2xl text-[#242321] md:text-3xl">
              Sepetiniz şu anda boş.
            </h2>

            <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-[#77736D]">
              Yaşam alanınıza zarif ve işlevsel dokunuşlar katacak
              ürünlerimizi keşfedin.
            </p>

            <Link
              href="/kategoriler"
              className="mt-8 inline-flex items-center justify-center gap-3 rounded-md bg-[#242321] px-7 py-4 text-sm font-medium text-white transition-colors hover:bg-[#987044]"
            >
              Koleksiyonu Keşfet
              <ArrowRight size={17} />
            </Link>

            <div className="mt-5">
              <Link
                href="/favoriler"
                className="text-xs text-[#957344] underline-offset-4 hover:underline"
              >
                Favorilerimi Görüntüle
              </Link>
            </div>

          </section>

        ) : (

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_390px] xl:gap-8">

            {/* PRODUCT LIST */}
            <section className="min-w-0">

              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                <p
                  aria-live="polite"
                  className="text-sm text-[#77736D]"
                >
                  Sepetinizde{" "}
                  <span className="font-medium text-[#242321]">
                    {cart.cartCount} ürün
                  </span>{" "}
                  bulunuyor.
                </p>

                <button
                  type="button"
                  onClick={() => setConfirmClear(cart.owner)}
                  className="flex items-center gap-2 text-xs text-[#77736D] transition-colors hover:text-[#957344]"
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                  Sepeti Temizle
                </button>

              </div>

              {/* CLEAR CONFIRMATION */}
              {confirmClear === cart.owner && (
                <div
                  role="group"
                  aria-label="Sepeti temizleme onayı"
                  className="mb-4 rounded-lg border border-[#DCC9AF] bg-[#FCFBF9] p-4"
                >
                  <p className="text-sm font-medium text-[#242321]">
                    Sepetinizdeki tüm ürünleri kaldırmak istediğinizden emin misiniz?
                  </p>

                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(undefined)}
                      className="rounded-md border border-[#E2DED7] px-4 py-2.5 text-xs text-[#51483D] hover:bg-[#EDEBE7]"
                    >
                      Vazgeç
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        cart.clearCart()
                        setConfirmClear(undefined)
                      }}
                      className="rounded-md bg-[#242321] px-4 py-2.5 text-xs text-white hover:bg-[#987044]"
                    >
                      Evet, Temizle
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#E2DED7] overflow-hidden rounded-xl border border-[#E2DED7] bg-[#FCFBF9]">

                {cart.items.map((item) => (
                  <article
                    key={item.variantId}
                    className="flex flex-wrap items-start gap-4 p-4 sm:flex-nowrap sm:items-center md:gap-6 md:p-6"
                  >

                    {/* PRODUCT IMAGE */}
                    <Link
                      href={item.product.slug ? `/urun/${item.product.slug}?sku=${encodeURIComponent(item.product.sku ?? "")}` : "/urunler"}
                      className="relative h-[90px] w-[90px] shrink-0 overflow-hidden rounded-lg border border-[#E2DED7] bg-[#EDEBE7] sm:h-[110px] sm:w-[110px] xl:h-[130px] xl:w-[130px]"
                    >
                      <Image
                        src={item.product.image}
                        alt={item.product.name}
                        fill
                        sizes="(max-width: 640px) 90px, 130px"
                        className="object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </Link>

                    {/* PRODUCT INFORMATION */}
                    <div className="min-w-0 flex-1">

                      <span className="text-[10px] font-medium tracking-[0.16em] text-[#957344]">
                        ROSVENA
                      </span>

                      <h2 className="mt-2 text-sm font-medium leading-6 text-[#242321] md:text-base">
                        <Link
                          href={item.product.slug ? `/urun/${item.product.slug}?sku=${encodeURIComponent(item.product.sku ?? "")}` : "/urunler"}
                          className="hover:text-[#957344]"
                        >
                          {item.product.name}
                        </Link>
                      </h2>

                      {item.product.color && (
                        <p className="mt-1 text-xs text-[#77736D]">
                          {item.product.color}
                        </p>
                      )}

                      {item.product.price !== null && (
                        <p className="mt-2 text-xs text-[#77736D]">
                          Birim fiyat: {formatPrice(item.product.price)}
                        </p>
                      )}

                      {/* QUANTITY */}
                      <div className="mt-4 inline-flex items-center overflow-hidden rounded-md border border-[#E2DED7]">

                        <button
                          type="button"
                          aria-label={`${item.product.name} adedini azalt`}
                          disabled={item.quantity <= 1}
                          onClick={() =>
                            cart.updateQuantity(
                              item.variantId,
                              item.quantity - 1
                            )
                          }
                          className="flex h-10 w-10 items-center justify-center text-[#51483D] hover:bg-[#EDEBE7] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Minus size={15} />
                        </button>

                        <span
                          aria-live="polite"
                          className="flex h-10 min-w-[38px] items-center justify-center border-x border-[#E2DED7] px-2 text-sm text-[#242321]"
                        >
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          aria-label={`${item.product.name} adedini artır`}
                          disabled={!cart.canAdd(item.variantId)}
                          onClick={() =>
                            cart.updateQuantity(
                              item.variantId,
                              item.quantity + 1
                            )
                          }
                          className="flex h-10 w-10 items-center justify-center text-[#51483D] hover:bg-[#EDEBE7] disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Plus size={15} />
                        </button>

                      </div>

                      {!item.more && (
                        <p className="mt-2 text-[11px] text-[#957344]">
                          {item.valid ? "Stok sınırına ulaşıldı." : "Satışa kapalı veya stok yetersiz."}
                        </p>
                      )}

                    </div>

                    {/* PRODUCT TOTAL */}
                    <div className="flex w-full items-center justify-between gap-3 border-t border-[#E2DED7] pt-3 sm:w-auto sm:shrink-0 sm:flex-col sm:items-end sm:border-0 sm:pt-0">

                      <span className="text-base font-semibold text-[#242321] md:text-lg">
                        {item.valid ? formatPrice(item.lineTotal) : "—"}
                      </span>

                      <button
                        type="button"
                        aria-label={`${item.product.name} sepetten kaldır`}
                        onClick={() => {
                          cart.removeFromCart(item.variantId)
                          setConfirmClear(undefined)
                        }}
                        className="flex items-center gap-2 rounded-md px-2 py-2 text-xs text-[#77736D] transition-colors hover:bg-[#EDEBE7] hover:text-[#957344]"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                        Kaldır
                      </button>

                    </div>

                  </article>
                ))}

              </div>

              <Link
                href="/kategoriler"
                className="mt-6 inline-flex items-center gap-2 py-2 text-sm text-[#957344] transition-colors hover:text-[#242321]"
              >
                <ArrowLeft size={16} />
                Alışverişe Devam Et
              </Link>

            </section>

            {/* ORDER SUMMARY */}
            <aside className="rounded-xl border border-[#E2DED7] bg-[#FCFBF9] p-5 md:p-7 lg:sticky lg:top-[220px]">

              <h2 className="font-serif text-2xl text-[#242321]">
                Sipariş Özeti
              </h2>

              <div className="mt-7 space-y-4">

                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#77736D]">
                    Ürün adedi
                  </span>
                  <span className="text-[#242321]">
                    {cart.cartCount}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#77736D]">
                    Ara toplam
                  </span>
                  <span className="font-medium text-[#242321]">
                    {formatPrice(cart.subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#77736D]">
                    Kargo
                  </span>
                  <span className="text-right text-xs text-[#77736D]">
                    Henüz belirlenmedi
                  </span>
                </div>

              </div>

              <div className="my-6 border-t border-[#E2DED7]" />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-medium text-[#242321]">
                  Genel toplam
                </span>

                <span
                  aria-live="polite"
                  className="text-sm font-semibold text-[#242321]"
                >
                  Henüz kesinleşmedi
                </span>
              </div>

              <p className="mt-3 text-xs leading-5 text-[#77736D]">
                Genel toplam, kargo ve diğer koşullar kesinleştiğinde gösterilecek.
              </p>

              {cart.eligible && !cart.pending ? (
                <Link href={cart.owner ? "/siparis-hazirla" : "/giris-yap"}
                  className="mt-7 flex min-h-[52px] items-center justify-center rounded-md bg-[#242321] px-4 text-sm text-white">
                  {cart.owner ? "Siparişi Hazırla" : "Devam Etmek İçin Giriş Yap"}
                </Link>
              ) : null}
              <p className="mt-4 text-center text-xs text-[#77736D]">Ödeme ve sipariş oluşturma henüz açık değil.</p>

              <div className="mt-7 border-t border-[#E2DED7] pt-5 text-center">
                <p className="font-serif text-sm tracking-[0.18em] text-[#957344]">
                  ROSVENA
                </p>
                <p className="mt-2 text-[11px] text-[#77736D]">
                  Yaşam alanını kolaylaştır.
                </p>
              </div>

            </aside>

          </div>

        )}

      </main>

      <Footer />
    </div>
  )
}
