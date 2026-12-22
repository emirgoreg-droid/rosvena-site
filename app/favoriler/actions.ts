"use server"

import { createClient } from "@/lib/supabase/server"
import { trustedOrigin } from "@/lib/security/auth-guard"
import { published } from "@/lib/catalog-server"
import { catalog, favoriteKey, preview } from "@/lib/favorite-catalog"
import type { Change } from "@/lib/favorite-store"

// Oturum servisi hatası, misafir oturumu anlamına gelmez.
export async function favoriteOwner(): Promise<string | null | false> {
  try {
    const db = await createClient({ writeCookies: true })
    const { data, error } = await db.auth.getUser()
    if (!data.user && error?.name === "AuthSessionMissingError") return null
    return error || !data.user ? false : data.user.id
  } catch {
    return false
  }
}

export async function syncFavorites(owner: string, change?: Change): Promise<string[] | null> {
  try {
    if (change !== undefined && (!(await trustedOrigin()) || !change ||
      !["add", "remove"].includes(change.kind) || !Array.isArray(change.ids) ||
      !change.ids.length ||
      !change.ids.every(favoriteKey))) return null

    const db = await createClient({ writeCookies: true })
    const { data: { user }, error } = await db.auth.getUser()
    if (error || !user || owner !== user.id) return null

    const table = () => db.from("customer_favorites")
    if (change) {
      const ids = [...new Set(change.ids)]
      for (let i = 0; i < ids.length; i += 40) {
        const batch = ids.slice(i, i + 40)
        const result = change.kind === "add"
          ? await table().upsert(batch.map(product_id => ({ user_id: user.id, catalog, product_id })), {
              onConflict: "user_id,catalog,product_id", ignoreDuplicates: true,
            }).retry(false)
          : await table().delete().eq("user_id", user.id).eq("catalog", catalog)
              .in("product_id", batch).retry(false)
        if (result.error) return null
      }
    }

    const ids = new Set<string>()
    for (let offset = 0; ; offset += 100) {
      const result = await table().select("product_id").eq("user_id", user.id)
        .eq("catalog", catalog).order("product_id").range(offset, offset + 99)
      if (result.error || !result.data) return null
      for (const row of result.data) if (favoriteKey(row.product_id)) ids.add(row.product_id)
      if (result.data.length < 100) return [...ids]
    }
  } catch {
    return null
  }
}

export async function favoriteItems(ids: string[]) {
  if (!Array.isArray(ids) || ids.length > 40 || !ids.every(favoriteKey)) return null
  const keys = ids.filter(id => !id.startsWith("demo-"))
  const items = keys.length ? await published({ ids: keys }) : []
  if (!items) return null
  return [...items, ...preview.filter(item => ids.includes(item.id))]
}
