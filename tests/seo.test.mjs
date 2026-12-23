// Run after pnpm build with node --test tests/seo.test.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const artifact = path => read('.next/server/app/' + path).toString()
const home = artifact('index.html')
const root = 'https://rosvena.com'

test('Canonical, Open Graph and Turkish brand graph agree', () => {
  for (const [page, url] of [[home, root + '/'], [artifact('kategoriler.html'), root + '/kategoriler']]) {
    const canonical = page.match(/rel="canonical" href="([^"]+)"/)[1]
    const og = page.match(/property="og:url" content="([^"]+)"/)[1]
    assert.equal(new URL(canonical).href, url)
    assert.equal(new URL(og).href, url)
    assert.match(page, /property="og:locale" content="tr_TR"/)
  }
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])['@graph']
  const org = graph.find(item => item['@type'] === 'Organization')
  const site = graph.find(item => item['@type'] === 'WebSite')
  assert.equal(org.name, 'ROSVENA')
  assert.equal(site.publisher['@id'], org['@id'])
  assert.equal(site.inLanguage, 'tr-TR')
})

test('Declared square PNGs and fallback ICO exist', () => {
  for (const size of [32, 48, 96, 180, 192, 512]) {
    const path = '/rosvena-r-' + size + '.png'
    const png = read('public' + path)
    assert.ok(home.includes('href="' + path + '"'))
    assert.equal(png.readUInt32BE(16), size)
    assert.equal(png.readUInt32BE(20), size)
  }
  assert.equal(read('public/favicon.ico').readUInt16LE(4), 3)
})

test('Sitemap contains only published public pages', () => {
  const urls = [...artifact('sitemap.xml.body').matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
  assert.deepEqual(urls, [root + '/', root + '/kategoriler'])
  assert.ok(artifact('robots.txt.body').includes('Sitemap: ' + root + '/sitemap.xml'))
})
