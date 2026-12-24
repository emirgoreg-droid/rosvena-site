"use server"

import { revalidatePath } from "next/cache"
import { trustedOrigin } from "@/lib/security/auth-guard"
import { formContent } from "@/lib/product-content"
import { forms, staff } from "@/lib/staff"

export async function staffSave(_:string,form:FormData) {
  const failure = "Kaydedilemedi. Yetkinizi, alanları ve mevcut kayıtları kontrol edin."
  try {
    const action = form.get("action")
    if (typeof action!=="string" || !Object.hasOwn(forms,action) || !(await trustedOrigin())) return failure
    const session = await staff(action==="stock" || action==="threshold" ? "stock" : "products")
    if (!session) return failure
    for (const key of form.keys()) if (form.getAll(key).length!==1) return failure
    const input=Object.fromEntries(form)
    const result=forms[action as keyof typeof forms].safeParse({
      ...input,content:action==="product" ? formContent(form) : undefined,id:input.id || null,discount:input.discount || null,sub:input.sub || null,
    })
    if (!result.success && action==="product") return "Ürün alanlarını, metin uzunluklarını ve tekrarlanan özellikleri kontrol edin."
    if (!result.success) return "Alanları kontrol edin. Tutarlar pozitif ve indirimli fiyat normal fiyattan düşük olmalıdır."
    const response=await session.db.rpc("staff_write",{p_action:action,p_data:result.data}).retry(false)
    if (response.error || response.data!==true) return failure
    revalidatePath("/yonetim")
    return "Değişiklik kaydedildi."
  } catch {
    return failure
  }
}
