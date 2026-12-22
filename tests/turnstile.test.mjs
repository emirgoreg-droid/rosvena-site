import { test } from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { readFileSync } from "node:fs"
import ts from "typescript"
import { act, createElement as h, StrictMode } from "react"
import { createRoot } from "react-dom/client"

// Gerçek React yaşam döngüsü, ağ erişimi olmayan küçük bir DOM taklidi.
class Element extends EventTarget {
  constructor(tag) {
    super()
    this.nodeType = 1
    this.tagName = this.nodeName = tag.toUpperCase()
    this.ownerDocument = globalThis.document
    this.children = []
    this.style = {}
  }
  appendChild(node) {
    node.parentNode = this
    this.children.push(node)
  }
  removeChild(node) {
    this.children.splice(this.children.indexOf(node), 1)
    node.parentNode = null
  }
  remove() { this.parentNode?.removeChild(this) }
  setAttribute(name, value) { this[name] = value }
  removeAttribute(name) { delete this[name] }
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true
globalThis.HTMLScriptElement = class extends Element {}
globalThis.window = { setTimeout, clearTimeout, HTMLIFrameElement: class {} }
globalThis.document = Object.assign(new EventTarget(), {
  nodeType: 9,
  defaultView: window,
  head: new Element("head"),
  createElement: tag => tag === "script" ? new HTMLScriptElement(tag) : new Element(tag),
  getElementById: id => document.head.children.find(node => node.id === id),
})
window.document = document
process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "synthetic-only"

const hooks = registerHooks({
  resolve(id, context, next) {
    return next(id === "./turnstile-loader" ? id + ".ts" : id, context)
  },
  load(url, context, next) {
    if (!url.endsWith("/turnstile-widget.tsx")) return next(url, context)
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
    }).outputText
    return { format: "module", source, shortCircuit: true }
  },
})
const { TurnstileWidget } = await import("../components/account/turnstile-widget.tsx")
const { useTurnstileForm } = await import("../components/account/use-turnstile-form.ts")
hooks.deregister()

let seq = 0
const widgets = new Map()
const api = {
  render(container, options) {
    const id = String(++seq)
    widgets.set(id, { options, id, container })
    return id
  },
  remove(id) { assert.ok(widgets.delete(id)) },
  getResponse(id) { return widgets.get(id).token },
  isExpired(id) { return !!widgets.get(id).expired },
}

function fixture(t) {
  const root = createRoot(new Element("div"))
  t.after(async () => {
    await act(() => root.unmount())
    assert.equal(widgets.size, 0)
  })
  let form
  function Form({ pair, pending }) {
    form = useTurnstileForm(pending, pair)
    return h("div", null,
      h(TurnstileWidget, { action: pair ? "register" : "login", onToken: form.setPrimary, resetKey: form.resetKey }),
      pair && h(TurnstileWidget, { action: "resend", onToken: form.setSecondary, resetKey: form.resetKey }))
  }
  return {
    render: (pair = false, pending = false) => act(async () => {
      root.render(h(StrictMode, null, h(Form, { pair, pending })))
    }),
    get form() { return form },
    hide: () => act(() => root.render(null)),
  }
}

async function issue(widget, token) {
  widget.token = token
  await act(() => widget.options.callback(token))
}

test("Strict Mode, iki bekleyen widget, geçiş ve yükleme sonrasında tek widget", async t => {
  const page = fixture(t)
  await page.render(true)
  assert.equal(page.form.disabled, true)
  assert.equal(widgets.size, 0)
  await page.hide()
  await page.render(true)
  assert.equal(document.head.children.length, 1)
  window.turnstile = api
  await act(async () => { document.head.children[0].dispatchEvent(new Event("load")) })
  assert.equal(widgets.size, 2)
  assert.equal(seq, 2)
  await page.render(true)
  assert.equal(seq, 2)
  const [first, second] = widgets.values()
  assert.notEqual(first.container, second.container)
  assert.equal(first.options.action, "register")
  assert.equal(second.options.action, "resend")
  await page.hide()
  assert.equal(widgets.size, 0)
  await page.render()
  assert.equal(widgets.size, 1)
  assert.equal(document.head.children.length, 1)
  await issue(first, "old")
  assert.equal(page.form.disabled, true)
  await issue([...widgets.values()][0], "fresh")
  assert.equal(page.form.disabled, false)
})

test("bağımsız token, eşit token reddi, süre sonu, hata ve zaman aşımı", async t => {
  window.turnstile = api
  const page = fixture(t)
  await page.render(true)
  const [a, b] = widgets.values()
  await issue(a, "first")
  assert.ok(page.form.disabled)
  await issue(b, "first")
  assert.ok(page.form.disabled)
  for (const name of ["expired-callback", "error-callback", "timeout-callback"]) {
    await issue(b, "second")
    assert.equal(page.form.disabled, false)
    await act(() => b.options[name]())
    assert.equal(page.form.turnstileToken, "first")
    assert.equal(page.form.emailCaptchaToken, "")
    assert.ok(page.form.disabled)
  }
  await issue(b, " ")
  assert.ok(page.form.disabled)
})

test("form sıfırlama ve eski geri çağrıların reddi", async t => {
  window.turnstile = api
  const page = fixture(t)
  await page.render(true)
  const [a, b] = widgets.values()
  await issue(a, "a")
  await issue(b, "b")
  await act(async () => { page.form.formEvents.onReset() })
  assert.equal(widgets.size, 2)
  assert.ok(!widgets.has(a.id) && !widgets.has(b.id))
  await issue(a, "stale")
  assert.equal(page.form.turnstileToken, "")
  assert.equal(page.form.emailCaptchaToken, "")
  assert.ok(page.form.disabled)
})

async function submit(page, fields = page.form) {
  const event = new Event("submit", { cancelable: true })
  const NativeFormData = globalThis.FormData
  try {
    globalThis.FormData = class extends NativeFormData {
      constructor() {
        super()
        this.set("turnstileToken", fields.turnstileToken)
        this.set("emailCaptchaToken", fields.emailCaptchaToken)
      }
    }
    await act(async () => { page.form.formEvents.onSubmit(event) })
    return !event.defaultPrevented
  } finally {
    globalThis.FormData = NativeFormData
  }
}

test("eksik doğrulama, çift gönderim ve işlem sonrası sıfırlama", async t => {
  window.turnstile = api
  const page = fixture(t)
  await page.render()
  assert.equal(await submit(page), false)
  await issue([...widgets.values()][0], "fresh")
  assert.equal(await submit(page), true)
  assert.equal(await submit(page), false)
  await page.render(false, true)
  await page.render()
  assert.ok(page.form.disabled)
  assert.equal(page.form.turnstileToken, "")
})

test("yer değiştiren form alanları reddedilir", async t => {
  window.turnstile = api
  const page = fixture(t)
  await page.render(true)
  const [a, b] = widgets.values()
  await issue(a, "first")
  await issue(b, "second")
  assert.equal(await submit(page, { turnstileToken: "second", emailCaptchaToken: "first" }), false)
  assert.ok(page.form.disabled)
})

test("gönderim anında widget yanıtı ve geçerliliği denetlenir", async t => {
  window.turnstile = api
  const page = fixture(t)
  await page.render()
  const [widget] = widgets.values()
  await issue(widget, "first")
  widget.token = "other"
  assert.equal(await submit(page), false)
  assert.ok(page.form.disabled)
  await issue(widget, "second")
  widget.expired = true
  assert.equal(await submit(page), false)
  assert.ok(page.form.disabled)
})

test("ortak betik hatasından sonra yeniden yükleme", async t => {
  delete window.turnstile
  document.getElementById("rosvena-turnstile")?.remove()
  const page = fixture(t)
  await page.render(true)
  const [script] = document.head.children
  await act(async () => { script.dispatchEvent(new Event("error")) })
  assert.equal(document.head.children.length, 0)
  assert.equal(widgets.size, 0)
  assert.ok(page.form.disabled)
  await act(async () => { page.form.formEvents.onReset() })
  assert.equal(document.head.children.length, 1)
  window.turnstile = api
  await act(async () => { document.head.children[0].dispatchEvent(new Event("load")) })
  assert.equal(widgets.size, 2)
})
