import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, writeFile, readFile, readdir, rm } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import vm from 'node:vm'
import { prepare, mount, redirectPage, verifyLegacy } from './reader-cutover.mjs'
const sha = (b) => createHash('sha256').update(b).digest('hex')
const canonical = 'https://fundlix.net/article/articles/new-topic'
const oldCommit = 'a'.repeat(40),
  brandCommit = 'b'.repeat(40),
  brandTree = 'd'.repeat(40)
const html = (url, body) =>
  '<html><head><link rel="canonical" href="' + url + '"></head><body>' + body + '</body></html>'
async function fixture(t) {
  // A synthetic fixture, not a live-domain or deploy assertion.
  const base = await mkdtemp(join(process.cwd(), 'reader-cutover-fixture-'))
  t.after(() => rm(base, { recursive: true, force: true }))
  const oldRoot = join(base, 'old'),
    brandRoot = join(base, 'brand/article'),
    snapshot = join(base, 'compat'),
    out = join(base, 'out')
  await mkdir(out)
  async function put(root, path, bytes) {
    const p = join(root, path)
    await mkdir(dirname(p), { recursive: true })
    await writeFile(p, bytes)
    return { htmlPath: path, htmlSha256: sha(bytes) }
  }
  const oldFiles = []
  oldFiles.push(
    await put(
      oldRoot,
      'articles/old-topic.html',
      html(
        'https://hpoenixf.com/fundlix-article/articles/new-topic',
        'old article body should never copy'
      )
    )
  )
  oldFiles.push(
    await put(
      oldRoot,
      'en/articles/new-topic.html',
      html('https://hpoenixf.com/fundlix-article/en/articles/new-topic', 'old translated article')
    )
  )
  oldFiles.push(
    await put(
      oldRoot,
      'visuals/demo/index.html',
      html('https://hpoenixf.com/fundlix-article/visuals/demo/index.html', 'old visual')
    )
  )
  await put(
    oldRoot,
    'reader-release.json',
    JSON.stringify({ sourceCommit: oldCommit, files: oldFiles })
  )
  await put(oldRoot, 'downloads/handbook.pdf', 'frozen pdf')
  await put(oldRoot, 'visuals/chart.svg', 'frozen SVG')
  await put(oldRoot, 'assets/figure.ABC.png', 'old hashed image')
  await put(oldRoot, 'visuals/reference.png', 'old hashed image')
  await put(oldRoot, 'downloads/workshop.mjs', 'export const sample = 1')
  await put(oldRoot, 'assets/app.js', 'do not copy compiled app')
  await put(oldRoot, 'feed.xml', 'obsolete article feed')
  await put(oldRoot, 'sitemap.xml', 'obsolete article sitemap')
  const brandFiles = []
  brandFiles.push(
    await put(brandRoot, 'articles/new-topic.html', html(canonical, 'new current article'))
  )
  brandFiles.push(
    await put(
      brandRoot,
      'en/articles/new-topic.html',
      html('https://fundlix.net/article/en/articles/new-topic', 'new translated article')
    )
  )
  brandFiles.push(
    await put(
      brandRoot,
      'visuals/demo/index.html',
      html('https://fundlix.net/article/visuals/demo/index.html', 'new visual')
    )
  )
  const brandReceipt = JSON.stringify({
    sourceCommit: brandCommit,
    sourceTree: brandTree,
    files: brandFiles,
  })
  await put(brandRoot, 'reader-release.json', brandReceipt)
  await put(
    join(base, 'brand'),
    'publication-receipt.json',
    JSON.stringify({
      profile: 'brand',
      article: {
        sourceCommit: brandCommit,
        sourceTree: brandTree,
        receiptSha256: sha(brandReceipt),
      },
    })
  )
  await put(out, 'blog.html', 'ordinary blog remains')
  await put(out, 'fundlix/index.html', 'original product remains')
  return { base, oldRoot, brandRoot, snapshot, out }
}
test('old direct, merged, bilingual and visual paths redirect straight to the verified brand; frozen resources only', async (t) => {
  const f = await fixture(t)
  const m = await prepare(f.oldRoot, f.brandRoot, f.snapshot, brandCommit)
  assert.equal(m.redirects.length, 3)
  assert.equal(m.assets.length, 5)
  assert.equal((await readdir(join(f.snapshot, 'assets'))).length, 4)
  await mount(f.snapshot, f.out)
  const verified = await verifyLegacy(f.snapshot, {
    all: true,
    maxWait: 0,
    fetcher: async (url) => {
      const path = decodeURIComponent(new URL(url).pathname).slice(1)
      const actual =
        path.startsWith('fundlix-article/visuals/') ||
        path.startsWith('eff-agent-article/visuals/') ||
        /\.[a-z]+$/i.test(path)
          ? path
          : path + '.html'
      const bytes = await readFile(join(f.out, actual))
      return { status: 200, arrayBuffer: async () => bytes }
    },
  })
  assert.deepEqual(verified, { routes: 6, assets: 10 })

  for (const prefix of ['fundlix-article', 'eff-agent-article']) {
    const root = join(f.out, prefix)
    for (const [from, to] of [
      ['articles/old-topic.html', canonical],
      ['en/articles/new-topic.html', 'https://fundlix.net/article/en/articles/new-topic'],
      ['visuals/demo/index.html', 'https://fundlix.net/article/visuals/demo/index.html'],
    ]) {
      const page = await readFile(join(root, from), 'utf8')
      assert.ok(page.includes('noindex,follow'))
      assert.ok(page.includes('rel="canonical" href="' + to + '"'))
      assert.ok(page.includes('<noscript><meta http-equiv="refresh" content="0;url=' + to))
      const script = page.match(/<script>(.*?)<\/script>/)[1]
      let moved
      vm.runInNewContext(script, {
        location: {
          search: '?source=old%20link&n=1',
          hash: '#section',
          replace: (v) => {
            moved = v
          },
        },
      })
      assert.equal(moved, to + '?source=old%20link&n=1#section')
      assert.ok(!page.includes('old article body'))
    }
    assert.equal(await readFile(join(root, 'downloads/handbook.pdf'), 'utf8'), 'frozen pdf')
    assert.equal(await readFile(join(root, 'visuals/chart.svg'), 'utf8'), 'frozen SVG')
    assert.equal(await readFile(join(root, 'assets/figure.ABC.png'), 'utf8'), 'old hashed image')
    assert.equal(await readFile(join(root, 'visuals/reference.png'), 'utf8'), 'old hashed image')
    assert.equal(
      await readFile(join(root, 'downloads/workshop.mjs'), 'utf8'),
      'export const sample = 1'
    )
    await assert.rejects(readFile(join(root, 'assets/app.js')))
    assert.ok(
      (await readFile(join(root, 'feed.xml'), 'utf8')).includes(
        'https://fundlix.net/article/feed.xml'
      )
    )
    assert.ok(
      (await readFile(join(root, 'en/feed.xml'), 'utf8')).includes(
        'https://fundlix.net/article/en/feed.xml'
      )
    )
    assert.doesNotMatch(await readFile(join(root, 'sitemap.xml'), 'utf8'), /<loc>/)
    assert.equal(JSON.parse(await readFile(join(root, 'reader-release.json'))).status, 'moved')
  }
  assert.equal(await readFile(join(f.out, 'blog.html'), 'utf8'), 'ordinary blog remains')
  assert.equal(
    await readFile(join(f.out, 'fundlix/index.html'), 'utf8'),
    'original product remains'
  )
})
test('gate missing target or mismatched source/receipt before writing compatibility snapshot', async (t) => {
  const f = await fixture(t)
  await assert.rejects(prepare(f.oldRoot, f.brandRoot, f.snapshot, 'c'.repeat(40)))
  await writeFile(join(f.oldRoot, 'articles/unmapped.html'), '<html>unmapped old route</html>')
  await assert.rejects(prepare(f.oldRoot, f.brandRoot, f.snapshot, brandCommit), /No brand target/)
  await assert.rejects(readFile(join(f.snapshot, 'manifest.json')))
  await writeFile(join(f.brandRoot, 'articles/new-topic.html'), 'corrupted content')
  await assert.rejects(
    prepare(f.oldRoot, f.brandRoot, f.snapshot, brandCommit),
    /Brand publisher receipt mismatch/
  )
})
test('root redirect and canonical only permit brand domain', () => {
  assert.throws(() => redirectPage('https://example.com/', 'https://example.com/'))
  assert.match(redirectPage('https://fundlix.net/article/'), /https:\/\/fundlix.net\/article\//)
})
