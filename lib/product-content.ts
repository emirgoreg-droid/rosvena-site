import { z } from "zod"

export const commonFields = {
  material:"Malzeme", dimensions:"Ölçüler", weight:"Ağırlık", capacity:"Taşıma kapasitesi",
  installation:"Montaj türü", packageContents:"Paket içeriği", careInstructions:"Kullanım ve bakım",
}
const categories:Record<string,Record<string,string>> = {
  banyo:{finish:"Yüzey kaplaması", surface:"Uygun yüzeyler"},
  mutfak:{volume:"Hacim", washing:"Yıkama yöntemi"},
  duzenleyiciler:{sections:"Bölme sayısı", placement:"Yerleşim tipi"},
  "ev-yasam":{style:"Stil", usage:"Kullanım alanı"},
  "kisisel-bakim":{application:"Uygulama alanı", hygiene:"Hijyen yöntemi"},
}
export function extraFields(category:string) {
  return Object.hasOwn(categories,category) ? categories[category] : {}
}

const line = z.string().trim().min(1).max(200).regex(/^[^\x00-\x1f]+$/)
export function contentSchema(category:string) {
  const shape:Record<string,z.ZodType<string | string[] | undefined>> = {}
  for (const key of [...Object.keys(commonFields),...Object.keys(extraFields(category))]) {
    shape[key] = (key==="packageContents" || key==="careInstructions"
      ? z.string().trim().min(1).max(2000).regex(/^[^\x00-\x08\x0b\x0c\x0e-\x1f]+$/)
      : key==="sections" ? line.regex(/^[1-9][0-9]{0,3}$/) : line).optional()
  }
  shape.features = line.array().max(12).refine(items=>new Set(items).size===items.length).optional()
  return z.strictObject(shape).transform(data=>data as typeof data & {features?:string[]})
}

export function formContent(form:FormData) {
  const data:Record<string,unknown> = {}
  for (const [name,value] of form.entries()) {
    if (!name.startsWith("content.")) continue
    if (typeof value!=="string") return null
    if (!value.trim()) continue
    const key=name.slice(8)
    if (!/^[a-zA-Z]+$/.test(key)) return null
    data[key]=key==="features" ? value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean) : value.trim()
  }
  return data
}
