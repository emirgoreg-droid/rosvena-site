"use client"

import { useActionState, type ReactNode } from "react"
import { staffSave } from "./actions"

export function StaffForm({kind,children}:{kind:string;children:ReactNode}) {
  const [message,action,pending] = useActionState(staffSave,"")
  return <form action={action} className="my-4 space-y-3">
    <input type="hidden" name="action" value={kind}/>
    <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">{children}</fieldset>
    <button disabled={pending} className="rounded-lg bg-[#242321] px-5 py-3 text-sm text-white hover:bg-[#856332] disabled:opacity-60">
      {pending ? "Kaydediliyor…" : "Kaydet"}
    </button>
    <p role="status" className="text-sm">{message}</p>
  </form>
}
