"use client"

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"

import { products } from "@/lib/products"
import { demoProducts } from "@/lib/demo-products"

interface FavoritesContextType {
  favoriteIds: string[]
  favoriteCount: number
  isFavorite: (id: string) => boolean
  toggleFavorite: (id: string) => void
  removeFavorite: (id: string) => void
  clearFavorites: () => void
  isReady: boolean
}

const FavoritesContext =
  createContext<FavoritesContextType | null>(null)

const STORAGE_KEY =
  process.env.NODE_ENV === "development"
    ? "rosvena-favorites-dev-v1"
    : "rosvena-favorites-v1"

const catalog =
  process.env.NODE_ENV === "development"
    ? [...products, ...demoProducts]
    : products

const validIds = new Set(catalog.map((product) => product.id))

function parseFavorites(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]")

    if (!Array.isArray(parsed)) return []

    return Array.from(
      new Set(
        parsed.filter(
          (id): id is string =>
            typeof id === "string" && validIds.has(id)
        )
      )
    )
  } catch {
    return []
  }
}

export function FavoritesProvider({
  children,
}: {
  children: ReactNode
}) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    try {
      setFavoriteIds(
        parseFavorites(localStorage.getItem(STORAGE_KEY))
      )
    } catch {
      setFavoriteIds([])
    }

    setIsReady(true)

    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY || event.key === null) {
        setFavoriteIds(parseFavorites(event.newValue))
      }
    }

    window.addEventListener("storage", handleStorage)

    return () => {
      window.removeEventListener("storage", handleStorage)
    }
  }, [])

  useEffect(() => {
    if (!isReady) return

    try {
      const value = JSON.stringify(favoriteIds)

      if (localStorage.getItem(STORAGE_KEY) !== value) {
        localStorage.setItem(STORAGE_KEY, value)
      }
    } catch {
      // Favoriler mevcut oturumda çalışmaya devam eder.
    }
  }, [favoriteIds, isReady])

  function isFavorite(id: string) {
    return favoriteIds.includes(id)
  }

  function toggleFavorite(id: string) {
    if (!isReady || !validIds.has(id)) return

    setFavoriteIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    )
  }

  function removeFavorite(id: string) {
    if (!isReady) return

    setFavoriteIds((previous) =>
      previous.filter((item) => item !== id)
    )
  }

  function clearFavorites() {
    if (isReady) setFavoriteIds([])
  }

  return (
    <FavoritesContext.Provider
      value={{
        favoriteIds,
        favoriteCount: favoriteIds.length,
        isFavorite,
        toggleFavorite,
        removeFavorite,
        clearFavorites,
        isReady,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  )
}

export function useFavorites() {
  const context = useContext(FavoritesContext)

  if (!context) {
    throw new Error(
      "useFavorites must be used within FavoritesProvider"
    )
  }

  return context
}
