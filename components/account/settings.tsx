"use client"

import { useState, useTransition, type FormEvent } from "react"
import { saveAccount } from "@/app/hesabim/actions"
import { cities, type Address } from "@/lib/address"

const input = "mt-2 block min-h-12 w-full min-w-0 rounded-lg border border-[#DCD7CF] bg-white px-3 py-2 text-base text-[#242321] focus:outline-[#957344]"
const primary = "min-h-12 rounded-lg bg-[#242321] px-5 text-sm text-white hover:bg-[#856332] disabled:opacity-60"
const secondary = "min-h-11 text-sm font-medium text-[#765628] underline-offset-4 hover:underline"
const grid = "grid min-w-0 gap-4 text-sm text-[#51483D] sm:grid-cols-2"
const sortedCities = [...cities].sort((a,b) => a.localeCompare(b, "tr"))

function useSave(owner: string) {
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; message: string }>()
  function submit(event: FormEvent<HTMLFormElement>, done?: () => void) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    form.set("owner", owner)
    setResult(undefined)
    start(async () => {
      try {
        const response = await saveAccount(form)
        setResult(response)
        if (response.ok) done?.()
      } catch {
        setResult({ ok: false, message: "Bağlantı kesildi. Sonucu kontrol etmek için sayfayı yenileyin." })
      }
    })
  }
  const notice = (
    <p role="status" className="my-3 text-sm text-[#51483D] empty:hidden">
      {pending ? "İşleminiz sürüyor…" : result?.message}
    </p>
  )
  return { pending, submit, notice, clear: () => setResult(undefined) }
}

function Field({ name, label, value, max, min = 2 }: {
  name: string; label: string; value?: string; max: number; min?: number
}) {
  const postal = name === "postal_code"
  return (
    <label className="min-w-0">{label}
      <input className={input} name={name} defaultValue={value} required minLength={min} maxLength={max}
        type={name === "phone" ? "tel" : "text"} inputMode={postal ? "numeric" : undefined}
        pattern={postal ? "[0-9]{5}" : undefined} />
    </label>
  )
}

export function ProfileForm({ owner, profile, email }: {
  owner: string; profile: { first_name: string; last_name: string; phone: string }; email?: string
}) {
  const { submit, pending, notice } = useSave(owner)
  return (
    <form method="post" onSubmit={event => submit(event)}>
      <input type="hidden" name="action" value="profile" />
      <fieldset disabled={pending} className={grid}>
        <Field name="first_name" label="Ad" value={profile.first_name} max={100} />
        <Field name="last_name" label="Soyad" value={profile.last_name} max={100} />
        <Field name="phone" label="Cep telefonu" value={profile.phone} max={30} min={10} />
        <label className="min-w-0">E-posta adresi (salt okunur)
          <input className={input} readOnly value={email ?? ""} />
        </label>
      </fieldset>
      <button disabled={pending} className={primary + " mt-6"}>Bilgilerimi Kaydet</button>
      {notice}
    </form>
  )
}

export function Preferences({ owner, email, sms }: { owner: string; email: boolean; sms: boolean }) {
  const { submit, pending, notice } = useSave(owner)
  return (
    <>
      {(["email", "sms"] as const).map(channel => {
        const enabled = channel === "email" ? email : sms
        const title = channel === "email" ? "E-posta" : "SMS"
        return (
          <form method="post" key={channel} onSubmit={event => submit(event)}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2DED7] py-4">
            <input type="hidden" name="action" value="preference" />
            <input type="hidden" name="channel" value={channel} />
            <input type="hidden" name="allowed" value={enabled ? "no" : "yes"} />
            <div>{title} ile kampanya bildirimleri
              <p className="mt-1 text-sm text-[#68625B]">{enabled ? "İzin verildi" : "İzin verilmedi"}</p>
            </div>
            <button disabled={pending} className={secondary}>
              {title} {enabled ? "iznini kaldır" : "izni ver"}
            </button>
          </form>
        )
      })}
      {notice}
      <p className="mt-5 text-sm leading-6 text-[#68625B]">
        Tercihleriniz ROSVENA hesabınızda saklanır. İleti Yönetim Sistemi (İYS) ile eşitleme yapılmaz.
      </p>
    </>
  )
}

export function Addresses({ owner, rows }: { owner: string; rows: Address[] }) {
  const [editing, setEditing] = useState<Address | "new" | null>(null)
  const [deleting, setDeleting] = useState<string>()
  const { submit, pending, notice, clear } = useSave(owner)
  const item = editing === "new" ? null : editing
  function close() {
    setEditing(null)
    setDeleting(undefined)
  }

  if (editing) return (
    <form method="post" onSubmit={event => submit(event, close)}>
      <h3 className="mb-5 font-serif text-xl">{item ? "Adresi Düzenle" : "Yeni Adres"}</h3>
      <input type="hidden" name="action" value={item ? "edit" : "add"} />
      {item && <input type="hidden" name="id" value={item.id} />}
      <fieldset disabled={pending} className={grid}>
        <Field name="title" label="Adres başlığı" value={item?.title} max={50} />
        <Field name="recipient" label="Alıcı adı soyadı" value={item?.recipient} min={3} max={150} />
        <Field name="phone" label="Cep telefonu" value={item?.phone} min={10} max={30} />
        <label className="min-w-0">İl
          <select required name="city" className={input} defaultValue={item?.city ?? ""}>
            <option value="">İl seçin</option>
            {sortedCities.map(city => <option key={city}>{city}</option>)}
          </select>
        </label>
        <Field name="district" label="İlçe" value={item?.district} max={80} />
        <Field name="neighborhood" label="Mahalle" value={item?.neighborhood} max={100} />
        <label className="min-w-0 sm:col-span-2">Açık adres
          <textarea name="street" className={input} defaultValue={item?.street} required minLength={10} maxLength={500}
            placeholder="Cadde, sokak, bina ve daire numarası" rows={3} />
        </label>
        <Field name="postal_code" label="Posta kodu" value={item?.postal_code} min={5} max={5} />
      </fieldset>
      {notice}
      <div className="mt-5 flex flex-wrap gap-5">
        <button disabled={pending} className={primary}>Adresi Kaydet</button>
        <button disabled={pending} type="button" className={secondary} onClick={() => { clear(); close() }}>Vazgeç</button>
      </div>
    </form>
  )

  return (
    <>
      {!rows.length && <p className="mb-5 text-[#68625B]">Teslimat adresleriniz burada görünecek. İlk adresiniz varsayılan adresiniz olur.</p>}
      {rows.map(row => (
        <article key={row.id} className="mb-5 border-b border-[#E2DED7] pb-4 [overflow-wrap:anywhere]">
          <h3 className="font-medium">{row.title}
            {row.is_default && <span className="ml-3 text-sm text-[#765628]">Varsayılan</span>}
          </h3>
          <p className="mt-2 text-sm leading-6 text-[#51483D]">
            {row.recipient} · {row.phone}<br />
            {row.neighborhood} · {row.street}<br />
            {row.postal_code} {row.district} / {row.city}
          </p>
          {deleting === row.id ? (
            <form method="post" onSubmit={event => submit(event, close)} className="mt-3 text-sm">
              <input type="hidden" name="action" value="delete" />
              <input type="hidden" name="id" value={row.id} />
              <input type="hidden" name="confirm" value="yes" />
              <p role="alert">Bu adresi kalıcı olarak silmek istiyor musunuz?</p>
              <button disabled={pending} type="button" className={secondary + " mr-6"} onClick={close}>Vazgeç</button>
              <button disabled={pending} className={secondary}>Evet, adresi sil</button>
            </form>
          ) : (
            <div className="flex flex-wrap gap-x-5">
              <button disabled={pending} className={secondary} onClick={() => { clear(); close(); setEditing(row) }}>Düzenle</button>
              {!row.is_default && (
                <form method="post" onSubmit={event => submit(event, close)}>
                  <input type="hidden" name="action" value="default" />
                  <input type="hidden" name="id" value={row.id} />
                  <button disabled={pending} className={secondary}>Varsayılan yap</button>
                </form>
              )}
              <button disabled={pending} className={secondary} onClick={() => { clear(); setDeleting(row.id) }}>Sil</button>
            </div>
          )}
        </article>
      ))}
      {notice}
      <button disabled={pending} className={primary} onClick={() => { clear(); close(); setEditing("new") }}>Yeni Adres Ekle</button>
    </>
  )
}
