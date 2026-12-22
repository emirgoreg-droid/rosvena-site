"use client"

import Image from "next/image"
import Link from "next/link"
import {
  Minus,
  Plus,
  Trash2,
  ArrowRight,
} from "lucide-react"

import { useCart } from "@/components/cart-provider"
import { formatPrice } from "@/lib/products"

interface MiniCartItemsProps {
  onClose: () => void
}

export function MiniCartItems({
  onClose,
}: MiniCartItemsProps) {
  const cart = useCart()

  return (
    <div>
      {process.env.NODE_ENV === "development" &&
        cart.items.some((item) =>
          item.variantId.startsWith("demo-")
        ) && (
          <p className="border-b border-[#EAE2D7] px-5 py-2 text-xs text-[#98764D]">
            Temsili ürünler — Sepet testi
          </p>
        )}

      <div className="max-h-[min(320px,35dvh)] divide-y divide-[#EAE2D7] overflow-y-auto overscroll-contain px-5">

        {cart.items.map((item) => (
          <article
            key={item.variantId}
            className="flex items-start gap-3 py-4"
          >
            <Link
              href={item.product.slug ? `/urun/${item.product.slug}?sku=${encodeURIComponent(item.product.sku ?? "")}` : "/urunler"}
              onClick={onClose}
              className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-lg border border-[#E8DDCE] bg-[#EDEBE7]"
            >
              <Image
                src={item.product.image}
                alt={item.product.name}
                fill
                sizes="76px"
                className="object-cover"
              />
            </Link>

            <div className="min-w-0 flex-1">
              <Link
                href={item.product.slug ? `/urun/${item.product.slug}?sku=${encodeURIComponent(item.product.sku ?? "")}` : "/urunler"}
                onClick={onClose}
                className="line-clamp-2 text-xs font-medium leading-5 text-[#302820] hover:text-[#A98453]"
              >
                {item.product.name}
              </Link>

              {item.product.color && (
                <p className="mt-1 text-[11px] text-[#887E72]">
                  {item.product.color}
                </p>
              )}

              <div className="mt-3 inline-flex items-center overflow-hidden rounded-md border border-[#E8DDCE]">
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
                  className="flex h-8 w-8 items-center justify-center hover:bg-[#EEE6DA] disabled:opacity-30"
                >
                  <Minus size={13} />
                </button>

                <span
                  aria-live="polite"
                  className="flex h-8 min-w-[30px] items-center justify-center border-x border-[#E8DDCE] px-1 text-xs"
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
                  className="flex h-8 w-8 items-center justify-center hover:bg-[#EEE6DA] disabled:opacity-30"
                >
                  <Plus size={13} />
                </button>
              </div>

              {!item.more && (
                <p className="mt-1.5 text-[10px] text-[#98764D]">
                  {item.valid ? "Stok sınırına ulaşıldı." : "Satışa kapalı veya stok yetersiz."}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-3">
              <span className="text-xs font-semibold text-[#302820]">
                {item.valid ? formatPrice(item.lineTotal) : "—"}
              </span>

              <button
                type="button"
                aria-label={`${item.product.name} sepetten kaldır`}
                onClick={() =>
                  cart.removeFromCart(item.variantId)
                }
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#887E72] transition-colors hover:bg-[#EEE6DA] hover:text-[#302820]"
              >
                <Trash2 size={15} strokeWidth={1.5} />
              </button>
            </div>
          </article>
        ))}

      </div>

      <div className="border-t border-[#EAE2D7] px-5 py-5">

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[#887E72]">
            Ara toplam
          </span>

          <span
            aria-live="polite"
            className="text-lg font-semibold text-[#302820]"
          >
            {formatPrice(cart.subtotal)}
          </span>
        </div>

        <p className="mt-2 text-[11px] leading-5 text-[#95897B]">
          Kargo ve genel toplam henüz belirlenmedi.
        </p>

        <Link
          href="/sepet"
          onClick={onClose}
          className="group mt-5 flex w-full items-center justify-center gap-3 rounded-full bg-[#DDBB88] px-5 py-3.5 text-[13px] font-semibold text-[#30251A] transition-all hover:bg-[#CDA66D]"
        >
          Sepetime Git
          <ArrowRight
            size={16}
            className="transition-transform group-hover:translate-x-1"
          />
        </Link>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full py-2 text-center text-xs text-[#88765E] hover:text-[#302820]"
        >
          Alışverişe Devam Et
        </button>
      </div>
    </div>
  )
}
