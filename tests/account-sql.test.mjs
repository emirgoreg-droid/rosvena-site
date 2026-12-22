import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { DatabaseSync } from "node:sqlite"

const sql = readFileSync(new URL("../supabase/migrations/20261222000100_customer_account.sql", import.meta.url), "utf8")

test("adres okuma RLS ile sınırlı, yazma oturum sahibi ve profil kilidi gerektirir", () => {
  assert.match(sql,/ENABLE ROW LEVEL SECURITY/)
  assert.match(sql,/USING \(user_id = \(SELECT auth.uid\(\)\)\)/)
  assert.doesNotMatch(sql,/GRANT [^;]*(INSERT|UPDATE|DELETE|ALL) ON public.customer_addresses/i)
  assert.equal(sql.match(/owner_id uuid := auth.uid\(\)/g)?.length,2)
  assert.equal(sql.match(/FROM public.profiles WHERE id\s*=\s*owner_id FOR UPDATE/g)?.length,2)
  assert.match(sql,/WHERE user_id = owner_id AND id = p_id FOR UPDATE;\s*IF NOT FOUND THEN RETURN false/)
  assert.match(sql,/INSERT INTO public.customer_consents/)
  assert.doesNotMatch(sql,/(UPDATE|DELETE FROM) public.customer_consents/)
})

// Yalnız taşınabilir SQL parçaları. PostgreSQL kilit ve RLS testi yerine geçmez.
test("kısmi indeks ve varsayılan değiştirme/silme sorguları müşteri sınırını korur", () => {
  const db=new DatabaseSync(":memory:")
  try {
    db.exec("CREATE TABLE customer_addresses(id TEXT PRIMARY KEY,user_id TEXT,created_at INT,is_default INT)")
    function fragment(pattern) {
      return sql.match(pattern)[0].replaceAll("public.","").replaceAll("owner_id","'a'").replaceAll("p_id","'second'")
    }
    db.exec(fragment(/CREATE UNIQUE INDEX customer_addresses_one_default[^;]+;/))
    const first=fragment(/NOT EXISTS \(\s*SELECT 1 FROM public.customer_addresses WHERE user_id = owner_id\s*\)/)
    for (const id of ["first","second","third"]) {
      db.prepare("INSERT INTO customer_addresses VALUES (?, 'a', ?, "+first+")").run(id,id==="third"?3:1)
    }
    db.exec("INSERT INTO customer_addresses VALUES ('other','b',1,true)")
    const defaults=()=>db.prepare("SELECT id FROM customer_addresses WHERE is_default ORDER BY user_id").all().map(row=>row.id)
    assert.deepEqual(defaults(),["first","other"])
    assert.throws(()=>db.exec("UPDATE customer_addresses SET is_default=true WHERE id='second'"),/UNIQUE/)
    db.exec(fragment(/UPDATE public.customer_addresses SET is_default=false[^;]+;\s*UPDATE [^;]+;/))
    assert.deepEqual(defaults(),["second","other"])
    db.exec(fragment(/DELETE FROM public.customer_addresses[^;]+;/))
    db.exec(fragment(/UPDATE public.customer_addresses SET is_default=true WHERE user_id=owner_id AND id=\([^;]+;/))
    assert.deepEqual(defaults(),["first","other"])
  } finally { db.close() }
})

test("favori anahtarı aynı hesap ve katalogda tekil, RLS üç işlemi de kapsar", () => {
  const source = readFileSync(new URL("../supabase/migrations/20261222000200_customer_favorites.sql", import.meta.url),"utf8")
  assert.match(source,/ENABLE ROW LEVEL SECURITY/)
  assert.match(source,/REVOKE ALL ON public.customer_favorites FROM PUBLIC, anon, authenticated/)
  for (const action of ["SELECT","DELETE","INSERT"]) {
    const clause = action === "INSERT" ? "WITH CHECK" : "USING"
    assert.ok(source.includes("FOR "+action+" TO authenticated\n  "+clause+" ((SELECT auth.uid()) = user_id)"))
  }
  const key = source.match(/PRIMARY KEY \([^)]+\)/)[0]
  const db = new DatabaseSync(":memory:")
  try {
    db.exec("CREATE TABLE favorites(user_id TEXT,catalog TEXT,product_id TEXT,"+key+")")
    const insert = db.prepare("INSERT INTO favorites VALUES (?,?,?)")
    insert.run("a","production","p")
    assert.throws(() => insert.run("a","production","p"), /UNIQUE/)
    insert.run("b","production","p")
    insert.run("a","development","p")
  } finally { db.close() }
})
