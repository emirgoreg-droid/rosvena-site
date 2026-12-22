"use client"

import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { favoriteItems, favoriteOwner, syncFavorites } from "@/app/favoriler/actions"
import type { Product } from "@/lib/products"
import { createFavoriteStore, loading, storageKey } from "@/lib/favorite-store"

interface FavoritesContextType {
  favoriteIds: string[]
  favoriteCount: number
  isFavorite: (id: string) => boolean
  toggleFavorite: (id: string) => void
  removeFavorite: (id: string) => void
  clearFavorites: () => void
  isReady: boolean
  error: boolean
  retry: () => void
  owner?: string | null
}

const FavoritesContext = createContext<FavoritesContextType | null>(null)
const signal = storageKey + ":refresh"

function notify() {
  try {
    localStorage.setItem(signal, crypto.randomUUID())
  } catch {
    // Diğer sekmeler yeniden odaklandığında da oturum kontrol edilir.
  }
}

export async function resolveFavorites(ids: string[]) {
  const found = new Map<string, Product>()
  for (let i = 0; i < ids.length; i += 40) {
    const items = await favoriteItems(ids.slice(i, i + 40))
    if (!items) throw new Error("Favori ürünleri yüklenemedi")
    for (const item of items) found.set(item.id, item)
  }
  return found
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const path = usePathname()
  const [state, setState] = useState(loading)
  const store = useMemo(() => createFavoriteStore({
    owner: favoriteOwner,
    visible: async ids => [...(await resolveFavorites(ids)).keys()],
    sync: syncFavorites,
    storage: () => localStorage,
    lock: task => navigator.locks ? navigator.locks.request(storageKey, task) : task(),
    publish: setState,
    notify,
  }), [])

  useLayoutEffect(() => {
    const refresh = () => { void store.load() }
    const storage = (event: StorageEvent) => {
      if (event.key === signal || event.key === null) refresh()
    }
    const show = (event: PageTransitionEvent) => {
      if (event.persisted) refresh()
    }
    window.addEventListener("storage", storage)
    window.addEventListener("focus", refresh)
    window.addEventListener("pagehide", store.reset)
    window.addEventListener("pageshow", show)
    return () => {
      window.removeEventListener("storage", storage)
      window.removeEventListener("focus", refresh)
      window.removeEventListener("pagehide", store.reset)
      window.removeEventListener("pageshow", show)
      store.reset()
    }
  }, [store])

  useLayoutEffect(() => {
    if (path === "/hesabim" || path === "/giris-yap") notify()
    void store.load()
  }, [path, store])

  const { ids, ready, error, owner } = state
  return (
    <FavoritesContext.Provider value={{
      favoriteIds: ids,
      favoriteCount: ids.length,
      isFavorite: id => ids.includes(id),
      toggleFavorite: store.toggle,
      removeFavorite: id => store.change({ kind: "remove", ids: [id] }),
      clearFavorites: store.clear,
      isReady: ready,
      error,
      retry: store.load,
      owner,
    }}>
      {children}
      {error && path !== "/favoriler" && (
        <div role="alert" className="fixed bottom-5 left-4 z-50 max-w-[85vw] rounded-lg border border-[#E2DED7] bg-[#FCFBF9] p-4 text-sm text-[#51483D] shadow-sm">
          Favoriler eşitlenemedi. <button onClick={store.load} className="underline">Yeniden dene</button>
        </div>
      )}
    </FavoritesContext.Provider>
  )
}

export function AccountFavorites({ userId }: { userId: string }) {
  const { favoriteCount, isReady, owner, error, retry } = useFavorites()
  if (error || (isReady && owner !== userId)) {
    return <button type="button" className="underline" onClick={retry}>Favoriler alınamadı. Yeniden dene</button>
  }
  if (!isReady) return <span role="status">Favorileriniz yükleniyor…</span>
  return favoriteCount ? `Hesabınızda ${favoriteCount} favori ürün var.` : "Henüz favori ürününüz yok. Ürünlerdeki kalp simgesine dokunarak listenizi oluşturabilirsiniz."
}

export function useFavorites() {
  const context = useContext(FavoritesContext)
  if (!context) throw new Error("Favori sağlayıcısı bulunamadı.")
  return context
}
