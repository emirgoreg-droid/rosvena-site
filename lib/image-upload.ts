import "server-only"
import sharp from "sharp"
import { z } from "zod"

export const limit = 5 * 1024 * 1024
export const gallery = z.array(z.strictObject({
  id:z.uuid(), alt:z.string().trim().min(1).max(300), cover:z.boolean(),
})).min(1).refine(rows => rows.filter(i=>i.cover).length === 1 &&
  new Set(rows.map(i=>i.id)).size === rows.length)

export async function boundedBody(request: Request, max: number) {
  const reader = request.body?.getReader()
  if (!reader) throw new Error("Empty")
  const bytes = Buffer.allocUnsafe(max)
  let length = 0
  while (true) {
    const {done,value} = await reader.read()
    if (done) break
    if (length + value.length > max) {
      void reader.cancel().catch(()=>{})
      throw new RangeError("Size")
    }
    bytes.set(value,length)
    length += value.length
  }
  return bytes.subarray(0,length)
}

export async function webp(input: Buffer, mime: string) {
  if (!input.length || input.length > limit) throw new RangeError("Size")
  const signature = input.subarray(0,12)
  const format = signature.subarray(0,3).equals(Buffer.from([255,216,255])) ? "jpeg"
    : signature.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex")) ? "png"
    : signature.toString("latin1",0,4)==="RIFF" && signature.toString("latin1",8)==="WEBP" ? "webp" : null
  if (!format || mime !== "image/"+format) throw new Error("Format")
  const pipeline = sharp(input,{failOn:"warning",limitInputPixels:24000000})
  const meta = await pipeline.metadata()
  if (meta.format !== format || meta.width>8192 || meta.height>8192 || (meta.pages ?? 1)!==1)
    throw new Error("Dimensions")
  // Sharp strips metadata by default. Apply orientation before discarding EXIF.
  const bytes = await pipeline.rotate().resize(2400,2400,{fit:"inside",withoutEnlargement:true})
    .webp({quality:85}).toBuffer()
  if (bytes.length > limit) throw new RangeError("Size")
  return bytes
}
