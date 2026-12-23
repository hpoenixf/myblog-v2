import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { loadLock, mount } from './fundlix-docs-release.mjs'

function fixture(t, expand = false, overviews = false, matrix = false, browserFiles = 0) {
  const root = mkdtempSync(resolve('.fundlix-docs-test-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const src = join(root, 'checkout')
  const out = join(root, 'out')
  const assets = join(src, 'docs-site', 'public')
  mkdirSync(join(assets, 'zh-CN'), { recursive: true })
  mkdirSync(out)
  const originals = {
    'docs.css': 'body { margin: 0; }\n',
    'index.html': '<main>Fundlix</main>\n',
    'zh-CN/index.html': '<main lang="zh-CN">Fundlix 文档</main>\n',
  }
  if (expand) {
    const routes = ['product', 'try', 'roadmap', 'reading']
    if (matrix) routes.push('data', 'eval', 'suite')
    for (const page of routes) {
      originals[page + '/index.html'] = '<main>' + page + '</main>'
      originals['zh-CN/' + page + '/index.html'] = '<main lang="zh-CN">' + page + '</main>'
    }
    originals['assets/fundlix-logo.svg'] = '<svg xmlns="http://www.w3.org/2000/svg"/>'
    originals['assets/xiaoling.png'] = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    originals['sitemap.xml'] = '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>'
  }
  if (overviews) {
    originals['overview.txt'] = 'Fundlix: Research you can check again.\n'
    originals['zh-CN/overview.txt'] = 'Fundlix：做一次研究，之后还能核对。\n'
  }
  if (browserFiles) {
    assert.ok(matrix && overviews && [5, 6].includes(browserFiles))
    const canonical = 'https://hpoenixf.com/fundlix/'
    const pages = Object.keys(originals).filter((name) => name.endsWith('.html'))
    const sitemap = []
    for (const name of pages) {
      const page = canonical + name.replace(/index\.html$/, '')
      const route = name.replace(/^zh-CN\//, '').replace(/index\.html$/, '')
      const alternates = ['en', 'zh-CN', 'x-default'].map(
        (lang) =>
          'hreflang="' +
          lang +
          '" href="' +
          canonical +
          (lang === 'zh-CN' ? 'zh-CN/' : '') +
          route +
          '"'
      )
      const root = '../'.repeat(name.split('/').length - 1)
      originals[name] =
        '<link rel="canonical" href="' +
        page +
        '">' +
        alternates.map((a) => '<link ' + a + '>').join('') +
        '<script type="module" src="' +
        root +
        'analytics.js"></script>' +
        (browserFiles === 6 && route === 'try/'
          ? '<script type="module" src="' + root + 'local-address.js"></script>'
          : '')
      sitemap.push(
        '<url><loc>' +
          page +
          '</loc>' +
          alternates.map((a) => '<xhtml:link ' + a + '/>').join('') +
          '</url>'
      )
    }
    originals['sitemap.xml'] = '<urlset>' + sitemap.join('') + '</urlset>'
    originals['analytics.js'] = '// analytics fixture'
    if (browserFiles === 6) {
      originals['llms.txt'] = '# Public site index\n'
      originals['local-address.js'] = '// local address helper fixture'
    }
  }
  for (const [name, bytes] of Object.entries(originals)) {
    mkdirSync(join(assets, name, '..'), { recursive: true })
    writeFileSync(join(assets, name), bytes)
  }
  writeFileSync(join(assets, 'not-on-site.md'), 'ignore this extra checkout file\n')
  const git = (...args) =>
    execFileSync('git', ['-C', src, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  git('init', '--quiet')
  git('add', '.')
  git(
    '-c',
    'user.name=Fixture',
    '-c',
    'user.email=fixture@example.invalid',
    'commit',
    '--quiet',
    '--no-gpg-sign',
    '-m',
    'synthetic product doc'
  )
  const commit = git('rev-parse', 'HEAD').trim()
  const files = Object.fromEntries(
    Object.entries(originals).map(([name, bytes]) => [
      name,
      createHash('sha256').update(bytes).digest('hex'),
    ])
  )
  const lockPath = join(root, 'lock.json')
  return { root, src, out, assets, originals, lock: { commit, files }, lockPath }
}

test('mounts exactly allowlisted files and a release receipt; preserves existing blog and reader', (t) => {
  const x = fixture(t)
  writeFileSync(join(x.out, 'index.html'), 'blog')
  mkdirSync(join(x.out, 'fundlix-article'))
  writeFileSync(join(x.out, 'fundlix-article', 'index.html'), 'reader')
  mount(x.src, x.out, x.lock)
  const target = join(x.out, 'fundlix')
  assert.deepEqual(readdirSync(target).sort(), [
    'docs-release.json',
    'docs.css',
    'index.html',
    'zh-CN',
  ])
  assert.deepEqual(readdirSync(join(target, 'zh-CN')), ['index.html'])
  for (const [name, bytes] of Object.entries(x.originals))
    assert.equal(readFileSync(join(target, name), 'utf8'), bytes)
  assert.equal(readFileSync(join(x.out, 'index.html'), 'utf8'), 'blog')
  assert.equal(readFileSync(join(x.out, 'fundlix-article', 'index.html'), 'utf8'), 'reader')
  assert.deepEqual(JSON.parse(readFileSync(join(target, 'docs-release.json'), 'utf8')), {
    repository: 'hpoenixf/fundlix',
    sourceCommit: x.lock.commit,
    files: x.lock.files,
  })
})

test('rejects a mutable ref or unexpected file in the lock', (t) => {
  const x = fixture(t)
  writeFileSync(x.lockPath, JSON.stringify(x.lock))
  assert.deepEqual(loadLock(x.lockPath), x.lock)
  writeFileSync(x.lockPath, JSON.stringify({ ...x.lock, commit: 'main' }))
  assert.throws(() => loadLock(x.lockPath), /complete lowercase Git SHA/)
  writeFileSync(
    x.lockPath,
    JSON.stringify({ ...x.lock, files: { ...x.lock.files, 'not-on-site.md': '1'.repeat(64) } })
  )
  assert.throws(() => loadLock(x.lockPath), /exact public file allowlist/)
})

test('rejects wrong checkout, changed bytes and symlinked file before writing', (t) => {
  const x = fixture(t)
  const target = join(x.out, 'fundlix')
  assert.throws(
    () => mount(x.src, x.out, { ...x.lock, commit: '1'.repeat(40) }),
    /immutable source lock/
  )
  writeFileSync(join(x.assets, 'index.html'), 'tampered')
  assert.throws(() => mount(x.src, x.out, x.lock), /content mismatch/)
  rmSync(join(x.assets, 'index.html'))
  writeFileSync(join(x.assets, 'elsewhere.html'), x.originals['index.html'])
  symlinkSync('elsewhere.html', join(x.assets, 'index.html'))
  assert.throws(() => mount(x.src, x.out, x.lock), /regular file/)
  assert.ok(!existsSync(target))
})

test('refuses to overwrite an existing route', (t) => {
  const x = fixture(t)
  const target = join(x.out, 'fundlix')
  mkdirSync(target)
  writeFileSync(join(target, 'index.html'), 'existing page')
  assert.throws(() => mount(x.src, x.out, x.lock), { code: 'EEXIST' })
  assert.equal(readFileSync(join(target, 'index.html'), 'utf8'), 'existing page')
})

test('mounts exact bilingual routes and binary brand assets, not neighboring checkout files', (t) => {
  const x = fixture(t, true)
  const target = join(x.out, 'fundlix')
  mount(x.src, x.out, x.lock)
  for (const [name, bytes] of Object.entries(x.originals))
    assert.deepEqual(readFileSync(join(target, name)), Buffer.from(bytes))
  assert.ok(!existsSync(join(target, 'not-on-site.md')))
})

test('mounts both plain-text overviews byte-for-byte and rejects a one-language overview lock', (t) => {
  const x = fixture(t, true, true)
  const partial = { ...x.lock, files: { ...x.lock.files } }
  delete partial.files['zh-CN/overview.txt']
  assert.throws(() => mount(x.src, x.out, partial), /exact public file allowlist/)
  assert.ok(!existsSync(join(x.out, 'fundlix')))
  mount(x.src, x.out, x.lock)
  for (const name of ['overview.txt', 'zh-CN/overview.txt']) {
    assert.equal(readFileSync(join(x.out, 'fundlix', name), 'utf8'), x.originals[name])
  }
})

test('refuses a symlink at an intermediate source directory', (t) => {
  const x = fixture(t, true)
  const target = join(x.out, 'fundlix')
  const parent = join(x.assets, 'zh-CN/reading')
  rmSync(parent, { recursive: true })
  symlinkSync('../product', parent)
  assert.throws(() => mount(x.src, x.out, x.lock), /regular directory/)
  assert.ok(!existsSync(target))
})

test('refuses a partial bilingual lock or a key that traverses directories', (t) => {
  const x = fixture(t, true)
  delete x.lock.files['zh-CN/roadmap/index.html']
  assert.throws(() => mount(x.src, x.out, x.lock), /exact public file allowlist/)
  x.lock.files['../index.html'] = x.lock.files['index.html']
  assert.throws(() => mount(x.src, x.out, x.lock), /exact public file allowlist/)
})

test('requires both locales for every project before mounting the matrix', (t) => {
  const x = fixture(t, true, true, true)
  for (const route of ['data', 'eval', 'suite']) {
    const partial = { ...x.lock, files: { ...x.lock.files } }
    delete partial.files['zh-CN/' + route + '/index.html']
    assert.throws(() => mount(x.src, x.out, partial), /exact public file allowlist/)
  }
  const swapped = { ...x.lock, files: { ...x.lock.files } }
  swapped.files['unreviewed.html'] = swapped.files['data/index.html']
  delete swapped.files['data/index.html']
  assert.throws(() => mount(x.src, x.out, swapped), /exact public file allowlist/)
  assert.ok(!existsSync(join(x.out, 'fundlix')))
  mount(x.src, x.out, x.lock)
  assert.equal(Object.keys(x.originals).length, 22)
  for (const [name, bytes] of Object.entries(x.originals))
    assert.deepEqual(readFileSync(join(x.out, 'fundlix', name)), Buffer.from(bytes))
})

test('mounts both 23- and 25-file product sites and checks the helper only on localized Try pages', (t) => {
  for (const format of [5, 6]) {
    const x = fixture(t, true, true, true, format)
    assert.equal(Object.keys(x.lock.files).length, format === 5 ? 23 : 25)
    mount(x.src, x.out, x.lock)
    for (const [name, bytes] of Object.entries(x.originals))
      assert.deepEqual(readFileSync(join(x.out, 'fundlix', name)), Buffer.from(bytes))
  }
})

test('refuses a partial v6 lock, a helper on the home page, and a missing Chinese Try helper', (t) => {
  const x = fixture(t, true, true, true, 6)
  const partial = { ...x.lock, files: { ...x.lock.files } }
  delete partial.files['llms.txt']
  assert.throws(() => mount(x.src, x.out, partial), /exact public file allowlist/)
  for (const [name, revised] of [
    [
      'index.html',
      x.originals['index.html'] + '<script type="module" src="local-address.js"></script>',
    ],
    [
      'zh-CN/try/index.html',
      x.originals['zh-CN/try/index.html'].replace(
        '<script type="module" src="../../local-address.js"></script>',
        ''
      ),
    ],
  ]) {
    const path = join(x.assets, name)
    const original = x.originals[name]
    writeFileSync(path, revised)
    const files = { ...x.lock.files, [name]: createHash('sha256').update(revised).digest('hex') }
    assert.throws(() => mount(x.src, x.out, { ...x.lock, files }), /Unexpected scripts on/)
    assert.ok(!existsSync(join(x.out, 'fundlix')))
    writeFileSync(path, original)
  }
})
