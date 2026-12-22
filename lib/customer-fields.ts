import { z } from "zod"

export const nameSchema = z.string().trim().min(2).max(100).regex(/^[^\x00-\x1f\x7f]+$/)
export const phoneSchema = z.string().trim().max(30)
  .transform(value => value.replace(/[\s()-]/g, ""))
  .refine(value => /^(?:\+90|90|0)?5\d{9}$/.test(value), {
    message: "Geçerli bir cep telefonu numarası girin.",
  })
  .transform(value => "+90" + value.slice(-10))
