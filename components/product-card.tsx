"use client"

import Image from "next/image"
import Link from "next/link"
import { useFavorites } from "@/components/favorites-provider"
import { useCart } from "@/components/cart-provider"
import {
  Heart,
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
} from "lucide-react"

import {
  type Product,
  available,
  formatPrice,
} from "@/lib/products"

interface ProductCardProps {
  product: Product
  isFavorite?: boolean
  onToggleFavorite?: (id: string) => void
  onAddToCart?: (product: Product) => void
  detailEnabled?: boolean
}

export function ProductCard({
  product,
  isFavorite: favoriteOverride,
  onToggleFavorite: toggleOverride,
  detailEnabled = false,
}: ProductCardProps) {
  const favorites = useFavorites()

  const isFavorite =
    favoriteOverride ?? favorites.isFavorite(product.id)

  const onToggleFavorite =
    toggleOverride ??
    (favorites.isReady ? favorites.toggleFavorite : undefined)

  const cart = useCart()

  const isDemo =
    process.env.NODE_ENV === "development" &&
    product.id.startsWith("demo-")

  const variantId = product.variantId ?? product.id
  const purchaseEnabled = (!!product.saleEnabled && available(product)) || isDemo

  const cartQuantity = cart.getQuantity(variantId)

  const canPurchase =
    purchaseEnabled &&
    cart.canAdd(variantId)

  const stockLimitReached = !cart.canAdd(variantId)

  const hasDiscount =
    product.price !== null &&
    product.originalPrice !== undefined &&
    product.originalPrice > product.price

  const selectedSku = product.variants && product.sku !== product.variants[0]?.sku ? product.sku : undefined
  const href = `/urun/${product.slug}` + (selectedSku ? "?sku=" + encodeURIComponent(selectedSku) : "")

  const productImage = (
    <div className="relative aspect-square overflow-hidden bg-[#EDEBE7]">
      <Image
        src={product.image}
        alt={product.imageAlts?.[0] ?? product.name}
        fill
        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
        className="object-cover transition-transform duration-500 group-hover:scale-105"
      />
    </div>
  )

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E2DED7] bg-[#FCFBF9] transition-all duration-300 hover:border-[#C6A47A] hover:shadow-[0_8px_25px_rgba(36,35,33,0.06)]">

      {/* PRODUCT IMAGE */}
      <div className="relative">
        {detailEnabled ? (
          <Link href={href}>{productImage}</Link>
        ) : (
          productImage
        )}

        {product.isNew && (
          <span className="absolute left-3 top-3 rounded-md bg-[#242321] px-3 py-1.5 text-[10px] font-medium text-white">
            Yeni
          </span>
        )}

        <button
          type="button"
          disabled={!onToggleFavorite}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `${product.name} favorilerden çıkar`
              : `${product.name} favorilere ekle`
          }
          onClick={() => onToggleFavorite?.(product.id)}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border border-[#E2DED7] bg-[#FCFBF9] shadow-sm transition-all hover:border-[#B58B55] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Heart
            size={17}
            strokeWidth={1.5}
            className={
              isFavorite
                ? "fill-[#B58B55] text-[#B58B55]"
                : "text-[#51483D]"
            }
          />
        </button>
      </div>

      {/* PRODUCT INFORMATION */}
      <div className="flex flex-1 flex-col p-3 md:p-5">

        <span className="text-[10px] font-medium tracking-[0.16em] text-[#957344]">
          ROSVENA
        </span>

        <h3 className="mt-2 line-clamp-2 min-h-[40px] text-sm font-medium leading-5 text-[#242321] md:text-base">
          {detailEnabled ? (
            <Link href={href} className="hover:text-[#957344]">
              {product.name}
            </Link>
          ) : (
            product.name
          )}
        </h3>

        {product.color && (
          <p className="mt-1 text-xs text-[#77736D]">
            {product.color}
          </p>
        )}

        {/* PRICE */}
        <div className="mt-auto pt-4">
          {product.price !== null ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold text-[#242321]">
                {formatPrice(product.price)}
              </span>

              {hasDiscount && product.originalPrice !== undefined && (
                <span className="text-xs text-[#77736D] line-through">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-[#77736D]">
              Fiyat yakında açıklanacak
            </span>
          )}
        </div>

        {/* ADD TO CART / QUANTITY SELECTOR */}
        <div className="mt-4">

          {purchaseEnabled && cart.isReady && cartQuantity > 0 ? (

            <div className="flex h-[42px] w-full items-center overflow-hidden rounded-md border border-[#242321] bg-[#FCFBF9]">

              <button
                type="button"
                aria-label={
                  cartQuantity === 1
                    ? `${product.name} sepetten kaldır`
                    : `${product.name} adedini azalt`
                }
                onClick={() => {
                  if (cartQuantity === 1) {
                    cart.removeFromCart(variantId)
                  } else {
                    cart.updateQuantity(
                      variantId,
                      cartQuantity - 1
                    )
                  }
                }}
                className="flex h-full w-10 shrink-0 items-center justify-center bg-[#242321] text-white transition-colors hover:bg-[#987044] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B58B55] md:w-12"
              >
                {cartQuantity === 1 ? (
                  <Trash2 size={15} strokeWidth={1.5} />
                ) : (
                  <Minus size={16} strokeWidth={1.5} />
                )}
              </button>

              <span
                aria-live="polite"
                className="flex min-w-0 flex-1 items-center justify-center gap-1 text-xs font-medium tabular-nums text-[#242321] md:text-sm"
              >
                {cartQuantity}
                <span className="text-[10px] font-normal text-[#77736D] md:text-xs">
                  Adet
                </span>
              </span>

              <button
                type="button"
                aria-label={`${product.name} adedini artır`}
                disabled={!cart.canAdd(variantId)}
                onClick={() => {
                  if (cart.canAdd(variantId)) {
                    cart.addToCart(variantId)
                  }
                }}
                className="flex h-full w-10 shrink-0 items-center justify-center bg-[#242321] text-white transition-colors hover:bg-[#987044] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B58B55] disabled:cursor-not-allowed disabled:bg-[#E5E1DA] disabled:text-[#77736D] md:w-12"
              >
                <Plus size={16} strokeWidth={1.5} />
              </button>

            </div>

          ) : (

            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => {
                if (canPurchase) {
                  cart.addToCart(variantId)
                }
              }}
              className="flex h-[42px] w-full items-center justify-center gap-2 rounded-md bg-[#242321] px-2 text-xs font-medium text-white transition-colors hover:bg-[#987044] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B58B55] disabled:cursor-not-allowed disabled:bg-[#E5E1DA] disabled:text-[#77736D]"
            >
              <ShoppingBag size={15} strokeWidth={1.5} />

              {!available(product) ? "Stokta Yok"
                : !purchaseEnabled ? product.saleEnabled === false ? "Satışa Kapalı" : "Çok Yakında"
                : !cart.isReady ? "Yükleniyor..."
                : canPurchase ? "Sepete Ekle" : "Satışa Kapalı"}
            </button>

          )}

          {/* FIXED HEIGHT STATUS AREA */}
          <div
            aria-live="polite"
            className="mt-2 flex h-8 items-center justify-center text-center text-[10px] leading-4 text-[#957344] md:text-[11px]"
          >
            {purchaseEnabled && cartQuantity > 0 && (
              <span>
                {stockLimitReached
                  ? "Stok sınırına ulaşıldı."
                  : `Sepetinizde ${cartQuantity} adet bulunuyor.`}
              </span>
            )}
          </div>

        </div>

        {/* PRODUCT DETAILS */}
        {detailEnabled && (
          <Link
            href={href}
            className="mt-3 py-1 text-center text-xs font-medium text-[#51483D] transition-colors hover:text-[#987044]"
          >
            Ürünü İncele
          </Link>
        )}

      </div>
    </article>
  )
}
