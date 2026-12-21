import { buildRedirects } from '../reader-src/scripts/build-legacy-redirects.mjs'
import { cp, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const current = 'out/fundlix-article'
const legacy = 'out/eff-agent-article'
const count = await buildRedirects(current, legacy)
assert.ok(count > 0)
// Static Pages cannot redirect requests made by feed readers and PDF viewers.
await cp(current, legacy, {
  recursive: true,
  filter: (path) => !path.endsWith('.html') && !path.endsWith('/.nojekyll'),
})
for (const path of [
  'index.html',
  'en/index.html',
  'catalog.html',
  'articles/022-agent-entry-from-intent-to-direct-research.html',
]) {
  const page = await readFile(legacy + '/' + path, 'utf8')
  assert.ok(page.includes('https://hpoenixf.com/fundlix-article/'))
  assert.ok(page.includes('location.search+location.hash'))
  assert.ok(page.includes('noindex,follow'))
}
for (const path of ['feed.xml', 'en/feed.xml', 'sitemap.xml', 'reader-release.json']) {
  assert.deepEqual(await readFile(legacy + '/' + path), await readFile(current + '/' + path))
}
