import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const v1Files = ['docs.css', 'index.html', 'zh-CN/index.html']
const pages = [
  'index.html',
  'product/index.html',
  'reading/index.html',
  'roadmap/index.html',
  'try/index.html',
]
const v2Files = [
  ...pages,
  ...pages.map((name) => 'zh-CN/' + name),
  'assets/fundlix-logo.svg',
  'assets/xiaoling.png',
  'docs.css',
  'sitemap.xml',
].sort()
const v3Files = [...v2Files, 'overview.txt', 'zh-CN/overview.txt'].sort()
const v4Files = [
  ...v3Files,
  ...['data', 'eval', 'suite'].flatMap((route) => [
    route + '/index.html',
    'zh-CN/' + route + '/index.html',
  ]),
].sort()
const v5Files = [...v4Files, 'analytics.js'].sort()
const v6Files = [...v5Files, 'llms.txt', 'local-address.js'].sort()
const mimeByExtension = {
  css: 'text/css',
  html: 'text/html',
  png: 'image/png',
  svg: 'image/svg+xml',
  txt: 'text/plain',
}

const mountPath = 'fundlix'
const canonical = 'https://hpoenixf.com/fundlix/'
const lockFile = new URL('../fundlix-docs-source.json', import.meta.url)
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const commitPattern = /^[a-f0-9]{40}$/
const digestPattern = /^[a-f0-9]{64}$/

function lockedFiles(data) {
  const files = Object.keys(data.files).sort()
  const expected = [v1Files, v2Files, v3Files, v4Files, v5Files, v6Files].find(
    (candidate) => candidate.length === files.length
  )
  assert.deepEqual(files, expected, 'Fundlix docs lock must match an exact public file allowlist')
  for (const name of files)
    assert.match(data.files[name], digestPattern, 'Invalid SHA-256 for ' + name)
  return files
}

export function loadLock(url = lockFile) {
  const data = JSON.parse(readFileSync(url, 'utf8'))
  assert.deepEqual(Object.keys(data).sort(), ['commit', 'files'])
  assert.match(data.commit, commitPattern, 'Fundlix source must be a complete lowercase Git SHA')
  lockedFiles(data)
  return data
}

function directory(path) {
  assert.ok(lstatSync(path).isDirectory(), 'Expected a regular directory: ' + path)
}

function regularFile(path) {
  assert.ok(lstatSync(path).isFile(), 'Expected a regular file: ' + path)
  return readFileSync(path)
}

function receipt(lock) {
  return { repository: 'hpoenixf/fundlix', sourceCommit: lock.commit, files: lock.files }
}

export function mount(sourceDir, outDir, lock) {
  directory(sourceDir)
  directory(outDir)
  const actual = execFileSync('git', ['-C', sourceDir, 'rev-parse', '--verify', 'HEAD^{commit}'], {
    encoding: 'utf8',
  }).trim()
  assert.equal(actual, lock.commit, 'Fundlix checkout does not match immutable source lock')
  const docsDir = resolve(sourceDir, 'docs-site')
  const publicDir = resolve(docsDir, 'public')
  directory(docsDir)
  directory(publicDir)
  const files = lockedFiles(lock)
  const parents = [...new Set(files.map(dirname))].filter((name) => name !== '.').sort()
  for (const name of parents) {
    const segments = name.split('/')
    for (let depth = 1; depth <= segments.length; depth++)
      directory(resolve(publicDir, ...segments.slice(0, depth)))
  }
  const checked = files.map((name) => {
    const bytes = regularFile(resolve(publicDir, name))
    assert.equal(sha256(bytes), lock.files[name], 'Fundlix source content mismatch: ' + name)
    return [name, bytes]
  })
  if (files.includes('analytics.js')) {
    const contents = new Map(checked)
    const sitemap = contents.get('sitemap.xml').toString()
    for (const [name, bytes] of checked) {
      if (!name.endsWith('.html')) continue
      const page = canonical + name.replace(/index\.html$/, '')
      const html = bytes.toString()
      const route = name.replace(/^zh-CN\//, '').replace(/index\.html$/, '')
      const entry = sitemap.split('<url>').find((item) => item.includes('<loc>' + page + '</loc>'))
      assert.ok(entry, 'Missing sitemap page: ' + page)
      assert.ok(html.includes('<link rel="canonical" href="' + page + '">'), page)
      for (const lang of ['en', 'zh-CN', 'x-default']) {
        const alternate = canonical + (lang === 'zh-CN' ? 'zh-CN/' : '') + route
        const pair = 'hreflang="' + lang + '" href="' + alternate + '"'
        assert.ok(html.includes(pair) && entry.split('</url>')[0].includes(pair), page + ' ' + lang)
      }
      const scripts = [...html.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)]
      const expectedScripts = [canonical + 'analytics.js']
      if (route === 'try/' && files.includes('local-address.js'))
        expectedScripts.push(canonical + 'local-address.js')
      assert.deepEqual(
        scripts.map((match) => new URL(match[1], page).href).sort(),
        expectedScripts.sort(),
        'Unexpected scripts on ' + page
      )
    }
  }
  // Non-recursive mkdir deliberately refuses anything the blog already mounts here.
  const target = resolve(outDir, mountPath)
  mkdirSync(target)
  for (const name of parents) mkdirSync(resolve(target, name), { recursive: true })
  for (const [name, bytes] of checked) writeFileSync(resolve(target, name), bytes, { flag: 'wx' })
  writeFileSync(
    resolve(target, 'docs-release.json'),
    JSON.stringify(receipt(lock), null, 2) + '\n',
    { flag: 'wx' }
  )
}

async function readLive(url, mime) {
  const response = await fetch(url, {
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  assert.equal(response.status, 200, 'Unexpected HTTP status: ' + url)
  assert.ok(
    mime.includes(response.headers.get('content-type')?.split(';')[0].trim()),
    'Unexpected content type: ' + url
  )
  return Buffer.from(await response.arrayBuffer())
}

async function verifyLive(lock, timeBudget) {
  const end = Date.now() + timeBudget
  let failure
  do {
    try {
      const manifest = await readLive(canonical + 'docs-release.json', ['application/json'])
      assert.deepEqual(
        JSON.parse(manifest.toString('utf8')),
        receipt(lock),
        'Public receipt does not match source lock'
      )
      const files = lockedFiles(lock)
      for (const name of files) {
        const route = name.replace(/index\.html$/, '')
        const mime =
          name === 'analytics.js' || name === 'local-address.js'
            ? ['application/javascript', 'text/javascript']
            : name.endsWith('.xml')
              ? ['application/xml', 'text/xml']
              : [mimeByExtension[name.split('.').at(-1)]]
        assert.equal(
          sha256(await readLive(canonical + route, mime)),
          lock.files[name],
          'Published content mismatch: ' + route
        )
      }
      if (files.includes('sitemap.xml')) {
        const robots = await readLive(new URL('/robots.txt', canonical).href, ['text/plain'])
        assert.ok(
          robots
            .toString('utf8')
            .split(/\r?\n/)
            .includes('Sitemap: ' + canonical + 'sitemap.xml'),
          'Root robots.txt does not advertise the Fundlix sitemap'
        )
      }
      console.log(
        'Verified Fundlix product docs receipt and ' + files.length + ' exact public files.'
      )
      return
    } catch (error) {
      failure = error
      if (Date.now() >= end) break
      await sleep(Math.min(10000, end - Date.now()))
    }
  } while (Date.now() < end)
  throw failure
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, arg1, arg2] = process.argv.slice(2)
  const lock = loadLock()
  if (mode === 'pin' && !arg1) console.log(lock.commit)
  else if (mode === 'mount' && arg1 && arg2) mount(arg1, arg2, lock)
  else if (mode === 'verify' && !arg2) {
    const ms = Number(arg1 ?? 420000)
    assert.ok(
      Number.isInteger(ms) && ms > 0 && ms <= 420000,
      'Invalid Fundlix verification timeout'
    )
    await verifyLive(lock, ms)
  } else {
    throw new Error(
      'Usage: fundlix-docs-release.mjs pin | mount <checkout> <out> | verify [milliseconds]'
    )
  }
}
