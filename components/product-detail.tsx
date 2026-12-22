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
  isDemo?: boolean
}

type DetailTab = "description" | "specifications" | "delivery"

export function ProductDetail({
  product: base,
  relatedProducts,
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
  const [activeTab, setActiveTab] =
    useState<DetailTab>("description")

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
    ["Ölçüler", product.dimensions],
    ["Montaj", product.installation],
    ["Bakım ve temizlik", product.careInstructions],
  ].filter(([, value]) => Boolean(value))

  const tabs: { id: DetailTab; label: string }[] = [
    { id: "description", label: "Ürün Açıklaması" },
    { id: "specifications", label: "Teknik Özellikler" },
    { id: "delivery", label: "Teslimat ve İade" },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F4F1] text-[#242321]">
      <Header />

      <main className="flex-1">
        <div className="mx-auto max-w-[1600px] px-5 md:px-10 lg:px-14">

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
          <section className="grid items-start gap-8 pb-12 lg:grid-cols-2 lg:gap-16">

            {/* PRODUCT GALLERY */}
            <div>
              <div className="group relative aspect-square overflow-hidden rounded-xl border border-[#E2DED7] bg-[#EDEBE7]">
                <Image
                  src={images[activeImage]}
                  alt={product.imageAlts?.[activeImage] ?? product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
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
                <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                  {images.map((image, index) => (
                    <button
                      key={image}
                      type="button"
                      aria-label={`${index + 1}. ürün görseli`}
                      aria-pressed={activeImage === index}
                      onClick={() => setActiveImage(index)}
                      className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-[#EDEBE7] md:h-24 md:w-24 ${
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

              <h1 className="mt-4 font-serif text-3xl leading-tight md:text-4xl">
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

              <div className="mt-6 border-y border-[#E2DED7] py-6">
                <p className="text-sm leading-7 text-[#77736D]">
                  {product.description}
                </p>
              </div>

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
          <section className="border-y border-[#E2DED7] py-2">
            <div className="flex gap-6 overflow-x-auto md:gap-10">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 border-b-2 px-1 py-5 text-xs font-medium transition-colors md:text-sm ${
                    activeTab === tab.id
                      ? "border-[#B58B55] text-[#957344]"
                      : "border-transparent text-[#77736D] hover:text-[#242321]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="min-h-[180px] border-t border-[#E2DED7] py-8">
              {activeTab === "description" && (
                <div className="max-w-3xl text-sm leading-7 text-[#77736D]">
                  <p className="whitespace-pre-line">{product.details || product.description}</p>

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
                <dl className="max-w-3xl overflow-hidden rounded-lg border border-[#E2DED7]">
                  {specifications.map(([label, value]) => (
                    <div
                      key={label}
                      className="grid grid-cols-[1fr_1.5fr] gap-4 border-b border-[#E2DED7] bg-[#FCFBF9] px-4 py-4 text-sm last:border-b-0"
                    >
                      <dt className="font-medium">{label}</dt>
                      <dd className="text-[#77736D]">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {activeTab === "delivery" && (
                <p className="max-w-3xl text-sm leading-7 text-[#77736D]">
                  Teslimat, kargo ve iade koşullarımız satış
                  başlangıcından önce açıklanacaktır.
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
