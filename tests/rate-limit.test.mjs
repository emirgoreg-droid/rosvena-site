import assert from "node:assert/strict"
import { subtle } from "node:crypto"
import { registerHooks } from "node:module"
import { beforeEach, afterEach, test } from "node:test"

// Node test sürecinde Next.js'in sunucu tarafındaki işaretleyicisini kullan.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === "server-only"
      ? "next/dist/compiled/server-only/empty.js"
      : specifier, context)
  },
})
const { createRateLimitSubjectHash: hash } = await import("../lib/security/rate-limit.ts")
hooks.deregister()

const name = "ROSVENA_RATE_LIMIT_HMAC_SECRET"
const fixture = Buffer.from(Array.from({ length: 32 }, (_, i) => i))
const email = "test@example.invalid"
beforeEach(() => { process.env[name] = fixture.toString("hex") })
afterEach(() => { delete process.env[name] })

test("Web Crypto HMAC-SHA-256 ile uyumlu küçük harfli 64 hane", async () => {
  const key = await subtle.importKey("raw", fixture, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
  const message = JSON.stringify(["rosvena:rate-limit:v1", "login", "email", email])
  const expected = await subtle.sign("HMAC", key, Buffer.from(message))
  const result = hash("login", "email", email)
  assert.ok(/^[a-f0-9]{64}$/.test(result))
  assert.ok(result === Buffer.from(expected).toString("hex"))
})

test("e-posta boşlukları ve harf büyüklüğü normalleştirilir", () => {
  assert.ok(hash("login", "email", "  TEST@Example.Invalid ") === hash("login", "email", email))
})

test("dört işlem ve farklı hedefler ayrılır", () => {
  const values = ["login", "register", "resend", "recovery"].map(a => hash(a, "email", email))
  values.push(hash("login", "email", "other@example.invalid"), hash("login", "ip", "192.0.2.1"))
  assert.equal(new Set(values).size, 6)
})

test("eşdeğer IPv6 adresleri aynı sonucu verir", () => {
  assert.ok(hash("login", "ip", "2001:0DB8:0:0:0:0:0:1") === hash("login", "ip", "2001:db8::1"))
})

test("geçersiz işlem, tür, e-posta ve IP reddedilir", () => {
  for (const args of [
    ["other", "email", email], ["login", "other", email], [null, "email", email],
    ["login", "ip", email], ["login", "ip", "192.0.2.1, 192.0.2.2"],
    ["login", "ip", "fe80::1%eth0"], ["login", "email", "192.0.2.1"],
    ...[null, 1, {}, "", " ", "test@", email + "\n", "a".repeat(250) + "@example.invalid"]
      .map(value => ["login", "email", value]),
  ]) {
    assert.throws(() => hash(...args), /^Error: Geçersiz istek sınırı (işlemi|tanımlayıcısı)\.$/)
  }
})

test("eksik ve geçersiz anahtarda sonuç üretilmez", () => {
  delete process.env[name]
  const reject = () => assert.throws(() => hash("login", "email", email),
    /^Error: İstek sınırı anahtarı yapılandırması geçersiz\.$/)
  reject()
  for (const invalid of ["", "a".repeat(63), "b".repeat(65), "z".repeat(64), "00".repeat(32), "ab".repeat(32)]) {
    process.env[name] = invalid
    reject()
  }
})

test("anahtar değişince tanımlayıcı değişir", () => {
  const first = hash("login", "email", email)
  process.env[name] = Buffer.from(fixture).reverse().toString("hex")
  assert.ok(first !== hash("login", "email", email))
})
