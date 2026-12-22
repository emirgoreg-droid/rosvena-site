import { catalog, favoriteKey } from "@/lib/favorite-catalog"

export const storageKey = catalog === "development" ? "rosvena-favorites-dev-v1" : "rosvena-favorites-v1"
export type Change = { kind: "add" | "remove"; ids: string[] }
export type Snapshot = { ids: string[]; ready: boolean; error: boolean; owner?: string | null }
export const loading: Snapshot = { ids: [], ready: false, error: false }
type Local = {
  guest: string[]
  pending: Record<string, string[]>
  removals: Record<string, string[]>
}

function clean(ids: unknown): string[] {
  if (!Array.isArray(ids)) throw new Error("Favori listesi okunamadı")
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && favoriteKey(id)))]
}

function read(storage: Storage): Local {
  const saved = JSON.parse(storage.getItem(storageKey) ?? "[]")
  // 43.21 ve önceki sürümlerin misafir listesi.
  if (Array.isArray(saved)) return { guest: clean(saved), pending: {}, removals: {} }
  if (!saved?.pending || typeof saved.pending !== "object" || Array.isArray(saved.pending)) {
    throw new Error("Favori kaydı geçersiz")
  }
  return { guest: clean(saved.guest), pending: saved.pending, removals: saved.removals ?? {} }
}

function apply(ids: string[], change: Change) {
  const next = new Set(ids)
  for (const id of change.ids) {
    if (change.kind === "add") next.add(id)
    else next.delete(id)
  }
  return [...next]
}

type Services = {
  visible?(ids: string[]): Promise<string[]>
  owner(): Promise<string | null | false>
  sync(owner: string, change?: Change): Promise<string[] | null>
  storage(): Storage
  lock(task: () => Promise<void>): Promise<void>
  publish(state: Snapshot): void
  notify(): void
}

export function createFavoriteStore(service: Services) {
  let state = loading
  let generation = 0
  let queue = Promise.resolve()
  // Onaylanmamış tıklamalar yalnız ait oldukları oturum için yeniden denenir.
  const outbox = new Map<string | null, Change[]>()
  function confirm(owner: string | null, operation: Change) {
    const pending = outbox.get(owner)
    if (pending?.[0] !== operation) return
    pending.shift()
    if (!pending.length) outbox.delete(owner)
  }

  function publish(next: Snapshot) {
    state = next
    service.publish(next)
  }

  function reset() {
    generation++
    publish(loading)
  }

  function run(task: (current: () => boolean) => Promise<void>) {
    const version = generation
    const current = () => version === generation
    queue = queue.then(() => service.lock(async () => {
      if (current()) await task(current)
    })).catch(() => {
      if (!current()) return
      reset()
      publish({ ...loading, error: true })
    })
    return queue
  }

  async function visible(ids: string[]) {
    return ids.length && service.visible ? service.visible(ids) : ids
  }

  function load() {
    reset()
    return run(async current => {
      const owner = await service.owner()
      if (!current()) return
      if (owner === false) throw new Error()
      const storage = service.storage()
      const local = read(storage)
      for (const operation of [...(outbox.get(null) ?? [])]) {
        local.guest = apply(local.guest, operation)
        storage.setItem(storageKey, JSON.stringify(local))
        confirm(null, operation)
        service.notify()
      }
      if (owner === null) {
        const ids = await visible(local.guest)
        if (current()) publish({ ids, ready: true, error: false, owner })
        return
      }
      const claimed = clean([...(local.pending[owner] ?? []), ...local.guest])
      // Misafir listesini tek yazmayla bu hesaba ayır. Başka oturumlar devralamaz.
      if (local.guest.length) {
        local.pending[owner] = claimed
        local.guest = []
        storage.setItem(storageKey, JSON.stringify(local))
      }
      // Yayından kaldırılmış ürünleri silmeden beklet. Diğerleri eşitlenebilir.
      const pending = await visible(claimed)
      if (!current()) return
      const removals = clean(local.removals[owner] ?? []).filter(id => !pending.includes(id))
      const merged = await service.sync(owner, pending.length ? { kind: "add", ids: pending } : undefined)
      if (!merged || pending.some(id => !merged.includes(id))) throw new Error()
      let ids = merged
      if (removals.length) {
        const updated = await service.sync(owner, { kind: "remove", ids: removals })
        if (!updated || removals.some(id => updated.includes(id))) throw new Error()
        ids = updated
      }
      if (pending.length || local.removals[owner]?.length) {
        const latest = read(storage)
        for (const key of ["pending", "removals"] as const) {
          const confirmed = key === "pending" ? pending : local.removals[owner] ?? []
          const remaining = clean(latest[key][owner] ?? []).filter(id => !confirmed.includes(id))
          if (remaining.length) latest[key][owner] = remaining
          else delete latest[key][owner]
        }
        storage.setItem(storageKey, JSON.stringify(latest))
        service.notify()
      }
      for (const operation of [...(outbox.get(owner) ?? [])]) {
        if (!current()) return
        ids = await send(owner, operation)
        confirm(owner, operation)
        service.notify()
      }
      if (current()) publish({ ids, ready: true, error: false, owner })
    })
  }

  async function send(owner: string, operation: Change) {
    try {
      const result = await service.sync(owner, operation)
      if (result && operation.ids.every(id => result.includes(id) === (operation.kind === "add"))) return result
    } catch {
      // Yanıt kaybolsa bile tekrar gönderilen işlem aynı sonucu hedefler.
    }
    const storage = service.storage()
    const local = read(storage)
    const add = new Set(clean(local.pending[owner] ?? []))
    const remove = new Set(clean(local.removals[owner] ?? []))
    for (const entry of outbox.get(owner) ?? []) {
      for (const id of entry.ids) {
        if (entry.kind === "add") {
          add.add(id)
          remove.delete(id)
        } else {
          remove.add(id)
          add.delete(id)
        }
      }
    }
    local.pending[owner] = [...add]
    local.removals[owner] = [...remove]
    storage.setItem(storageKey, JSON.stringify(local))
    outbox.delete(owner)
    throw new Error("Favori işlemi bekliyor")
  }

  function change(operation: Change) {
    const { owner, ids, ready } = state
    if (!ready || owner === undefined || !operation.ids.length ||
        !operation.ids.every(id => favoriteKey(id))) return
    const writes = outbox.get(owner) ?? []
    writes.push(operation)
    outbox.set(owner, writes)
    publish({ ...state, ids: apply(ids, operation) })
    return run(async current => {
      let confirmed: string[]
      if (owner === null) {
        const storage = service.storage()
        const local = read(storage)
        local.guest = apply(local.guest, operation)
        confirmed = apply(ids, operation)
        storage.setItem(storageKey, JSON.stringify(local))
      } else {
        confirmed = await send(owner, operation)
      }
      confirm(owner, operation)
      service.notify()
      if (!current()) return
      publish({ owner, ids: writes.reduce(apply, confirmed), ready: true, error: false })
    })
  }
  return {
    load, reset, change,
    toggle(id: string) {
      return change({ kind: state.ids.includes(id) ? "remove" : "add", ids: [id] })
    },
    clear() { return change({ kind: "remove", ids: state.ids }) },
  }
}
