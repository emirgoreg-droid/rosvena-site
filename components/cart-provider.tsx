"use client"

import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { favoriteOwner } from "@/app/favoriler/actions"
import { readCart, writeCart } from "@/app/sepet/actions"
import { applyDelta, claimGuest, decodeCart, summarize, type Command } from "@/lib/cart"

const key = process.env.NODE_ENV === "development" ? "rosvena-cart-dev-v1" : "rosvena-cart-v1"
const signal = key + ":refresh"
const empty = summarize([],[])
type State = typeof empty & { owner?: string | null; isReady:boolean; notice?:string; failed?:boolean; pending?:number }
type Context = State & {
  getQuantity(id:string):number
  canAdd(id:string,n?:number):boolean
  addToCart(id:string,n?:number):void
  updateQuantity(id:string,n:number):void
  removeFromCart(id:string):void
  clearCart():void
  refresh():void
  discard():void
}
const CartContext = createContext<Context | null>(null)
const initial:State = {...empty,isReady:false}
const unavailable = "Ürün satışa kapalı veya stok yetersiz. Sepetinizi kontrol edin."

export function CartProvider({children}:{children:ReactNode}) {
  const path = usePathname()
  const [state,set] = useState(initial)
  const generation = useRef(0)
  const queue = useRef(Promise.resolve())
  const execute = useCallback((owner?:string|null, op?:Command|"discard") => {
    const version = ++generation.current
    const current = () => generation.current === version
    if (!op) set(initial)
    async function work() {
      if (!current() && !op) return
      const account = await favoriteOwner()
      if (account === false || (op && owner !== account)) throw new Error()
      const data = decodeCart(localStorage.getItem(key))
      const save = () => localStorage.setItem(key,JSON.stringify(data))
      let notice: string | undefined
      let notify = !!op
      if (account) {
        notify ||= data.guest.length > 0
        claimGuest(data,account,()=>crypto.randomUUID())
        const pending = data.pending[account]
        if (op === "discard" || (op && op.action === "clear")) pending.length = 0
        if (op && op !== "discard") {
          if (op.variantId?.startsWith("demo-") || op.action === "clear") {
            data.demos[account] = applyDelta(data.demos[account] ?? [], op)
          }
          if (op.action === "remove") {
            data.pending[account] = pending.filter(entry=>entry.variantId!==op.variantId)
          }
          if (!op.variantId?.startsWith("demo-")) data.pending[account].push(op)
        }
        save()
        const batch = data.pending[account]
        for (const entry of [...batch]) {
          const success = await writeCart(account,entry)
          if (success === null) throw new Error()
          if (!success) {
            notice = unavailable
            continue
          }
          batch.splice(batch.indexOf(entry),1)
          save()
          notify = true
        }
      } else if (op && op !== "discard") {
        const updated = applyDelta(data.guest,op)
        if (op.delta > 0) {
          const check = await readCart(null,updated)
          if (!check) throw new Error()
          if (!check.items.find(i => i.variantId === op.variantId)?.valid) notice = unavailable
        }
        if (!notice) {
          data.guest = updated
          save()
        }
      }
      const lines = account ? data.demos[account] ?? [] : data.guest
      const cart = await readCart(account,lines)
      if (!cart) throw new Error()
      for (const row of lines) {
        const item = cart.items.find(i=>i.variantId === row.variantId)
        if (item?.product.price) row.seen = item.product.price
      }
      if (lines.length) save()
      if (notify) localStorage.setItem(signal,crypto.randomUUID())
      if (!current()) return
      if (cart.items.some(i=>i.changed)) notice = "Ürün fiyatı değişti. Güncel tutarları kontrol edin."
      if (cart.items.some(i=>!i.valid)) notice = "Satış veya stok durumu değişti. Uygun olmayan ürünler toplama dahil edilmedi."
      set({...cart,isReady:true,owner:account,notice,pending:account ? data.pending[account].length : 0})
    }
    queue.current = queue.current.then(() =>
      navigator.locks ? navigator.locks.request(key,work) : work()
    ).catch(() => {
      if (current()) set({...initial,failed:true,notice:"Sepet eşitlenemedi. Bağlantınızı ve işlem miktarını kontrol edin."})
    })
  },[])

  useLayoutEffect(()=>{
    const refresh = () => execute()
    const hide = () => { generation.current++; set(initial) }
    const storage = (e:StorageEvent) => { if (!e.key || e.key === signal) refresh() }
    const show = (e:PageTransitionEvent) => { if (e.persisted) refresh() }
    if (path === "/hesabim" || path === "/giris-yap") {
      try { localStorage.setItem(signal,crypto.randomUUID()) } catch { /* Okuma hatası aşağıda gösterilir. */ }
    }
    refresh()
    window.addEventListener("focus",refresh)
    window.addEventListener("storage",storage)
    window.addEventListener("pagehide",hide)
    window.addEventListener("pageshow",show)
    return () => {
      generation.current++
      window.removeEventListener("focus",refresh)
      window.removeEventListener("storage",storage)
      window.removeEventListener("pagehide",hide)
      window.removeEventListener("pageshow",show)
    }
  },[execute,path])

  const getQuantity = (id:string) => state.items.find(i=>i.variantId===id)?.quantity ?? 0
  function send(action:Command["action"],variantId:string|null,delta=0) {
    if (state.isReady) execute(state.owner,{action,variantId,delta,request:crypto.randomUUID()})
  }
  return (
    <CartContext.Provider value={{
      ...state, getQuantity, refresh:()=>execute(),discard:()=>execute(state.owner,"discard"),
      canAdd:(id,n=1)=>state.isReady && n>0 && n+getQuantity(id)<=999 &&
        !state.items.some(i=>i.variantId===id && !i.more),
      addToCart:(id,n=1)=>send("delta",id,n),
      updateQuantity:(id,n)=>send("delta",id,n-getQuantity(id)),
      removeFromCart:id=>send("remove",id),clearCart:()=>send("clear",null),
    }}>
      {children}
      {state.notice && path !== "/sepet" && (
        <div role="status" className="fixed bottom-20 left-4 z-50 max-w-sm rounded-lg border border-[#E2DED7] bg-[#FCFBF9] p-4 text-sm">
          {state.notice} <button className="underline" onClick={()=>state.failed ? execute() : set({...state,notice:undefined})}>
            {state.failed ? "Yeniden dene" : "Kapat"}
          </button>
        </div>
      )}
    </CartContext.Provider>
  )
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error("Sepet sağlayıcısı bulunamadı.")
  return value
}
