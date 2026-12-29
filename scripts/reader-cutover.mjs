import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const brand = 'https://fundlix.net/article/'
const old = 'https://hpoenixf.com/fundlix-article/'
const oldBases = ['fundlix-article', 'eff-agent-article']
const digest = (b) => createHash('sha256').update(b).digest('hex')
const hex = /^[a-f0-9]{40}$/
const safe = (p) => {
  assert.ok(
    !p.includes('\\') && p.split('/').every((s) => s && s !== '.' && s !== '..'),
    'Unsafe path: ' + p
  )
  assert.ok(
    !/[%?#<>"']/.test(p) && [...p].every((c) => c.charCodeAt(0) >= 32),
    'Unsafe route characters: ' + p
  )
  return p
}
const targetUrl = (path) => brand + path.split('/').map(encodeURIComponent).join('/')
const route = (path) =>
  path.startsWith('visuals/') ? path : path.replace(/\.html$/, '').replace(/(^|\/)index$/, '$1')
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export function redirectPage(target, canonical = target) {
  for (const url of [target, canonical])
    assert.ok(url.startsWith(brand), 'Unexpected redirect origin')
  return (
    '<!doctype html>\n<html><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Moved to Fundlix</title><link rel="canonical" href="' +
    escape(canonical) +
    '"><script>location.replace(' +
    JSON.stringify(target).replaceAll('<', '\\u003c') +
    '+location.search+location.hash)</script><noscript><meta http-equiv="refresh" content="0;url=' +
    escape(target) +
    '"></noscript></head><body><p>继续阅读 / Continue reading: <a href="' +
    escape(target) +
    '">Fundlix</a></p></body></html>\n'
  )
}
async function files(root, dir = root) {
  const result = []
  for (const x of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, x.name)
    if (x.isDirectory()) result.push(...(await files(root, p)))
    else if (x.isFile()) result.push(safe(relative(root, p).split(sep).join('/')))
    else throw Error('Unexpected symlink or special file: ' + p)
  }
  return result.sort()
}
async function exists(path) {
  try {
    return (await stat(path)).isFile()
  } catch (e) {
    if (e.code === 'ENOENT') return false
    throw e
  }
}
const canonical = (html) =>
  /<link\b[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["'][^>]*>/i.exec(html)?.[1]
const keptResource = (p) =>
  /\.(?:pdf|svg|png|jpe?g|gif|webp|avif|ico)$/i.test(p) ||
  /^(downloads|visuals|diagrams|generated\/mermaid)\/.+\.(?:json|csv|txt|md)$/i.test(p) ||
  /^downloads\/.+\.mjs$/i.test(p)

async function matchingBrandPath(oldRoot, brandRoot, path, isFullEdition) {
  const observed = canonical(await readFile(join(oldRoot, path), 'utf8'))
  let canonicalPath
  if (observed?.startsWith(old)) {
    const p = observed.slice(old.length)
    canonicalPath = safe(
      !p || p.endsWith('/') ? p + 'index.html' : p.endsWith('.html') ? p : p + '.html'
    )
  }
  // A retired stub should skip the brand's second compatibility stub. Keep
  // actual historical full editions (recorded in the old reader receipt).
  if (
    !isFullEdition &&
    canonicalPath &&
    canonicalPath !== path &&
    (await exists(join(brandRoot, canonicalPath)))
  )
    return canonicalPath
  if (await exists(join(brandRoot, path))) return path
  if (canonicalPath && (await exists(join(brandRoot, canonicalPath)))) return canonicalPath
  throw Error('No brand target for a real old page: ' + path)
}

// A one-time operation, NOT called by ordinary blog builds. The caller must
// provide artifacts of the existing live old publisher and the newly qualified
// brand publisher. The expected brand commit is independently chosen after review.
export async function prepare(oldRoot, brandRoot, snapshot, expectedCommit) {
  oldRoot = resolve(oldRoot)
  brandRoot = resolve(brandRoot)
  snapshot = resolve(snapshot)
  assert.match(expectedCommit, hex)
  const oldReceipt = JSON.parse(await readFile(join(oldRoot, 'reader-release.json'), 'utf8'))
  assert.match(oldReceipt.sourceCommit, hex)
  assert.ok(oldReceipt.files.length > 0, 'Missing old publisher evidence')
  for (const f of [
    ...oldReceipt.files,
    ...(oldReceipt.homepages ?? []),
    ...(oldReceipt.topics ?? []),
  ]) {
    assert.equal(
      digest(await readFile(join(oldRoot, safe(f.htmlPath)))),
      f.htmlSha256,
      'Old publisher receipt mismatch'
    )
  }
  const brandReceiptBytes = await readFile(join(brandRoot, 'reader-release.json'))
  const brandReceipt = JSON.parse(brandReceiptBytes)
  const brandPub = JSON.parse(
    await readFile(join(brandRoot, '../publication-receipt.json'), 'utf8')
  )
  assert.equal(brandPub.profile, 'brand')
  assert.equal(brandPub.article.sourceCommit, expectedCommit)
  assert.equal(brandReceipt.sourceCommit, expectedCommit)
  assert.match(brandReceipt.sourceTree, hex)
  assert.equal(brandPub.article.sourceTree, brandReceipt.sourceTree)
  assert.equal(brandPub.article.receiptSha256, digest(brandReceiptBytes))
  for (const f of [
    ...brandReceipt.files,
    ...(brandReceipt.homepages ?? []),
    ...(brandReceipt.topics ?? []),
  ]) {
    assert.equal(
      digest(await readFile(join(brandRoot, safe(f.htmlPath)))),
      f.htmlSha256,
      'Brand publisher receipt mismatch'
    )
  }
  const oldFiles = await files(oldRoot)
  const redirects = []
  for (const path of oldFiles.filter((p) => p.endsWith('.html') && p !== '404.html')) {
    const dest = await matchingBrandPath(
      oldRoot,
      brandRoot,
      path,
      oldReceipt.files.some((x) => x.htmlPath === path)
    )
    const target = targetUrl(route(dest))
    // Keep historical/deep route identity for the click; index only the canonical
    // identity of that brand page when it explicitly declares one.
    const observed = canonical(await readFile(join(brandRoot, dest), 'utf8'))
    const canon = observed?.startsWith(brand) ? observed : target
    redirects.push({ path, target, canonical: canon })
  }
  assert.ok(redirects.length > 0, 'No old reader routes')
  await mkdir(snapshot, { recursive: false })
  const assets = []
  for (const path of oldFiles.filter(keptResource)) {
    const bytes = await readFile(join(oldRoot, path)),
      sha256 = digest(bytes),
      dest = join(snapshot, 'assets', sha256)
    await mkdir(dirname(dest), { recursive: true })
    if (!(await exists(dest))) await writeFile(dest, bytes, { flag: 'wx' })
    assets.push({ path, sha256 })
  }
  const manifest = {
    schemaVersion: 1,
    oldSourceCommit: oldReceipt.sourceCommit,
    brandSourceCommit: expectedCommit,
    brandReceiptSha256: digest(brandReceiptBytes),
    redirects,
    assets,
  }
  await writeFile(join(snapshot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', {
    flag: 'wx',
  })
  return manifest
}
export function migrationFeed(english = false) {
  const feed = brand + (english ? 'en/' : '') + 'feed.xml'
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Fundlix Articles moved</title><link>' +
    feed +
    '</link><description>文章已迁移；subscribe to the new feed.</description><atom:link rel="self" type="application/rss+xml" href="' +
    feed +
    '"/></channel></rss>\n'
  )
}

export async function mount(snapshot, out) {
  const m = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'))
  assert.equal(m.schemaVersion, 1)
  assert.match(m.oldSourceCommit, hex)
  assert.match(m.brandSourceCommit, hex)
  assert.ok(m.redirects.length > 0)
  for (const base of oldBases) {
    const root = join(out, base)
    await mkdir(root, { recursive: false })
    for (const r of m.redirects) {
      const path = safe(r.path)
      assert.ok(path.endsWith('.html'))
      await mkdir(dirname(join(root, path)), { recursive: true })
      await writeFile(join(root, path), redirectPage(r.target, r.canonical), { flag: 'wx' })
    }
    for (const a of m.assets) {
      const p = safe(a.path)
      assert.ok(keptResource(p))
      assert.match(a.sha256, /^[a-f0-9]{64}$/)
      const src = join(snapshot, 'assets', a.sha256)
      assert.equal(digest(await readFile(src)), a.sha256, 'Frozen resource changed: ' + p)
      await mkdir(dirname(join(root, p)), { recursive: true })
      await cp(src, join(root, p), { force: false, errorOnExist: true })
    }
    await mkdir(join(root, 'en'), { recursive: true })
    await writeFile(join(root, 'feed.xml'), migrationFeed(), { flag: 'wx' })
    await writeFile(join(root, 'en/feed.xml'), migrationFeed(true), { flag: 'wx' })
    await writeFile(
      join(root, 'sitemap.xml'),
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>\n',
      { flag: 'wx' }
    )
    await writeFile(
      join(root, 'reader-release.json'),
      JSON.stringify({
        schemaVersion: 1,
        status: 'moved',
        currentReceipt: brand + 'reader-release.json',
      }) + '\n',
      { flag: 'wx' }
    )
  }
}
// Normal blog CI only reads a small representative set. The one-time migration
// may use --all after publication for complete historical-route readback.
export async function verifyLegacy(
  snapshot,
  { fetcher = fetch, all = false, maxWait = 90000 } = {}
) {
  const manifest = JSON.parse(await readFile(join(snapshot, 'manifest.json'), 'utf8'))
  const samplePaths = [
    'index.html',
    'en/index.html',
    'articles/agent-in-15-minutes.html',
    'en/articles/agent-in-15-minutes.html',
  ]
  const rows = all
    ? manifest.redirects
    : manifest.redirects.filter((r) => samplePaths.includes(r.path))
  if (!all) assert.equal(rows.length, samplePaths.length, 'Missing legacy smoke routes')
  const resources = all
    ? manifest.assets
    : [
        manifest.assets.find((a) => a.path.endsWith('.pdf')),
        manifest.assets.find((a) => a.path.endsWith('.svg')),
      ].filter(Boolean)
  async function get(url) {
    const res = await fetcher(url, {
      redirect: 'error',
      headers: { 'cache-control': 'no-cache' },
      signal: AbortSignal.timeout(15000),
    })
    assert.equal(res.status, 200, 'Legacy readback failed: ' + url)
    return Buffer.from(await res.arrayBuffer())
  }
  const deadline = Date.now() + maxWait
  for (;;) {
    try {
      for (const base of oldBases) {
        const origin = 'https://hpoenixf.com/' + base + '/'
        for (const r of rows) {
          const url = origin + route(safe(r.path)).split('/').map(encodeURIComponent).join('/')
          assert.equal(
            digest(await get(url)),
            digest(Buffer.from(redirectPage(r.target, r.canonical))),
            'Stale legacy redirect: ' + url
          )
        }
        for (const a of resources) {
          const url = origin + safe(a.path).split('/').map(encodeURIComponent).join('/')
          assert.equal(digest(await get(url)), a.sha256, 'Stale legacy asset: ' + url)
        }
      }
      return { routes: rows.length * oldBases.length, assets: resources.length * oldBases.length }
    } catch (error) {
      if (Date.now() >= deadline) throw error
      console.log('Waiting for legacy static Pages: ' + error.message)
      await new Promise((done) =>
        setTimeout(done, Math.min(5000, Math.max(0, deadline - Date.now())))
      )
    }
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [mode, ...args] = process.argv.slice(2)
  if (mode === 'prepare' && args.length === 4) await prepare(...args)
  else if (mode === 'mount' && args.length === 2) await mount(...args)
  else if (mode === 'verify' && (args.length === 1 || args[1] === '--all'))
    console.log(await verifyLegacy(args[0], { all: args[1] === '--all' }))
  else
    throw Error(
      'Usage: reader-cutover.mjs prepare <old-live-artifact-root> <brand-artifact-article-root> <snapshot> <reviewed-brand-article-sha> | mount <snapshot> <blog-out> | verify <snapshot> [--all]'
    )
}
