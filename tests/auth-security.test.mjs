import { test, beforeEach, afterEach } from "node:test"
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { readFileSync } from "node:fs"
import ts from "typescript"
import { createElement as h } from "react"
import { renderToStaticMarkup } from "react-dom/server"

const originalEnv = process.env
const originalFetch = globalThis.fetch
const email = "customer@example.invalid"
const origin = "https://shop.invalid"
const user = { id: "00000000-0000-4000-8000-000000000001", email, email_confirmed_at: "2026-01-01" }
const password = "SyntheticTest123"
const cookie = "__Host-rosvena-recovery"
const jar = new Map()
jar.set = (name, value, options) => {
  if (options.maxAge === 0) jar.delete(name)
  else Map.prototype.set.call(jar, name, { value, options })
}
let state
const doubles = {
  "@/components/favorites-provider": "export const AccountFavorites = () => null",
  "@/components/auth-shell": "export const AuthShell = ({children}) => children",
  "@/components/account/login-form": "export const LoginForm = () => null",
  "@supabase/ssr": "export const createServerClient = (url, key, options) => globalThis.mock.ssr(options)",
  "next/cache": "export const revalidatePath = path => globalThis.mock.refreshed = path",
  "next/headers": "export const cookies = async () => globalThis.jar; export const headers = async () => new Headers({origin: globalThis.mock.origin, ...globalThis.mock.forwarded})",
  "next/navigation": "export function redirect(path) { throw new Error('redirect:' + path) }",
  "@/lib/supabase/server": "export const createClient = async () => ({ auth: globalThis.mock.browser, rpc: globalThis.mock.rpc, from: globalThis.mock.from })",
  "next/link": `import { createElement } from "${import.meta.resolve("react")}"
    export default function Link({ prefetch, ...props }) { return createElement("a", props) }`,
  "@/components/header": "export const Header = () => null",
  "@/components/footer": "export const Footer = () => null",
}
const hooks = registerHooks({
  resolve(id, context, next) {
    if (Object.hasOwn(doubles, id)) return { url: "data:text/javascript," + encodeURIComponent(doubles[id]), shortCircuit: true }
    if (id === "./config" && context.parentURL.endsWith("/lib/supabase/server.ts")) return next("./config.ts",context)
    if (id === "./turnstile-widget") return next(id+".tsx",context)
    if (["./turnstile-loader","./use-turnstile-form"].includes(id)) return next(id+".ts",context)
    if (id === "server-only") return next("next/dist/compiled/server-only/empty.js", context)
    if (id === "next/server") return next("next/server.js", context)
    if (id === "@/components/account/settings") return next(new URL("../components/account/settings.tsx", import.meta.url).href, context)
    if (id.startsWith("@/")) return next(new URL("../" + id.slice(2) + ".ts", import.meta.url).href, context)
    return next(id, context)
  },
  load(url, context, next) {
    if (!url.endsWith(".tsx")) return next(url, context)
    const source = ts.transpileModule(readFileSync(new URL(url), "utf8"), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
    }).outputText
    return { format: "module", source, shortCircuit: true }
  },
})
process.env = { NODE_ENV: "development" }
globalThis.fetch = async () => { throw new Error("offline") }
const auth = await import("../app/auth/actions.ts")
const { GET } = await import("../app/auth/confirm/route.ts")
const { EmailRequestForm } = await import("../components/account/help-forms.tsx")
const { default: loginPage } = await import("../app/giris-yap/page.tsx")
const { default: account } = await import("../app/hesabim/page.tsx")
const { canRecover } = await import("../lib/security/recovery.ts")
const { getSiteUrl } = await import("../lib/supabase/site-url.ts")
const { trustedOrigin } = await import("../lib/security/auth-guard.ts")
const { POST } = await import("../app/api/chat/route.ts")
const { reserveChat } = await import("../lib/security/chat-guard.ts")
const { createClient: serverClient } = await import("../lib/supabase/server.ts")
const { proxy } = await import("../proxy.ts")
const { NextRequest } = await import("next/server.js")
const { saveAccount } = await import("../app/hesabim/actions.ts")
const { favoriteOwner, syncFavorites } = await import("../app/favoriler/actions.ts")
const { createFavoriteStore, storageKey } = await import("../lib/favorite-store.ts")
hooks.deregister()

function form(fields = {}) {
  const data = new FormData()
  for (const [k,v] of Object.entries({
    email, password, confirmPassword: password, firstName: "Test", lastName: "User",
    phone: "05000000000", termsAccepted: "on", privacyAcknowledged: "on",
    turnstileToken: "primary", emailCaptchaToken: "secondary", ...fields,
  })) if (v !== undefined) data.set(k, v)
  return data
}

beforeEach(() => {
  process.env = {
    NODE_ENV: "development", ROSVENA_SITE_URL: origin, ROSVENA_REGISTRATION_TEST_EMAIL: email,
    ROSVENA_RATE_LIMIT_HMAC_SECRET: "0123456789abcdef".repeat(4),
    TURNSTILE_SECRET_KEY: "fixture", SUPABASE_SECRET_KEY: "fixture",
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
    OPENAI_API_KEY: "fixture", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "synthetic",
  }
  jar.clear()
  globalThis.jar = jar
  state = globalThis.mock = {
    origin, calls: [], kind: "register", allowed: true, captcha: true, target: user,
    browser: {
      getUser: async () => ({ data: { user: null }, error: { name: "AuthSessionMissingError" } }),
      signInWithPassword: async ({options}) => {
        state.calls.push("login")
        state.loginToken = options.captchaToken
        return { error: { code: state.reason } }
      },
    },
  }
  globalThis.fetch = async (input, init) => {
    const url = new URL(input)
    const path = url.pathname
    if (url.hostname === "challenges.cloudflare.com") {
      state.calls.push("captcha")
      state.first = new URLSearchParams(init.body).get("response")
      if (state.network) throw new Error("offline")
      return Response.json({ success: state.captcha, action: state.kind, hostname: state.host ?? "shop.invalid" })
    }
    if (url.hostname !== "db.invalid") throw new Error("offline")
    const body = init.body ? JSON.parse(init.body) : {}
    if (path === "/rest/v1/rpc/consume_auth_rate_limit") {
      state.calls.push("rpc:" + body.p_action)
      if (state.rpcError) throw new Error("offline")
      return Response.json(state.allowed)
    }
    state.calls.push(init.method + " " + path)
    if (path === "/auth/v1/admin/users") {
      if (state.exists) return Response.json({ code: "email_exists", message: "mock" }, {status: 422,headers: {"x-supabase-api-version":"2024-01-01"}})
      return Response.json(user)
    }
    if (path === "/auth/v1/admin/users/00000000-0000-4000-8000-000000000001") return Response.json({ ...user, app_metadata: {} })
    if (path === "/auth/v1/resend" || path === "/auth/v1/recover") {
      state.second = body.gotrue_meta_security?.captcha_token
      state.redirect = url.searchParams.get("redirect_to")
      if (state.mailError) return Response.json({message:"mock"}, {status: 422})
      return Response.json({})
    }
    if (path === "/auth/v1/verify") {
      state.verifyType = body.type
      if (state.used) return Response.json({message:"expired"}, { status: 403 })
      state.used = true
      return Response.json({ user, access_token: "mock", refresh_token: "mock", expires_in: 3600, token_type: "bearer" })
    }
    if (path === "/auth/v1/user") return Response.json(state.target)
    if (path === "/auth/v1/logout") {
      state.scope = url.searchParams.get("scope")
      return new Response(null, {status:204})
    }
    return Response.json({}, {status:404})
  }
})
afterEach(() => {
  process.env = originalEnv
  globalThis.fetch = originalFetch
  delete globalThis.mock
  delete globalThis.jar
})

test("kayıt kapısı ve geçersiz form dış isteğe ulaşmaz", async () => {
  for (const fields of [{firstName:"X"}, {phone:"bad"}, {termsAccepted:undefined}, {password:"abc"}, {email:"other@example.invalid"}]) {
    assert.ok((await auth.register({},form(fields))).error)
  }
  process.env.NODE_ENV = "production"
  assert.ok((await auth.register({},form())).error)
  assert.deepEqual(state.calls, [])
})

for (const [kind, action] of [["register",auth.register],["resend",auth.resendVerification],["recovery",auth.requestRecovery]]) {
  test(kind + " eksik, eşit, bozuk veya mükerrer tokenları reddeder", async () => {
    state.kind = kind
    for (const fields of [{email:"invalid"}, {turnstileToken:undefined}, {emailCaptchaToken:" "}, {emailCaptchaToken:"primary"}, {turnstileToken:"a".repeat(2049)}]) {
      assert.ok((await action({},form(fields))).error)
    }
    const duplicate = form()
    duplicate.append("turnstileToken","second")
    assert.ok((await action({},duplicate)).error)
    assert.deepEqual(state.calls, [])
  })
  test(kind + " Siteverify reddi, yanlış alan ve yanlış işlem kota tüketmez", async () => {
    state.kind = kind
    state.captcha = false
    assert.ok((await action({},form())).error)
    state.captcha = true
    state.host = "other.invalid"
    assert.ok((await action({},form())).error)
    state.host = "shop.invalid"
    state.kind = "wrong"
    assert.ok((await action({},form())).error)
    assert.deepEqual(state.calls, ["captcha","captcha","captcha"])
  })
  test(kind + " limit ve RPC ağ hatası Auth çağrısını engeller", async () => {
    state.kind = kind
    state.allowed = false
    assert.ok((await action({},form())).error)
    state.rpcError = true
    assert.ok((await action({},form())).error)
    assert.deepEqual(state.calls, ["captcha","rpc:"+kind,"captcha","rpc:"+kind])
  })
  test(kind + " bir kota, ayrı tokenlar, hesap ve gönderim sonucundan bağımsız mesaj", async () => {
    state.kind = kind
    const response = await action({},form())
    assert.ok(response.success)
    assert.equal(state.first, "primary")
    assert.equal(state.second, "secondary")
    const expected = ["captcha","rpc:"+kind]
    if (kind === "register") expected.push("POST /auth/v1/admin/users","PUT /auth/v1/admin/users/00000000-0000-4000-8000-000000000001")
    expected.push("POST /auth/v1/" + (kind === "recovery" ? "recover" : "resend"))
    assert.deepEqual(state.calls, expected)
    state.mailError = true
    assert.deepEqual(await action({},form()), response)
    assert.ok(!state.calls.some(call => call.startsWith("DELETE")))
    if (kind === "register") {
      state.exists = true
      assert.deepEqual(await action({},form()), response)
    }
  })
}

test("login tek token kullanır, özel RPC çağırmaz, hesap bilgisi vermez", async () => {
  state.reason = "not_found"
  const first = await auth.login({}, form())
  state.reason = "unconfirmed"
  assert.deepEqual(await auth.login({},form()),first)
  assert.ok(first.error)
  assert.equal(state.loginToken,"primary")
  assert.ok((await auth.login({},form({turnstileToken:undefined}))).error)
  assert.deepEqual(state.calls, ["login","login"])
})

test("güvenilmeyen origin ve site URL biçimleri reddedilir", async () => {
  state.origin = "https://other.invalid"
  assert.ok((await auth.login({},form())).error)
  assert.ok((await auth.register({},form())).error)
  assert.deepEqual(state.calls, [])
  for (const value of ["http://shop.invalid","https://user@shop.invalid","https://shop.invalid/x","https://shop.invalid?next=x","//other.invalid"]) {
    process.env.ROSVENA_SITE_URL = value
    assert.throws(getSiteUrl)
  }
})

test("yetkisiz hesap isteği profil sorgusundan önce yönlendirilir", async () => {
  await assert.rejects(account({}), /redirect:\/giris-yap/)
})

async function request() {
  state.kind = "recovery"
  assert.ok((await auth.requestRecovery({}, form())).success)
  const url = new URL(state.redirect)
  assert.equal(url.origin, origin)
  assert.equal(url.pathname, "/sifre-yenile")
  const flow = url.searchParams.get("flow")
  assert.ok(await canRecover(flow))
  return form({type:"recovery",flow,token_hash:"a".repeat(64)})
}

test("normal oturum kurtarma yetkisi vermez", async () => {
  const data = await request()
  state.browser.getUser = async () => ({data:{user}, error:null})
  assert.equal(await canRecover(data.get("flow")),false)
  assert.ok((await auth.resetPassword({}, data)).error)
  assert.ok(!state.verifyType)
})

test("yanlış akış, tarayıcı, süre, imza, tür ve parola reddi", async t => {
  const data = await request()
  const saved = jar.get(cookie)
  assert.ok(saved.options.httpOnly && saved.options.secure && saved.options.sameSite === "lax")
  for (const [key, value] of [["flow","b".repeat(64)],["type","email"],["token_hash","bad"],["password","weak"],["confirmPassword","wrong"]]) {
    const copy = form({...Object.fromEntries(data), [key]:value})
    assert.ok((await auth.resetPassword({},copy)).error)
  }
  jar.delete(cookie)
  assert.ok((await auth.resetPassword({},data)).error)
  jar.set(cookie,saved.value + "x",saved.options)
  assert.ok((await auth.resetPassword({},data)).error)
  jar.set(cookie,saved.value,saved.options)
  const later = Date.now()+901000
  t.mock.method(Date,"now",()=>later)
  assert.ok((await auth.resetPassword({},data)).error)
  assert.ok(!state.verifyType)
})

test("kullanılmış veya süresi geçmiş OTP parola değiştirmez", async () => {
  const data = await request()
  state.used = true
  assert.ok((await auth.resetPassword({},data)).error)
  assert.equal(state.verifyType,"recovery")
  assert.ok(!state.calls.includes("PUT /auth/v1/user"))
})

test("kurtarma kullanıcısı eşleşmiyorsa parola güncellenmez", async () => {
  const data = await request()
  state.target = {...user,email:"other@example.invalid"}
  assert.ok((await auth.resetPassword({},data)).error)
  assert.ok(!state.calls.includes("PUT /auth/v1/user"))
})

test("kurtarma bir kez günceller, tüm oturumları kapatmayı ister", async () => {
  const data = await request()
  const saved = jar.get(cookie)
  await assert.rejects(auth.resetPassword({},data), /redirect:\/giris-yap\?password=updated/)
  assert.equal(state.scope,"global")
  assert.equal(state.verifyType,"recovery")
  assert.ok(!jar.has(cookie))
  jar.set(cookie,saved.value,saved.options)
  assert.ok((await auth.resetPassword({},data)).error)
  assert.equal(state.calls.filter(c=>c === "PUT /auth/v1/user").length,1)
})

test("doğrulama GET kod tüketmez ve dış hedefi kullanmaz", async () => {
  for (const type of ["email","recovery"]) {
    const url = new URL(origin+"/auth/confirm?type="+type+"&token_hash="+"a".repeat(64)+"&next=https://other.invalid")
    const response = GET({nextUrl:url})
    const dest = new URL(response.headers.get("location"))
    assert.equal(dest.origin,origin)
    assert.equal(dest.pathname,type==="email"?"/e-posta-dogrula":"/giris-yap")
    assert.equal(response.headers.get("cache-control"),"private, no-store")
  }
  assert.deepEqual(state.calls,[])
})

test("sohbet JSON sınırı, origin ve ileti türü dış servisten önce kontrol edilir", async () => {
  for (const [body, source, code] of [["x".repeat(65537),origin,413],["{}",origin,400],["{}","https://other.invalid",403],['{"messages":[{"role":"system","content":"mock"}]}',origin,400]]) {
    const response = await POST(new Request(origin+"/api/chat",{method:"POST",headers:{origin:source,"content-type":"application/json"},body}))
    assert.equal(response.status,code)
  }
  assert.deepEqual(state.calls,[])
})

test("sohbet eşzamanlılık ve süreç bütçesi", () => {
  const slots = Array.from({length:4},()=>reserveChat())
  assert.equal(reserveChat(),null)
  slots.forEach(release=>release())
  for(let n=4;n<30;n++) reserveChat()()
  assert.equal(reserveChat(),null)
})

test("Siteverify süresi geçmiş ve tekrar kullanılan tokenları reddettiğinde yeni kota yok", async () => {
  state.kind = "resend"
  const first = await auth.resendVerification({}, form())
  assert.ok(first.success)
  state.captcha = false
  for (const token of ["primary", "expired"]) {
    assert.ok((await auth.resendVerification({},form({ turnstileToken: token }))).error)
  }
  assert.deepEqual(state.calls, ["captcha","rpc:resend","POST /auth/v1/resend","captcha","captcha"])
})

test("Siteverify bağlantı hatasında ve HMAC eksikken işlem güvenli durur", async t => {
  t.mock.method(console, "error", () => {})
  state.network = true
  assert.ok((await auth.register({},form())).error)
  state.network = false
  delete process.env.ROSVENA_RATE_LIMIT_HMAC_SECRET
  assert.ok((await auth.register({},form())).error)
  assert.deepEqual(state.calls, ["captcha","captcha"])
})

test("yeni istek önceki kurtarma akışını değiştirir, yinelenen form verisi reddedilir", async () => {
  const prior = await request()
  const current = await request()
  assert.ok((await auth.resetPassword({},prior)).error)
  current.append("type", "email")
  assert.ok((await auth.resetPassword({},current)).error)
  assert.ok(!state.verifyType)
})

test("şifre politikası bayt sınırını da uygular", async () => {
  const data = await request()
  const long = "Aa1" + "ş".repeat(36)
  data.set("password", long)
  data.set("confirmPassword", long)
  assert.ok((await auth.resetPassword({},data)).error)
  assert.equal(state.verifyType,undefined)
})

test("doğrulama POST mevcut tarayıcı oturumuna giriş yapmaz", async () => {
  jar.set("__Host-rosvena-confirm","a".repeat(64),{maxAge:600})
  await assert.rejects(auth.confirmEmail(),/redirect:\/giris-yap\?verification=confirmed/)
  assert.equal(state.verifyType,"email")
  assert.equal(state.scope,"local")
  assert.ok(!state.calls.includes("login"))
  await assert.rejects(auth.confirmEmail(),/redirect:\/giris-yap\?verification=failed/)
  assert.equal(state.calls.filter(v => v === "POST /auth/v1/verify").length,1)
})

test("başarılı giriş sabit hesaba yönlenir ve kurtarma izni silinir", async () => {
  await request()
  state.browser.signInWithPassword = async () => ({ data: { session: {},user },error:null })
  await assert.rejects(auth.login({},form({next:"https://other.invalid"})),/^Error: redirect:\/hesabim$/)
  assert.equal(jar.has(cookie),false)
})

test("başlıklar ve önbellek kısıtları yapılandırılmış", async () => {
  const {default:config} = await import("../next.config.mjs")
  const [common, sensitive] = await config.headers()
  const get = (rule,name) => rule.headers.find(v=>v.key===name)?.value
  assert.equal(get(common,"X-Frame-Options"),"DENY")
  assert.equal(get(common,"X-Content-Type-Options"),"nosniff")
  assert.match(get(common,"Content-Security-Policy-Report-Only"),/challenges.cloudflare.com/)
  assert.match(get(sensitive,"Cache-Control"),/no-store/)
  assert.match(get(sensitive,"X-Robots-Tag"),/noindex/)
})

test("istemci kaynaklarında sunucu değişkenleri yok", async () => {
  const { readdirSync } = await import("node:fs")
  let count = 0
  for (const dir of ["app","components","lib","hooks"]) {
    for (const file of readdirSync(dir,{recursive:true}).filter(f => /\.tsx?$/.test(f))) {
      const source = readFileSync(new URL("../"+dir+"/"+file,import.meta.url),"utf8")
      if (!/^\s*["']use client["']/.test(source)) continue
      count++
      assert.ok(!/SUPABASE_SECRET_KEY|TURNSTILE_SECRET_KEY|ROSVENA_RATE_LIMIT_HMAC_SECRET|OPENAI_API_KEY|lib\/supabase\/admin/.test(source))
    }
  }
  assert.ok(count > 0)
})

test("iki yardım formu ilk görünümde boş bağımsız alanlarla gönderime kapalı", () => {
  for (const kind of ["resend","recovery"]) {
    const html = renderToStaticMarkup(h(EmailRequestForm,{kind}))
    assert.ok(html.includes('name="emailCaptchaToken" value=""'))
    assert.ok(html.includes('name="turnstileToken" value=""'))
    assert.ok(/<button[^>]+disabled/.test(html))
    assert.ok(!html.includes(process.env.ROSVENA_RATE_LIMIT_HMAC_SECRET))
  }
})

test("hesap sorgusu yalnız doğrulanan kullanıcıyı ve izin verilen alanları seçer", async () => {
  state.browser.getUser = async () => ({data:{user}, error:null})
  const calls = []
  let firstName = "<script>"
  state.from = table => {
    calls.push(table)
    return {
      select(cols) { calls.push(cols); return this },
      eq(key, value) { calls.push(key,value); return this },
      async maybeSingle() { return { data: { first_name: firstName, last_name: "Test" }, error: null } },
    }
  }
  const markup = renderToStaticMarkup(await account({searchParams:{id:"other"}}))
  assert.deepEqual(calls,["profiles","first_name, last_name, phone","id",user.id])
  assert.ok(markup.includes("&lt;script&gt;"))
  // React form gönderimi için kendi betiğini ekler. Profil verisi betikleri değiştirmemeli.
  firstName = "Test"
  const control = renderToStaticMarkup(await account({}))
  const scripts = html => html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? []
  assert.deepEqual(scripts(markup), scripts(control))
})

test("biçimi doğru fakat hedefi değiştirilmiş kurtarma çerezi OTP öncesinde reddedilir", async () => {
  const data = await request()
  const saved = jar.get(cookie)
  const altered = saved.value.slice(0, -1) + (saved.value.endsWith("a") ? "b" : "a")
  jar.set(cookie, altered, saved.options)
  assert.equal(await canRecover(data.get("flow")), false)
  assert.ok((await auth.resetPassword({}, data)).error)
  assert.equal(state.verifyType, undefined)
})

test("aynı kurtarma kanıtıyla eş zamanlı iki POST tek doğrulama ve güncelleme yapar", async () => {
  const data = await request()
  const results = await Promise.allSettled([auth.resetPassword({}, data), auth.resetPassword({}, data)])
  assert.equal(results.filter(r => r.status === "rejected" && r.reason.message === "redirect:/giris-yap?password=updated").length, 1)
  assert.equal(results.filter(r => r.status === "fulfilled" && r.value.error).length, 1)
  assert.equal(state.calls.filter(v => v === "POST /auth/v1/verify").length, 1)
  assert.equal(state.calls.filter(v => v === "PUT /auth/v1/user").length, 1)
})

test("eş zamanlı aynı CAPTCHA yanıtı bir kez kota tüketir", async () => {
  state.kind = "resend"
  const results = await Promise.all([auth.resendVerification({}, form()), auth.resendVerification({}, form())])
  assert.equal(results.filter(r => r.success).length, 1)
  assert.equal(results.filter(r => r.error).length, 1)
  assert.deepEqual(state.calls, ["captcha", "rpc:resend", "POST /auth/v1/resend"])
})

test("farklı CAPTCHA istekleri birbirinin sonucunu veya kotasını paylaşmaz", async () => {
  state.kind = "resend"
  const results = await Promise.all(["a","b"].map(v =>
    auth.resendVerification({}, form({turnstileToken:v, emailCaptchaToken:v + "2"}))))
  assert.equal(results.filter(r => r.success).length, 2)
  assert.equal(state.calls.filter(v => v === "rpc:resend").length, 2)
})

test("yazılabilir oturumda çerez hatası gizlenmez, salt okunur kullanımda yazılmaz", async t => {
  state.ssr = options => options
  const writable = await serverClient({writeCookies:true})
  const readonly = await serverClient()
  assert.deepEqual(writable.cookieOptions, {secure:true, httpOnly:true, sameSite:"lax", path:"/"})
  const write = t.mock.method(jar, "set", () => { throw new Error("cookie failure") })
  const values = [{ name:"session", value:"fixture", options:{} }]
  readonly.cookies.setAll(values)
  assert.equal(write.mock.callCount(),0)
  assert.throws(() => writable.cookies.setAll(values), /cookie failure/)
})

test("proxy ardışık çerez gruplarını ve önbellek korumasını birlikte taşır", async () => {
  state.ssr = ({ cookies, cookieOptions }) => ({
    auth: { getUser: async () => {
      for (const name of ["sessionA", "sessionB"]) {
        cookies.setAll([{ name, value:"fixture", options:cookieOptions }], { Pragma:"no-cache", Expires:"0" })
      }
    }},
  })
  const response = await proxy(new NextRequest(origin + "/hesabim"))
  for (const name of ["sessionA", "sessionB"]) {
    const item = response.cookies.get(name)
    assert.ok(item.httpOnly && item.secure && item.sameSite === "lax")
  }
  assert.match(response.headers.get("cache-control"), /private.*no-store/)
  assert.equal(response.headers.get("pragma"),"no-cache")
  assert.equal(response.headers.get("expires"),"0")
})

test("mükerrer kimlik, onay ve parola alanları dış çağrıdan önce reddedilir", async () => {
  for (const [action, field] of [
    [auth.login, "password"], [auth.register,"termsAccepted"],
    [auth.register,"emailMarketing"], [auth.requestRecovery,"email"], [auth.resendVerification,"email"],
  ]) {
    const data = form()
    data.append(field,"first")
    data.append(field,"second")
    assert.ok((await action({},data)).error)
  }
  assert.deepEqual(state.calls, [])
})

test("tek başına URL parametresi giriş sayfasında başarı bildirimi göstermez", async () => {
  const render = async searchParams => renderToStaticMarkup(await loginPage({searchParams}))
  const forged = await render({password:"updated",verification:"confirmed"})
  assert.ok(!forged.includes('role="status"'))
  const data = await request()
  await assert.rejects(auth.resetPassword({}, data), /password=updated/)
  assert.ok((await render({password:"updated"})).includes("Şifreniz yenilendi"))
  assert.ok(!(await render({verification:"confirmed"})).includes('role="status"'))
  const notice = jar.get("__Host-rosvena-notice")
  assert.ok(notice.options.secure && notice.options.httpOnly && notice.options.maxAge === 60)
})

function panel(bolum, options = {}) {
  const calls = []
  state.browser.getUser = async () => ({ data: { user }, error: null })
  state.from = table => ({
    then(resolve) { resolve(options.addresses ?? { data: [] }) },
    select(fields) { calls.push([table, fields]); return this },
    eq(key, value) { calls.push([key, value]); return this },
    order(key, config) { calls.push([key, config]); return this },
    limit(count) { calls.push(count); return this },
    async maybeSingle() {
      if (table === "profiles") return options.profile ?? { data: { phone: "555" } }
      return options.preferences ?? { data: { email_marketing: true, sms_marketing: false } }
    },
  })
  return account({ searchParams: Promise.resolve({ bolum, id: "other" }) })
    .then(page => ({ html: renderToStaticMarkup(page), calls }))
}

test("iletişim tercihleri yalnız oturum sahibinin en son kaydını okur", async () => {
  const { html, calls } = await panel("iletisim")
  assert.deepEqual(calls, [
    ["profiles", "first_name, last_name, phone"], ["id", user.id],
    ["customer_consents", "email_marketing, sms_marketing"], ["user_id", user.id],
    ["created_at", { ascending: false }], 1,
  ])
  assert.match(html, /İzin verildi/)
  assert.match(html, /İzin verilmedi/)
})

test("eksik ve hatalı izinler ret olarak gösterilmez", async () => {
  for (const error of [null, { message: "private-error" }]) {
    const { html } = await panel("iletisim", { preferences: { data: null, error } })
    assert.match(html, error ? /alınamıyor/ : /kayıtlı bir iletişim/)
    assert.doesNotMatch(html, /İzin verilmedi|private-error/)
  }
})

test("profil hatasında yalnız doğrulanmış kullanıcı e-postası gösterilir", async () => {
  const { html } = await panel("profil", { profile: { data: null, error: { message: "private-error" } } })
  assert.ok(html.includes(user.email))
  assert.match(html, /Profil bilgileriniz şu anda alınamıyor/)
  assert.doesNotMatch(html, /private-error/)
})

test("geçersiz veya yinelenen bölüm profilde kalır", async () => {
  for (const key of ["https://other.invalid", ["iletisim", "profil"]]) {
    const { html, calls } = await panel(key)
    assert.equal(calls.length, 2)
    assert.match(html, /value="555"/)
    assert.doesNotMatch(html, /other\.invalid/)
  }
})

test("hesap menüsü boş durumları, favori listesini ve e-posta durumunu gösterir", async () => {
  for (const [key, expected] of [
    ["adresler", /Teslimat adreslerini/], ["siparisler", /href="\/urunler"/],
    ["favoriler", /href="\/favoriler"/], ["guvenlik", /Doğrulandı/],
  ]) {
    const { html } = await panel(key)
    assert.match(html, expected)
    assert.match(html, /Çıkış Yap/)
    assert.equal(html.match(/aria-current="page"/g)?.length, 1)
  }
})

const addressId = "00000000-0000-4000-8000-000000000021"
const delivery = {
  title: "Test", recipient: "Test Alıcı", phone: "0555 000 00 00",
  city: "Ankara", district: "Çankaya", neighborhood: "Örnek",
  street: "Örnek Sokak\nNo 12", postal_code: "06500",
}
function accountForm(values) {
  const request = new FormData()
  for (const [k,v] of Object.entries({ owner: user.id, ...values })) request.set(k,v)
  return request
}
function member() {
  state.browser.getUser = async () => ({ data: { user }, error: null })
  state.rpc = (name, args) => ({
    retry(flag) {
      state.calls.push([name, args, flag])
      return { data: state.allowed, error: null }
    },
  })
}

test("oturumsuz, farklı oturumlu ve yabancı kaynaklı adres yazımı engellenir", async () => {
  const input = accountForm({ action: "add", ...delivery })
  state.rpc = () => state.calls.push("rpc")
  assert.equal((await saveAccount(input)).ok, false)
  assert.deepEqual(state.calls, [])
  member()
  input.set("owner", addressId)
  assert.equal((await saveAccount(input)).ok, false)
  input.set("owner", user.id)
  state.origin = "https://other.invalid"
  assert.equal((await saveAccount(input)).ok, false)
  assert.deepEqual(state.calls, [])
})

test("profil güncelleme yalnız kendi kimliğine ve izinli üç alana yönelir", async () => {
  member()
  state.from = table => ({
    update(data) { state.calls.push(table,data); return this },
    eq(key,value) { state.calls.push(key,value); return this },
    select(field) { state.calls.push(field); return this },
    single() { return { data: { id: user.id } } },
  })
  const input = accountForm({ action: "profile", first_name: " Test ", last_name: "Üye",
    phone: delivery.phone, email: "other@example.invalid", id: addressId })
  assert.equal((await saveAccount(input)).ok,true)
  assert.deepEqual(state.calls, ["profiles",{ first_name:"Test", last_name:"Üye", phone:"+905550000000" },"id",user.id,"id"])
  assert.equal(state.refreshed,"/hesabim")
})

test("geçersiz profil, posta kodu, telefon, alıcı ve yinelenen alan yazılmaz", async () => {
  member()
  state.from = () => state.calls.push("profile")
  for (const override of [
    { action:"profile", first_name:"X", last_name:"Test" }, { postal_code:"34000" },
    { city:"Bilinmeyen" }, { phone:"123" }, { recipient:"Tek" }, { street:"Kısa" },
    { action:"delete", id:addressId }, { action:"edit", id:"invalid" },
    { action:"preference",channel:"email",allowed:"true" },
  ]) assert.equal((await saveAccount(accountForm({ action:"add", ...delivery, ...override }))).ok,false)
  const repeated = accountForm({ action:"add", ...delivery })
  repeated.append("phone",delivery.phone)
  assert.equal((await saveAccount(repeated)).ok,false)
  assert.deepEqual(state.calls,[])
})

test("adres ekleme, düzenleme, varsayılan seçim ve onaylı silme tek RPC kullanır", async () => {
  member()
  for (const action of ["add","edit","default","delete"]) {
    const input = accountForm({ action, ...delivery, id:addressId, user_id:addressId, is_default:"true", confirm:"yes" })
    assert.equal((await saveAccount(input)).ok,true)
    assert.deepEqual(state.calls.shift(),["change_customer_address",{
      p_action:action, p_id:action==="add"?null:addressId,
      p_fields:["add","edit"].includes(action)?{...delivery,phone:"+905550000000",street:"Örnek Sokak No 12"}:{},
    },false])
    assert.equal(state.calls.length,0)
  }
})

test("başka hesaba ait adres için RPC reddi başarı sayılmaz", async () => {
  member()
  state.allowed=false
  for (const action of ["edit","default","delete"]) {
    const response=await saveAccount(accountForm({ action, ...delivery, id:addressId, confirm:"yes" }))
    assert.equal(response.ok,false)
    assert.ok(!response.message.includes(addressId))
  }
  assert.equal(state.refreshed,undefined)
})

test("kampanya izni sadece seçilen kanalı taşır, sözleşme ve sahip alanlarını almaz", async () => {
  member()
  for (const channel of ["sms","email"]) {
    for (const allowed of ["yes","no"]) {
      const input=accountForm({ action:"preference", channel, allowed, terms_accepted:"false",user_id:addressId })
      assert.equal((await saveAccount(input)).ok,true)
      assert.deepEqual(state.calls.shift(),["record_campaign_choice",{p_channel:channel,p_allowed:allowed==="yes"},false])
    }
  }
})

test("adres listesi oturumla filtrelenir, bağlantı hatasında boş liste gösterilmez", async () => {
  const { html,calls }=await panel("adresler",{addresses:{data:[{...delivery,id:addressId,is_default:true}]}})
  assert.deepEqual(calls[3],["user_id",user.id])
  assert.match(html,/Varsayılan/)
  assert.match(html,/Düzenle/)
  assert.doesNotMatch(html,/Evet, adresi sil/)
  const failed=await panel("adresler",{addresses:{error:{message:"private-error"}}})
  assert.match(failed.html,/alınamıyor/)
  assert.doesNotMatch(failed.html,/Yeni Adres Ekle|private-error/)
})

function favoritesFixture(list = []) {
  const values = new Map([[storageKey, JSON.stringify(list)]])
  const accounts = new Map()
  const snapshots = []
  const fixture = { owner: null, offline: false, accounts, values, snapshots }
  const store = createFavoriteStore({
    owner: async () => fixture.owner,
    sync: async (owner, change) => {
      if (fixture.offline || owner !== fixture.owner) return null
      const ids = accounts.get(owner) ?? new Set()
      for (const id of change?.ids ?? []) {
        if (change.kind === "add") ids.add(id)
        else ids.delete(id)
      }
      accounts.set(owner, ids)
      return [...ids]
    },
    storage: () => ({ getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }),
    lock: task => task(),
    notify() {},
    publish(snapshot) { snapshots.push(snapshot) },
  })
  return Object.assign(fixture, { store, latest: () => snapshots.at(-1) })
}

test("misafir eski listeyi okur, geçersiz ve yinelenen kimlikleri ayıklar", async () => {
  const f = favoritesFixture(["demo-1","demo-1","unknown"])
  await f.store.load()
  assert.deepEqual(f.latest().ids, ["demo-1"])
  await f.store.toggle("demo-2")
  await f.store.toggle("demo-1")
  await f.store.load()
  assert.deepEqual(f.latest().ids, ["demo-2"])
  await f.store.clear()
  assert.deepEqual(f.latest().ids, [])
  assert.equal(f.accounts.size, 0)
})

test("misafir listesi hesapla birleşir, çıkış ve hesap değişiminde ayrılır", async () => {
  const f = favoritesFixture(["demo-1","demo-2"])
  f.owner = user.id
  f.accounts.set(user.id, new Set(["demo-2","demo-3"]))
  await f.store.load()
  await f.store.load()
  assert.deepEqual(f.latest().ids.sort(), ["demo-1","demo-2","demo-3"])
  assert.ok(!f.values.get(storageKey).includes("demo-"))
  f.owner = null
  await f.store.load()
  assert.deepEqual(f.latest().ids, [])
  f.owner = addressId
  await f.store.load()
  assert.deepEqual(f.latest().ids, [])
})

test("başarısız misafir aktarımı yalnız ilk hesaba ayrılır ve tekrar denenir", async () => {
  const f = favoritesFixture(["demo-1"])
  f.owner = user.id
  f.offline = true
  await f.store.load()
  assert.equal(f.latest().error, true)
  assert.ok(f.values.get(storageKey).includes("demo-1"))
  f.owner = addressId
  f.offline = false
  await f.store.load()
  assert.deepEqual(f.latest().ids, [])
  f.owner = user.id
  await f.store.load()
  assert.deepEqual(f.latest().ids, ["demo-1"])
  assert.ok(!f.values.get(storageKey).includes("demo-1"))
})

test("hızlı ardışık kalp işlemleri sırayla uygulanır ve silme hemen görünür", async () => {
  const f = favoritesFixture()
  f.owner = user.id
  await f.store.load()
  const jobs = [f.store.toggle("demo-1"), f.store.toggle("demo-2"), f.store.toggle("demo-1")]
  assert.deepEqual(f.latest().ids, ["demo-2"])
  await Promise.all(jobs)
  assert.deepEqual([...f.accounts.get(user.id)], ["demo-2"])
  await f.store.clear()
  assert.equal(f.accounts.get(user.id).size, 0)
})

test("eşitleme hatasında sıradaki işlemler başka kullanıcıya taşınmaz", async () => {
  const f = favoritesFixture()
  f.owner = user.id
  await f.store.load()
  f.offline = true
  await Promise.all([f.store.toggle("demo-1"), f.store.toggle("demo-2")])
  assert.equal(f.latest().error, true)
  f.offline = false
  f.owner = addressId
  await f.store.load()
  assert.deepEqual(f.latest().ids, [])
  f.owner = user.id
  await f.store.load()
  assert.deepEqual(f.latest().ids, ["demo-1", "demo-2"])
})

test("oturum değişiminden sonra gecikmiş eski yanıt listeyi dolduramaz", async () => {
  let release, started
  const gate = new Promise(resolve => { release = resolve })
  const waiting = new Promise(resolve => { started = resolve })
  let owner = user.id
  const seen = []
  const store = createFavoriteStore({
    owner: async () => owner,
    async sync(id) {
      if (id === user.id) { started(); await gate; return ["demo-1"] }
      return []
    },
    storage: () => ({ getItem: () => null }),
    publish: value => seen.push(value),
    lock: task => task(), notify() {},
  })
  const old = store.load()
  await waiting
  owner = addressId
  const next = store.load()
  release()
  await Promise.all([old,next])
  assert.ok(seen.every(snapshot => !snapshot.ids.length))
  assert.equal(seen.at(-1).owner, addressId)
})

test("misafir, başka kullanıcı, bilinmeyen ürün ve yabancı kaynak yazamaz", async () => {
  const op = { kind:"add", ids:["demo-1"] }
  state.from = () => state.calls.push("db")
  assert.equal(await favoriteOwner(), null)
  assert.equal(await syncFavorites(user.id,op), null)
  state.browser.getUser = async () => ({ data:{ user:null }, error:{ name:"NetworkError" } })
  assert.equal(await favoriteOwner(), false)
  member()
  assert.equal(await favoriteOwner(), user.id)
  assert.equal(await syncFavorites(addressId,op), null)
  assert.equal(await syncFavorites(user.id,{kind:"add",ids:["other"]}), null)
  state.origin = "https://other.invalid"
  assert.equal(await syncFavorites(user.id,op), null)
  assert.deepEqual(state.calls, [])
})

test("Supabase SDK favorileri mükerrer kayıtsız ekler ve yalnız hedef satırı siler", async () => {
  member()
  const { createClient } = await import("@supabase/supabase-js")
  const requests = []
  const client = createClient("https://db.invalid", "synthetic", {
    auth:{ persistSession:false, autoRefreshToken:false, detectSessionInUrl:false },
    global:{ fetch: async (input, init) => {
      const url = new URL(input)
      requests.push({url, init})
      if (init.method === "GET") return Response.json([{product_id:"demo-1"},{product_id:"unknown"}])
      return new Response(null,{status:204})
    } },
  })
  state.from = client.from.bind(client)
  assert.deepEqual(await syncFavorites(user.id,{ kind:"add",ids:["demo-1","demo-1"] }),["demo-1"])
  assert.deepEqual(JSON.parse(requests[0].init.body),[{user_id:user.id,catalog:"development",product_id:"demo-1"}])
  assert.match(new Headers(requests[0].init.headers).get("prefer"),/resolution=ignore-duplicates/)
  await syncFavorites(user.id,{kind:"remove",ids:["demo-2"]})
  const deletion = requests.find(r => r.init.method === "DELETE")
  assert.equal(deletion.url.searchParams.get("product_id"),"in.(demo-2)")
  for (const {url} of requests.slice(1)) {
    assert.equal(url.searchParams.get("user_id"),"eq."+user.id)
    assert.equal(url.searchParams.get("catalog"),"eq.development")
  }
})

test("yeniden açılan sayfa başarısız ekleme ve çıkarmayı yalnız doğru hesapta tekrarlar", async () => {
  const first = favoritesFixture()
  first.owner = user.id
  first.accounts.set(user.id,new Set(["demo-1"]))
  await first.store.load()
  first.offline = true
  await Promise.all([first.store.toggle("demo-1"), first.store.toggle("demo-2")])
  const next = favoritesFixture(JSON.parse(first.values.get(storageKey)))
  next.accounts.set(user.id,new Set(["demo-1"]))
  next.owner = addressId
  await next.store.load()
  assert.deepEqual(next.latest().ids, [])
  next.owner = user.id
  await next.store.load()
  assert.deepEqual(next.latest().ids, ["demo-2"])
  assert.ok(!next.values.get(storageKey).includes("demo-"))
})

test("iki sekme aynı misafir listesini bir kez sahiplenir ve cihazlar aynı hesaptan okur", async () => {
  const values = new Map([[storageKey,'["demo-1","demo-1"]']])
  const server = new Set()
  let lock = Promise.resolve()
  let added = 0
  function tab(owner) {
    const snapshots = []
    const store = createFavoriteStore({
      owner: async () => owner,
      storage: () => ({ getItem: key => values.get(key), setItem: (key,value) => values.set(key,value) }),
      lock: task => lock = lock.then(task),
      async sync(id, operation) {
        if (id !== user.id) return []
        if (operation?.kind === "add") {
          added++
          operation.ids.forEach(key => server.add(key))
        }
        return [...server]
      },
      publish: snapshot => snapshots.push(snapshot),
      notify() {},
    })
    return { store, latest: () => snapshots.at(-1) }
  }
  const a = tab(user.id), b = tab(addressId)
  await Promise.all([a.store.load(), b.store.load()])
  assert.equal(added, 1)
  assert.deepEqual(b.latest().ids, [])
  const other = favoritesFixture()
  other.owner = user.id
  other.accounts.set(user.id, server)
  await other.store.load()
  assert.deepEqual(other.latest().ids, a.latest().ids)
  await other.store.toggle("demo-2")
  await a.store.load()
  assert.deepEqual(a.latest().ids, ["demo-1","demo-2"])
})

test("Codespaces origin istisnasi yalniz guvenli gelistirme ortaminda calisir", async () => {
  process.env.CODESPACE_NAME = "rosvena-test"
  process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN = "app.github.dev"
  process.env.ROSVENA_SITE_URL = "https://rosvena-test-3000.app.github.dev"

  state.origin = "http://localhost:3000"
  state.forwarded = {
    "x-forwarded-host": "rosvena-test-3000.app.github.dev",
    "x-forwarded-proto": "https",
    "sec-fetch-site": "same-origin",
  }

  assert.equal(await trustedOrigin(), true)

  process.env.NODE_ENV = "production"
  assert.equal(await trustedOrigin(), false)
  process.env.NODE_ENV = "development"

  for (const [key, value] of [
    ["x-forwarded-host", "other.invalid"],
    ["x-forwarded-proto", "http"],
    ["sec-fetch-site", "cross-site"],
  ]) {
    const old = state.forwarded[key]
    state.forwarded[key] = value
    assert.equal(await trustedOrigin(), false)
    state.forwarded[key] = old
  }

  state.origin = "https://other.invalid"
  assert.equal(await trustedOrigin(), false)
})
