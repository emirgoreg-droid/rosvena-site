"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"

import {
  products,
  SALES_ENABLED,
  type Product,
} from "@/lib/products"

import { demoProducts } from "@/lib/demo-products"

interface CartEntry {
  productId: string
  quantity: number
}

interface CartItem extends CartEntry {
  product: Product
  lineTotal: number
}

interface CartContextType {
  items: CartItem[]
  cartCount: number
  subtotal: number
  isReady: boolean
  canAdd: (id: string, quantity?: number) => boolean
  getQuantity: (id: string) => number
  addToCart: (id: string, quantity?: number) => void
  updateQuantity: (id: string, quantity: number) => void
  removeFromCart: (id: string) => void
  clearCart: () => void
}

const CartContext =
  createContext<CartContextType | null>(null)

const IS_DEVELOPMENT =
  process.env.NODE_ENV === "development"

const STORAGE_KEY = IS_DEVELOPMENT
  ? "rosvena-cart-dev-v1"
  : "rosvena-cart-v1"

const catalog = new Map(
  (IS_DEVELOPMENT
    ? [...products, ...demoProducts]
    : products
  ).map((product) => [product.id, product])
)

const demoIds = new Set(
  demoProducts.map((product) => product.id)
)

function getStockLimit(id: string): number {
  const product = catalog.get(id)

  if (!product) return 0

  const demoAllowed =
    IS_DEVELOPMENT && demoIds.has(id)

  if (!SALES_ENABLED && !demoAllowed) return 0

  if (
    product.price === null ||
    !Number.isFinite(product.price) ||
    product.price < 0 ||
    product.stock === null ||
    !Number.isSafeInteger(product.stock) ||
    product.stock <= 0
  ) {
    return 0
  }

  return product.stock
}

function normalizeEntries(value: unknown): CartEntry[] {
  if (!Array.isArray(value)) return []

  const result = new Map<string, number>()

  for (const entry of value) {
    if (
      !entry ||
      typeof entry.productId !== "string" ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity <= 0
    ) {
      continue
    }

    const limit = getStockLimit(entry.productId)

    if (limit <= 0) continue

    const previous = result.get(entry.productId) ?? 0

    result.set(
      entry.productId,
      Math.min(limit, previous + entry.quantity)
    )
  }

  return Array.from(
    result,
    ([productId, quantity]) => ({
      productId,
      quantity,
    })
  )
}

function parseCart(value: string | null): CartEntry[] {
  try {
    return normalizeEntries(
      JSON.parse(value ?? "[]")
    )
  } catch {
    return []
  }
}

export function CartProvider({
  children,
}: {
  children: ReactNode
}) {
  const [entries, setEntries] =
    useState<CartEntry[]>([])

  const [isReady, setIsReady] =
    useState(false)

  useEffect(() => {
    try {
      setEntries(
        parseCart(localStorage.getItem(STORAGE_KEY))
      )
    } catch {
      setEntries([])
    }

    setIsReady(true)

    function handleStorage(event: StorageEvent) {
      if (
        event.key === STORAGE_KEY ||
        event.key === null
      ) {
        setEntries(parseCart(event.newValue))
      }
    }

    window.addEventListener(
      "storage",
      handleStorage
    )

    return () => {
      window.removeEventListener(
        "storage",
        handleStorage
      )
    }
  }, [])

  useEffect(() => {
    if (!isReady) return

    try {
      const value = JSON.stringify(entries)

      if (localStorage.getItem(STORAGE_KEY) !== value) {
        localStorage.setItem(STORAGE_KEY, value)
      }
    } catch {
      // Sepet mevcut oturumda çalışmaya devam eder.
    }
  }, [entries, isReady])

  const items: CartItem[] = entries.flatMap((entry) => {
    const product = catalog.get(entry.productId)

    if (!product || product.price === null) {
      return []
    }

    const lineTotal =
      Math.round(product.price * 100) *
      entry.quantity / 100

    return [{
      ...entry,
      product,
      lineTotal,
    }]
  })

  const cartCount = items.reduce(
    (total, item) => total + item.quantity,
    0
  )

  const subtotal = items.reduce(
    (total, item) =>
      total + Math.round(item.lineTotal * 100),
    0
  ) / 100

  function getQuantity(id: string) {
    return entries.find(
      (entry) => entry.productId === id
    )?.quantity ?? 0
  }

  function canAdd(id: string, quantity = 1) {
    return (
      isReady &&
      Number.isSafeInteger(quantity) &&
      quantity > 0 &&
      getQuantity(id) + quantity <= getStockLimit(id)
    )
  }

  function addToCart(id: string, quantity = 1) {
    if (
      !isReady ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0
    ) return

    const limit = getStockLimit(id)

    if (limit <= 0) return

    setEntries((previous) => {
      const existing = previous.find(
        (entry) => entry.productId === id
      )

      const current = existing?.quantity ?? 0

      if (current + quantity > limit) {
        return previous
      }

      if (existing) {
        return previous.map((entry) =>
          entry.productId === id
            ? {
                ...entry,
                quantity: current + quantity,
              }
            : entry
        )
      }

      return [
        ...previous,
        { productId: id, quantity },
      ]
    })
  }

  function updateQuantity(id: string, quantity: number) {
    if (
      !isReady ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0
    ) return

    if (quantity === 0) {
      removeFromCart(id)
      return
    }

    const limit = getStockLimit(id)

    if (limit <= 0) {
      removeFromCart(id)
      return
    }

    setEntries((previous) =>
      previous.map((entry) =>
        entry.productId === id
          ? {
              ...entry,
              quantity: Math.min(quantity, limit),
            }
          : entry
      )
    )
  }

  function removeFromCart(id: string) {
    if (!isReady) return

    setEntries((previous) =>
      previous.filter(
        (entry) => entry.productId !== id
      )
    )
  }

  function clearCart() {
    if (isReady) setEntries([])
  }

  return (
    <CartContext.Provider
      value={{
        items,
        cartCount,
        subtotal,
        isReady,
        canAdd,
        getQuantity,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)

  if (!context) {
    throw new Error(
      "useCart must be used within CartProvider"
    )
  }

  return context
}
