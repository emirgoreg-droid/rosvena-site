"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { cities } from "@/lib/address"
import { nameSchema, phoneSchema } from "@/lib/customer-fields"
import { trustedOrigin } from "@/lib/security/auth-guard"
import { createClient } from "@/lib/supabase/server"

const text = (max: number, min = 2) => z.string().trim().min(min).max(max).regex(/^[^\x00-\x1f\x7f]+$/)
const profile = z.object({ first_name: nameSchema, last_name: nameSchema, phone: phoneSchema })
const address = z.object({
  title: text(50), recipient: text(150, 3).regex(/\S +\S/), phone: phoneSchema,
  city: text(30), district: text(80), neighborhood: text(100),
  street: z.string().max(500).transform(s => s.replace(/[\r\n]+/g, " ")).pipe(text(500, 10)), postal_code: z.string().trim().regex(/^\d{5}$/),
}).refine(value => cities.includes(value.city) &&
  cities.indexOf(value.city) + 1 === Number(value.postal_code.slice(0, 2)))

const messages = {
  profile: "Bilgileriniz kaydedildi.",
  add: "Adresiniz eklendi.",
  edit: "Adresiniz güncellendi.",
  delete: "Adresiniz silindi.",
  default: "Varsayılan adresiniz değiştirildi.",
  preference: "İletişim tercihiniz kaydedildi.",
}

export async function saveAccount(form: FormData) {
  const failed = { ok: false, message: "İşlem tamamlanamadı. Sayfayı yenileyip tekrar deneyin." }
  const invalid = { ok: false, message: "Lütfen form alanlarını kontrol edin." }
  try {
    if (!(await trustedOrigin())) return failed
    const db = await createClient()
    const { data: { user }, error } = await db.auth.getUser()
    // Eski bir sekmeden farklı bir oturuma veri taşınmasını önle.
    if (error || !user || form.get("owner") !== user.id) return failed
    for (const key of form.keys()) {
      if (form.getAll(key).length !== 1) return invalid
    }
    const input = Object.fromEntries(form)
    const action = input.action
    if (action === "profile") {
      const parsed = profile.safeParse(input)
      if (!parsed.success) return { ok: false, message: "Ad, soyad ve cep telefonu numaranızı kontrol edin." }
      const result = await db.from("profiles").update(parsed.data).eq("id", user.id).select("id").single()
      if (result.error || result.data?.id !== user.id) return failed
    } else if (action === "preference") {
      if ((input.channel !== "email" && input.channel !== "sms") ||
          (input.allowed !== "yes" && input.allowed !== "no")) return invalid
      const result = await db.rpc("record_campaign_choice", {
        p_channel: input.channel, p_allowed: input.allowed === "yes",
      }).retry(false)
      if (result.error || result.data !== true) return failed
    } else if (action === "add" || action === "edit" || action === "delete" || action === "default") {
      const id = action === "add" ? null : z.string().uuid().parse(input.id)
      if (action === "delete" && input.confirm !== "yes") return invalid
      const fields = action === "add" || action === "edit" ? address.safeParse(input) : null
      if (fields && !fields.success) return {
        ok: false, message: "Alıcı adı ve soyadını, cep telefonunu, açık adresi ve il ile posta kodu uyumunu kontrol edin.",
      }
      const result = await db.rpc("change_customer_address", {
        p_action: action, p_id: id, p_fields: fields?.data ?? {},
      }).retry(false)
      if (result.error || result.data !== true) return failed
    } else return invalid
    revalidatePath("/hesabim")
    return { ok: true, message: messages[action] }
  } catch {
    return failed
  }
}
