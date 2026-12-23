"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { imageUrl } from "@/lib/image-path"

type Picture = {id:string; path:string; alt:string; position:number; cover:boolean}
type Props = {product:string; images:Picture[]}
const button = "rounded-lg border border-[#DCD7CF] bg-white px-3 py-2 disabled:opacity-40"
const primary = "rounded-lg bg-[#33473F] px-4 py-3 text-white disabled:opacity-50"

function Preview({file}:{file:File}) {
  const [url,setUrl] = useState("")
  useEffect(()=>{
    const src = URL.createObjectURL(file)
    setUrl(src)
    return ()=>URL.revokeObjectURL(src)
  },[file])
  return url && <img className="size-20 rounded-lg object-cover" src={url} alt={file.name}/>
}

export function Gallery({product,images}:Props) {
  const [files,setFiles] = useState<File[]>([])
  const [message,setMessage] = useState("")
  const [busy,setBusy] = useState(false)
  const router = useRouter()
  const endpoint = "/api/product-images/"+product
  async function submit(rows?:Picture[]) {
    setBusy(true)
    setMessage("")
    let count = 0
    try {
      if (rows) {
        const response = await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},
          body:JSON.stringify(rows.map(({id,alt,cover})=>({id,alt,cover})))})
        if (!response.ok) throw new Error()
        setMessage("Galeri kaydedildi.")
      } else {
        for (const file of files) {
          const response = await fetch(endpoint,{method:"POST",body:file})
          if (!response.ok) throw new Error()
          setMessage(`${++count} / ${files.length} görsel yüklendi.`)
        }
      }
    } catch {
      setMessage(`${rows ? "" : count+" yükleme doğrulandı. "}İşlem tamamlanamadı. Tekrar denemeden önce galeriyi kontrol edin.`)
    } finally {
      setFiles([])
      setBusy(false)
      router.refresh()
    }
  }
  return <details className="my-4 rounded-xl border border-[#E2DED7] bg-[#FCFBF9] p-4 text-sm">
    <summary className="font-medium">Ürün görselleri ({images.length})</summary>
    <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-4">
      <label>JPEG, PNG veya WebP · Dosya başına en fazla 5 MB
        <input type="file" multiple accept="image/jpeg,image/png,image/webp"
          className="mt-2 block w-full file:mr-3 file:rounded-lg file:bg-[#E2DED7] file:p-3"
          onChange={event=>{
            const selected = Array.from(event.target.files ?? [])
            event.target.value=""
            const invalid = selected.some(f=>!f.size || f.size>5242880 || !/^image\/(jpeg|png|webp)$/.test(f.type))
            setMessage(invalid ? "Dosya türünü ve boyutunu kontrol edin." : "")
            setFiles(invalid ? [] : selected)
          }}/>
      </label>
      {!!files.length && <>
        <div className="flex flex-wrap gap-2">{files.map((file,i)=><Preview key={i} file={file}/>)}</div>
        <button type="button" className={primary} onClick={()=>submit()}>{files.length} görsel yükle</button>
      </>}
      <p role="status">{busy ? "İşleniyor… " : ""}{message}</p>
      {!!images.length && <Editor key={JSON.stringify(images)} product={product} images={images} save={submit}/>}
    </fieldset>
  </details>
}

function Editor({product,images,save}:Props & {save:(rows:Picture[])=>void}) {
  const [rows,setRows] = useState(images)
  function move(index:number,delta:number) {
    const next = [...rows]
    const [item] = next.splice(index,1)
    next.splice(index+delta,0,item)
    setRows(next)
  }
  return <>
    {rows.map((row,index)=><div key={row.id} className="flex flex-wrap items-center gap-3 border-t border-[#E2DED7] pt-4">
      <img loading="lazy" src={imageUrl(product,row.id,row.path,true) ?? "/placeholder.svg"}
        alt={row.alt} className="size-24 rounded-lg object-cover"/>
      <div className="min-w-0 flex-1 basis-52">
        <label>Alternatif metin
          <input className="mt-1 mb-2 w-full rounded-lg border bg-white p-3" value={row.alt} maxLength={300}
            onChange={e=>setRows(rows.map(r=>r===row ? {...r,alt:e.target.value} : r))}/>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <label><input type="radio" name={"cover-"+product} checked={row.cover}
            onChange={()=>setRows(rows.map(r=>({...r,cover:r===row})))}/> Kapak</label>
          <button type="button" className={button} disabled={!index} onClick={()=>move(index,-1)}>↑ Yukarı</button>
          <button type="button" className={button} disabled={index===rows.length-1} onClick={()=>move(index,1)}>↓ Aşağı</button>
        </div>
      </div>
    </div>)}
    <button type="button" className={primary} disabled={!rows.some(r=>r.cover)||rows.some(r=>!r.alt.trim())}
      onClick={()=>save(rows)}>Galeriyi kaydet</button>
  </>
}
