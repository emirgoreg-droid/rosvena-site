import { z } from "zod"
import { revalidatePath } from "next/cache"
import { staff } from "@/lib/staff"
import { trustedOrigin } from "@/lib/security/auth-guard"
import { createAdminClient } from "@/lib/supabase/admin"
import { imageKey } from "@/lib/image-path"
import { boundedBody, gallery, limit, webp } from "@/lib/image-upload"

const bucket = "rosvena-product-images"
type Context = { params: Promise<{product:string}> }
const headers = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"}
const empty = (status:number) => new Response(null,{status,headers})
const uuid = z.uuid().lowercase()

export async function GET(request:Request, context:Context) {
  try {
    const query = new URL(request.url).searchParams
    const parent = uuid.parse((await context.params).product)
    const picture = uuid.parse(query.get("image"))
    const preview = query.has("preview")
    const editor = preview ? (await staff("products"))?.userId : null
    if (preview && !editor) return empty(404)
    const db = createAdminClient()
    const source = await db.rpc("image_source",{parent,picture,editor})
    const key = imageKey(parent,picture)
    if (source.error || source.data !== key) return empty(404)
    const file = await db.storage.from(bucket).download(key)
    if (file.error || !file.data) return empty(404)
    return new Response(file.data,{headers:{...headers,"Content-Type":"image/webp"}})
  } catch { return empty(404) }
}

async function write(request:Request, context:Context) {
  try {
    if (!(await trustedOrigin())) return empty(403)
    const session = await staff("products")
    if (!session) return empty(403)
    const parent = uuid.parse((await context.params).product)
    const editor = session.userId
    const db = createAdminClient()
    const members = await db.rpc("image_members",{parent,editor})
    if (members.error || !Array.isArray(members.data)) return empty(404)
    const ids = new Set(members.data)
    const type = request.headers.get("content-type")
    let items = null, picture = null, object_id = null
    if (request.method==="PUT") {
      if (type !== "application/json") return empty(415)
      items = gallery.parse(JSON.parse((await boundedBody(request,256*1024)).toString()))
      if (items.length!==ids.size || items.some(item=>!ids.has(item.id))) return empty(409)
    } else {
      const bytes = await webp(await boundedBody(request,limit),type ?? "")
      picture = crypto.randomUUID()
      const key = imageKey(parent,picture)
      const upload = await db.storage.from(bucket).upload(key,bytes,{contentType:"image/webp",upsert:false})
      if (upload.error || upload.data.path!==key || !uuid.safeParse(upload.data.id).success) return empty(502)
      object_id = upload.data.id
    }
    // A lost response can mean a committed transaction. Never delete on error.
    const saved = await db.rpc("save_images",{parent,editor,items,object_id,picture}).retry(false)
    if (saved.error || saved.data!==true) return empty(409)
    revalidatePath("/yonetim")
    return empty(204)
  } catch (error) { return empty(error instanceof RangeError ? 413 : 400) }
}

export { write as POST, write as PUT }
