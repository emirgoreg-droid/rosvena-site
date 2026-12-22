import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { test, beforeEach, afterEach } from "node:test"

const hooks = registerHooks({
  resolve(id, context, next) {
    if (id === "server-only") return next("next/dist/compiled/server-only/empty.js", context)
    if (id.startsWith("@/lib/")) return next(new URL("../" + id.slice(2) + ".ts", import.meta.url).href, context)
    return next(id, context)
  },
})
const { consumeAuthRateLimit: consume } = await import("../lib/security/consume-auth-rate-limit.ts")
const { createRateLimitSubjectHash: hash } = await import("../lib/security/rate-limit.ts")
hooks.deregister()

const email = "test@example.invalid"
const originalFetch = globalThis.fetch
const originalEnv = process.env
let calls, respond
beforeEach(() => {
  process.env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://mock.invalid",
    SUPABASE_SECRET_KEY: "synthetic-only",
    ROSVENA_RATE_LIMIT_HMAC_SECRET: "0123456789abcdef".repeat(4),
  }
  calls = []
  respond = () => Response.json(true)
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    return respond()
  }
})
afterEach(() => {
  globalThis.fetch = originalFetch
  process.env = originalEnv
})

for (const action of ["login", "register", "resend", "recovery"]) {
  test(action + " için tek POST ve yalnızca beklenen iki parametre", async () => {
    assert.equal(await consume(action, " TEST@Example.Invalid "), true)
    assert.equal(calls.length, 1)
    const { url, init } = calls[0]
    assert.equal(url, "https://mock.invalid/rest/v1/rpc/consume_auth_rate_limit")
    assert.equal(init.method, "POST")
    assert.equal(new Headers(init.headers).get("content-profile"), "public")
    const params = JSON.parse(init.body)
    assert.deepEqual(Object.keys(params).sort(), ["p_action", "p_subject_hash"])
    assert.equal(params.p_action, action)
    assert.ok(params.p_subject_hash === hash(action, "email", email))
  })
}

test("yalnızca kesin true kabul edilir", async () => {
  for (const data of [false, null, 1, "true", [true], { data: true }]) {
    respond = () => Response.json(data)
    assert.equal(await consume("login", email), false)
  }
  assert.equal(calls.length, 6)
})

test("HTTP, bozuk yanıt ve ağ hatalarında tekrar yok", async () => {
  for (const reply of [
    () => Response.json({ message: "mock" }, { status: 503 }),
    () => Response.json({ message: "mock" }, { status: 429 }),
    () => new Response(null, { status: 204 }),
    () => new Response("{"),
    () => { throw new TypeError("fetch failed") },
  ]) {
    respond = reply
    const count = calls.length
    assert.equal(await consume("login", email), false)
    assert.equal(calls.length, count + 1)
  }
})

test("geçersiz işlem ve e-posta için çağrı yapılmaz", async () => {
  assert.equal(await consume("unknown", email), false)
  assert.equal(await consume("register", "192.0.2.1"), false)
  assert.equal(await consume("login", null), false)
  assert.equal(calls.length, 0)
})

test("eksik yapılandırmada çağrı yapılmaz", async () => {
  for (const key of ["SUPABASE_SECRET_KEY", "ROSVENA_RATE_LIMIT_HMAC_SECRET", "NEXT_PUBLIC_SUPABASE_URL"]) {
    const saved = process.env[key]
    delete process.env[key]
    assert.equal(await consume("login", email), false)
    process.env[key] = saved
  }
  assert.equal(calls.length, 0)
})

test("yanıtsız istekte süre dolunca iptal ve ret", { timeout: 8000 }, async () => {
  respond = () => new Promise(() => {})
  assert.equal(await consume("login", email), false)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.signal.aborted, true)
})
