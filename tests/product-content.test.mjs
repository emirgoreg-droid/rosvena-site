import { test } from "node:test"
import assert from "node:assert/strict"
import { matchesStock } from "../lib/stock-filter.ts"

test("Turkish name, ASCII SKU and reserved stock filters",()=>{
  const row={name:"İpek",sku:"IS-1",stock:5,reserved:3,threshold:2}
  assert.ok(matchesStock(row,"ipek","low"))
  assert.ok(matchesStock(row,"is-1","low"))
  assert.ok(!matchesStock({...row,threshold:null},"","low"))
  assert.ok(!matchesStock({...row,reserved:5},"","low"))
  assert.ok(matchesStock({...row,reserved:5},"","empty"))
})

import { contentSchema, formContent } from "../lib/product-content.ts"
import { readFileSync } from "node:fs"

test("Kategori, uzunluk, tekrar ve sıralama kontrolü",()=>{
  const form=new FormData()
  form.set("content.features"," A\r\n\n B ")
  form.set("content.material"," ")
  form.set("stock","90")
  assert.deepEqual(formContent(form),{features:["A","B"]})
  const schema=contentSchema("duzenleyiciler")
  assert.ok(schema.safeParse({sections:"2"}).success)
  for(const bad of [{sections:"0"},{sections:"2.5"},{volume:"2"},{stock:1},{features:["a"," a"]},
    {material:"x".repeat(201)},{features:Array.from({length:13},(_,i)=>String(i))}])
    assert.equal(schema.safeParse(bad).success,false)
})

test("Migration retains permissions and audit behind the existing wrapper",()=>{
  const sql=readFileSync(new URL("../supabase/migrations/20261223000200_product_content.sql",import.meta.url),"utf8")
  for(const part of ["CHECK (private.valid_product_content(category_slug,content))","'products'=ANY(rights)",
    "INSERT INTO private.staff_audit","REVOKE ALL ON FUNCTION private.staff_write","GRANT SELECT(content)"])
    assert.ok(sql.includes(part))
  assert.doesNotMatch(sql,/DISABLE ROW LEVEL SECURITY|GRANT (UPDATE|INSERT)|FUNCTION public.staff_write/i)
})
