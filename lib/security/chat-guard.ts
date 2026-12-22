import "server-only"

const maxBytes = 64 * 1024
const minute = 60_000
let start = 0
let requests = 0
let active = 0

// Süreç başına maliyet freni. Dağıtık kullanıcı kotası sağlamaz.
export function reserveChat() {
  const now = Date.now()
  if (now - start >= minute) {
    start = now
    requests = 0
  }
  if (active >= 4 || requests >= 30) return null
  requests++
  active++
  return () => { active-- }
}

export async function readChatBody(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length"))
  if (length > maxBytes) throw new RangeError()
  const reader = request.body?.getReader()
  if (!reader) throw new SyntaxError()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let bytes = 0
  let text = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return JSON.parse(text + decoder.decode())
      bytes += value.byteLength
      if (bytes > maxBytes) {
        await reader.cancel()
        throw new RangeError()
      }
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}
