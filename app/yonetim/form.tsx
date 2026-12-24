"use client"

import { extraFields } from "@/lib/product-content"
import { useState, useActionState, type ReactNode } from "react"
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

export function CategoryFields({categories,initial,content,field}:{
  categories:{slug:string;name:string}[]; initial:string; content:Record<string,unknown>; field:string
}) {
  const [category,setCategory]=useState(initial)
  return <>
    <label>Kategori<select name="category" required className={field} value={category}
      onChange={event=>setCategory(event.target.value)}>
      <option value="">Seçin</option>{categories.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}
    </select></label>
    {Object.entries(extraFields(category)).map(([key,title])=>
      <label key={key}>{title}
        <input className={field} name={`content.${key}`} maxLength={200}
          pattern={key==="sections" ? "[1-9][0-9]{0,3}" : undefined}
          defaultValue={String(content[key] ?? "")}/>
      </label>)}
    {initial && category!==initial && <p>Kayıtta önceki kategoriye özel alanlar kaldırılır.</p>}
  </>
}
