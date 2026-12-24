"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { useFavorites } from "@/components/favorites-provider"
import { useCart } from "@/components/cart-provider"
import { available } from "@/lib/products"
import {
  ChevronRight,
  Heart,
  ShoppingBag,
  Minus,
  Plus,
  ZoomIn,
  X,
  Package,
} from "lucide-react"

import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { ProductCard } from "@/components/product-card"

import {
  type Product,
  categoryNames,
  formatPrice,
} from "@/lib/products"

interface ProductDetailProps {
  product: Product
  relatedProducts: Product[]
  deliveryAndReturns?: string
  isDemo?: boolean
}

type DetailTab = "description" | "specifications" | "delivery"

export function ProductDetail({
  product: base,
  relatedProducts,
  deliveryAndReturns,
  isDemo = false,
}: ProductDetailProps) {
  const [selected, setSelected] = useState(() => Math.max(0, base.variants?.findIndex(v => v.sku === base.sku) ?? 0))
  const product = { ...base, ...base.variants?.[selected] }
  const inStock = available(product)
  const favorites = useFavorites()
  const cart = useCart()

  const variantId = product.variantId ?? product.id
  const purchaseEnabled =
    (product.saleEnabled && inStock) ||
    (process.env.NODE_ENV === "development" && isDemo)

  const cartQuantity = cart.getQuantity(variantId)

  const remainingStock = Math.max(
    0,
    (product.stock ?? 999) - cartQuantity
  )
  const isFavorite = favorites.isFavorite(product.id)

  const images = Array.from(
    new Set([product.image, ...(product.images ?? [])])
  ).filter(Boolean)

  const [activeImage, setActiveImage] = useState(0)
  const [quantity, setQuantity] = useState(1)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [chosenTab, setActiveTab] = useState<DetailTab>("description")
  const details = (product.details || product.description).trim()
  const summary = product.description.trim()

  const maxQuantity = Math.max(1, product.stock ?? 999)

  const hasDiscount =
    product.price !== null &&
    product.originalPrice !== undefined &&
    product.originalPrice > product.price

  const discount =
    hasDiscount &&
    product.price !== null &&
    product.originalPrice
      ? Math.round(
          (1 - product.price / product.originalPrice) * 100
        )
      : 0

  const specifications = [
    ["Ürün kodu", product.sku],
    ["Marka", product.brand],
    ["Kategori", product.categoryName ?? categoryNames[product.category]],
    ["Alt kategori", product.subcategory],
    ["Renk", product.color],
    ["Malzeme", product.material],
    [product.technical?.some(([key])=>key==="Ölçüler") ? "Varyant ölçüsü" : "Ölçüler", product.dimensions],
    ...(product.technical ?? []),
    ["Montaj", product.installation],
    ["Bakım ve temizlik", product.careInstructions],
  ].filter(([, value]) => Boolean(value))

  const tabs = ([
    { id: "description", label: "Ürün Açıklaması" },
    { id: "specifications", label: "Teknik Özellikler" },
    { id: "delivery", label: "Teslimat ve İade" },
  ] as const).filter(tab => tab.id === "description" ? details || product.features?.length
    : tab.id === "specifications" ? specifications.length : true)
  const activeTab = tabs.find(tab => tab.id === chosenTab)?.id ?? tabs[0].id

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F1] text-[#242321]">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-[1680px] px-4 sm:px-7 lg:px-10 xl:px-12 [overflow-wrap:anywhere]">

          {/* BREADCRUMB */}
          <nav
            aria-label="Sayfa yolu"
            className="flex flex-wrap items-center gap-2 pb-8 pt-10 text-xs text-[#77736D]"
          >
            <Link href="/" className="hover:text-[#A17C4D]">
              Ana Sayfa
            </Link>

            <ChevronRight size={12} />

            <Link
              href={`/kategoriler/${product.category}`}
              className="hover:text-[#A17C4D]"
            >
              {product.categoryName ?? categoryNames[product.category]}
            </Link>

            <ChevronRight size={12} />

            <span aria-current="page" className="text-[#242321]">
              {product.name}
            </span>
          </nav>

          {isDemo && (
            <div className="mb-6 rounded-md border border-[#E2DED7] bg-[#FCFBF9] px-4 py-3 text-xs text-[#77736D]">
              Tasarım önizlemesi — Bu ürün ve fiyat bilgileri temsilidir.
            </div>
          )}

          {/* MAIN PRODUCT */}
          <section className="grid items-start gap-6 pb-10 md:grid-cols-2 md:gap-8 lg:gap-14 lg:pb-16">

            {/* PRODUCT GALLERY */}
            <div>
              <div className="group relative aspect-square overflow-hidden rounded-xl border border-[#E2DED7] bg-[#EDEBE7]">
                <Image
                  src={images[activeImage]}
                  alt={product.imageAlts?.[activeImage] ?? product.name}
                  fill
                  priority
                  sizes="(max-width: 767px) 100vw, (min-width: 1680px) 770px, 50vw"
                  className="object-contain"
                />

                <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                  {product.isNew && (
                    <span className="rounded-md bg-[#242321] px-3 py-2 text-xs text-white">
                      Yeni
                    </span>
                  )}

                  {discount > 0 && (
                    <span className="rounded-md bg-[#B58B55] px-3 py-2 text-xs font-medium text-white">
                      %{discount} İndirim
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Ürün görselini büyüt"
                  onClick={() => setZoomOpen(true)}
                  className="absolute bottom-4 right-4 flex h-11 w-11 items-center justify-center rounded-full border border-[#E2DED7] bg-[#FCFBF9] shadow-sm transition-colors hover:border-[#B58B55]"
                >
                  <ZoomIn size={21} strokeWidth={1.5} />
                </button>
              </div>

              {images.length > 1 && (
                <div className="mt-3 flex snap-x gap-2 overflow-x-auto md:gap-3 pb-2">
                  {images.map((image, index) => (
                    <button
                      key={image}
                      type="button"
                      aria-label={`${index + 1}. ürün görseli`}
                      aria-pressed={activeImage === index}
                      onClick={() => setActiveImage(index)}
                      className={`relative h-16 w-16 shrink-0 snap-start overflow-hidden rounded-lg border-2 bg-[#EDEBE7] md:h-20 md:w-20 xl:h-24 xl:w-24 ${
                        activeImage === index
                          ? "border-[#B58B55]"
                          : "border-[#E2DED7]"
                      }`}
                    >
                      <Image
                        src={image}
                        alt={product.imageAlts?.[index] ?? `${product.name} - ${index + 1}`}
                        fill
                        sizes="96px"
                        className="object-contain"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* PRODUCT INFORMATION */}
            <div className="lg:py-5">
              <span className="text-xs font-medium tracking-[0.25em] text-[#957344]">
                ROSVENA COLLECTION
              </span>

              <h1 className="mt-4 font-serif text-3xl leading-tight lg:text-4xl xl:text-[2.625rem]">
                {product.name}
              </h1>

              <p className="mt-3 text-sm text-[#77736D]">
                {product.subcategory}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                {product.price !== null ? (
                  <>
                    <span className="text-3xl font-semibold">
                      {formatPrice(product.price)}
                    </span>

                    {hasDiscount &&
                      product.originalPrice !== undefined && (
                        <span className="text-lg text-[#77736D] line-through">
                          {formatPrice(product.originalPrice)}
                        </span>
                      )}
                  </>
                ) : (
                  <span className="text-sm text-[#77736D]">
                    Fiyat yakında açıklanacak
                  </span>
                )}
              </div>

              {summary && summary !== details && (
                <p className="mt-5 max-w-prose whitespace-pre-line border-y border-[#E2DED7] py-5 text-base leading-7 text-[#57524B]">
                  {summary}
                </p>
              )}

              {base.variants && base.variants.length > 1 ? (
                <fieldset className="mt-6">
                  <legend className="text-xs font-semibold">Renk ve Ölçü</legend>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {base.variants.map((variant, index) => (
                      <button key={variant.sku} type="button" aria-pressed={selected === index}
                        className="min-h-11 rounded-md border border-[#E2DED7] px-4 py-2 text-xs aria-pressed:border-[#B58B55] aria-pressed:bg-[#FCFBF9]"
                        onClick={() => { setSelected(index); setQuantity(1) }}>
                        {[variant.color, variant.dimensions].filter(Boolean).join(" / ") || variant.sku}
                        {!variant.inStock && " (Stokta yok)"}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : product.color && (
                <div className="mt-6">
                  <h2 className="text-xs font-semibold">
                    Renk
                  </h2>

                  <span className="mt-3 inline-block rounded-md border border-[#B58B55] bg-[#FCFBF9] px-5 py-3 text-xs">
                    {product.color}
                  </span>
                </div>
              )}

              <div className="mt-7 flex items-center gap-2 text-xs text-[#77736D]">
                <Package size={17} strokeWidth={1.5} />

                {isDemo
                  ? "Temsili stok bilgisi"
                  : inStock ? "Stokta" : "Stokta yok"}
              </div>

              {/* QUANTITY */}
              <div className="mt-7">
                <h2 className="mb-3 text-xs font-semibold">
                  Adet
                </h2>

                <div className="flex w-fit items-center overflow-hidden rounded-md border border-[#E2DED7] bg-[#FCFBF9]">
                  <button
                    type="button"
                    aria-label="Adedi azalt"
                    disabled={quantity <= 1}
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))
                    }
                    className="flex h-12 w-12 items-center justify-center hover:bg-[#EDEBE7] disabled:opacity-30"
                  >
                    <Minus size={17} />
                  </button>

                  <span aria-live="polite" className="w-12 text-center text-sm">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    aria-label="Adedi artır"
                    disabled={quantity >= maxQuantity}
                    onClick={() =>
                      setQuantity((value) =>
                        Math.min(maxQuantity, value + 1)
                      )
                    }
                    className="flex h-12 w-12 items-center justify-center hover:bg-[#EDEBE7] disabled:opacity-30"
                  >
                    <Plus size={17} />
                  </button>
                </div>
              </div>

              {/* PURCHASE ACTIONS */}
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  disabled={
                    !purchaseEnabled ||
                    !cart.canAdd(variantId, quantity)
                  }
                  onClick={() => {
                    if (
                      purchaseEnabled &&
                      cart.canAdd(variantId, quantity)
                    ) {
                      cart.addToCart(variantId, quantity)
                      setQuantity(1)
                    }
                  }}
                  className="flex min-h-[54px] flex-1 items-center justify-center gap-3 rounded-md bg-[#242321] px-5 text-sm font-medium text-white transition-colors hover:bg-[#987044] disabled:cursor-not-allowed disabled:bg-[#E5E1DA] disabled:text-[#77736D]"
                >
                  <ShoppingBag size={19} strokeWidth={1.5} />
                  {!inStock ? "Stokta Yok" : !purchaseEnabled
                    ? product.saleEnabled === false ? "Satışa Kapalı" : "Çok Yakında"
                    : !cart.isReady
                      ? "Yükleniyor..."
                      : remainingStock === 0
                        ? "Stok Sınırına Ulaşıldı"
                        : cart.canAdd(variantId, quantity)
                          ? "Sepete Ekle"
                          : "Adedi Kontrol Edin"}
                </button>

                <button
                  type="button"
                  disabled={!favorites.isReady}
                  aria-pressed={isFavorite}
                  aria-label={
                    isFavorite
                      ? "Favorilerden çıkar"
                      : "Favorilere ekle"
                  }
                  onClick={() => favorites.toggleFavorite(product.id)}
                  className="flex w-[54px] items-center justify-center rounded-md border border-[#E2DED7] bg-[#FCFBF9] transition-colors hover:border-[#B58B55] disabled:opacity-60"
                >
                  <Heart
                    size={23}
                    strokeWidth={1.5}
                    className={
                      isFavorite
                        ? "fill-[#B58B55] text-[#B58B55]"
                        : "text-[#51483D]"
                    }
                  />
                </button>
              </div>

              <p
                aria-live="polite"
                className="mt-4 text-xs leading-5 text-[#77736D]"
              >
                {!inStock ? "Bu seçenek şu anda stokta yok." : !purchaseEnabled
                  ? "Bu ürün şu anda satışa açık değil."
                  : cartQuantity > 0
                    ? `Sepetinizde ${cartQuantity} adet bulunuyor.`
                    : isDemo
                      ? "Temsili ürün — Sepet testi."
                      : "Ürün adedini seçerek sepete ekleyebilirsiniz."}
              </p>

              {purchaseEnabled &&
                quantity > remainingStock &&
                remainingStock > 0 && (
                  <p className="mt-2 text-xs text-[#957344]">
                    En fazla {remainingStock} adet daha ekleyebilirsiniz.
                  </p>
                )}

              {product.sku && (
                <p className="mt-5 text-xs text-[#77736D]">
                  Ürün kodu: {product.sku}
                </p>
              )}
            </div>
          </section>

          {/* PRODUCT DETAILS */}
          <section className="overflow-hidden rounded-xl border border-[#DED7CA] bg-[#FCFBF9]">
            <div className="flex bg-[#F3EFE8] md:gap-6 md:px-7">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-w-0 flex-1 border-b-2 px-1 py-4 text-sm font-medium md:flex-none md:px-3 md:text-base ${
                    activeTab === tab.id
                      ? "border-[#AC8045] text-[#765321]"
                      : "border-transparent text-[#57524B] hover:text-[#242321]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="border-t border-[#E2DED7] p-5 md:p-8">
              {activeTab === "description" && (
                <div className="max-w-prose whitespace-pre-line text-base leading-8 text-[#514D47]">
                  {details && <p>{details}</p>}

                  {product.features &&
                    product.features.length > 0 && (
                      <ul className="mt-5 list-disc space-y-2 pl-5">
                        {product.features.map((feature) => (
                          <li key={feature}>{feature}</li>
                        ))}
                      </ul>
                    )}
                </div>
              )}

              {activeTab === "specifications" && (
                <dl className="max-w-4xl overflow-hidden rounded-lg border border-[#E2DED7]">
                  {specifications.map(([label, value]) => (
                    <div
                      key={label}
                      className="grid gap-1 sm:grid-cols-[1fr_2fr] sm:gap-4 border-b border-[#E2DED7] px-4 py-3 leading-7 odd:bg-[#F6F3EE] last:border-b-0"
                    >
                      <dt className="font-medium">{label}</dt>
                      <dd className="whitespace-pre-line text-[#514D47]">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {activeTab === "delivery" && (
                <p className="max-w-prose whitespace-pre-line text-base leading-8 text-[#514D47]">
                  {deliveryAndReturns?.trim() || "Teslimat ve iade bilgileri henüz yayımlanmadı."}
                </p>
              )}
            </div>
          </section>

          {/* RELATED PRODUCTS */}
          {relatedProducts.length > 0 && (
            <section className="py-12 md:py-16">
              <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-2xl md:text-3xl">
                  Benzer Ürünler
                </h2>

                <Link
                  href={`/kategoriler/${product.category}`}
                  className="text-xs font-medium text-[#957344] hover:underline"
                >
                  Koleksiyonu Keşfet
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4 lg:gap-6">
                {relatedProducts.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    detailEnabled
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />

      {/* IMAGE PREVIEW */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Büyük ürün görseli"
          onKeyDown={(event) => {
            if (event.key === "Escape") setZoomOpen(false)
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-5"
        >
          <button
            type="button"
            autoFocus
            aria-label="Büyük görseli kapat"
            onClick={() => setZoomOpen(false)}
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#242321]"
          >
            <X size={23} />
          </button>

          <div className="relative h-[80vh] w-full max-w-5xl">
            <Image
              src={images[activeImage]}
              alt={product.imageAlts?.[activeImage] ?? product.name}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
