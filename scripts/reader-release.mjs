import { fromHtmlIsomorphic } from 'hast-util-from-html-isomorphic'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const repository = 'hpoenixf/fundlix-article'
const baseUrl = 'https://hpoenixf.com/fundlix-article/'
const sha = /^[a-f0-9]{40}$/
const hash = /^[a-f0-9]{64}$/
const articlePath = /^(?:en\/)?articles\/[a-z0-9][a-z0-9-]*\.md$/
const homepageFiles = [
  { path: 'index.md', htmlPath: 'index.html', url: baseUrl },
  { path: 'en/index.md', htmlPath: 'en/index.html', url: baseUrl + 'en/' },
]
// The reader topic contract is canonical; compatibility pointers are not
// publishable topic receipts. Keep both locale descriptors derived from one route.
const topicRoute = 'fundlix'
const topicPages = ['', 'en/'].map((locale) => ({
  path: locale + topicRoute + '.md',
  htmlPath: locale + topicRoute + '.html',
  url: baseUrl + locale + topicRoute,
}))
function activeElements(html, tagName) {
  const result = []
  function visit(node) {
    if (node.type === 'element') {
      if (['script', 'style', 'template', 'noscript'].includes(node.tagName)) return
      if (node.tagName === tagName) result.push(node.properties ?? {})
    }
    for (const child of node.children ?? []) visit(child)
  }
  visit(fromHtmlIsomorphic(html))
  return result
}
export function checkTopicHtml(html, path) {
  const links = activeElements(html, 'link')
  const hasRel = (link, rel) => Array.isArray(link.rel) && link.rel.includes(rel)
  const canonical = links.filter((link) => hasRel(link, 'canonical'))
  assert.equal(canonical.length, 1, `Expected one topic canonical: ${path}`)
  assert.equal(
    canonical[0].href,
    baseUrl + path.replace(/\.md$/, ''),
    `Wrong topic canonical: ${path}`
  )
  for (const [language, url] of [
    ['zh-CN', topicPages[0].url],
    ['en', topicPages[1].url],
  ]) {
    assert.ok(
      links.some(
        (link) => hasRel(link, 'alternate') && link.hrefLang === language && link.href === url
      ),
      `Missing topic hreflang ${language}: ${path}`
    )
  }
}
export function checkTopicEntry(html, path) {
  const anchors = activeElements(html, 'a')
  for (const target of [
    new URL(topicPages[path.startsWith('en/') ? 1 : 0].url).pathname,
    '/fundlix-article/about',
  ]) {
    assert.ok(
      anchors.some((anchor) => anchor.href === target),
      `Missing homepage topic entry ${target}: ${path}`
    )
  }
}
export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const head = (root) =>
  execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()

export function validateRelease(release) {
  assert.equal(release.schemaVersion, 1, 'Unsupported reader release schema')
  assert.equal(release.repository, repository, 'Unexpected reader source repository')
  assert.equal(release.baseUrl, baseUrl, 'The canonical reader must use hpoenixf.com')
  assert.match(release.commit, sha, 'Reader source must be an immutable commit SHA')
  assert.ok(
    Array.isArray(release.files) && release.files.length,
    'List the exact changed article editions'
  )
  const paths = new Set()
  for (const file of release.files) {
    assert.match(file.path, articlePath, 'Unsafe or unsupported article path')
    assert.match(file.sha256, hash, 'Every article requires its source SHA-256')
    assert.ok(!paths.has(file.path), 'Duplicate article edition')
    paths.add(file.path)
    if (file.canonicalPath !== undefined) {
      assert.match(file.canonicalPath, articlePath, 'Unsafe canonical article path')
      assert.equal(
        file.canonicalPath.startsWith('en/'),
        file.path.startsWith('en/'),
        'Cross-language canonical target'
      )
    }
  }
  for (const file of release.files) {
    if (file.canonicalPath !== undefined) {
      assert.ok(paths.has(file.canonicalPath), 'Canonical target is missing from the source lock')
      const target = release.files.find((entry) => entry.path === file.canonicalPath)
      assert.ok(
        !target.canonicalPath || target.canonicalPath === target.path,
        'Canonical target cannot be another historical edition'
      )
    }
  }
  return release
}

// A clean deployment receipt is only site-complete when every canonical
// Chinese article and every accepted full English edition is in its source lock.
// Historical redirects and the Chinese-original fallback are not separate editions.
export function expectedCanonicalEditions(collections, englishArticleSlugs) {
  assert.ok(Array.isArray(collections), 'Canonical collections must be an array')
  assert.ok(Array.isArray(englishArticleSlugs), 'Accepted English editions must be an array')

  const canonical = collections.flatMap((collection) =>
    collection.chapters.flatMap((chapter) => chapter.items.map(([slug]) => slug))
  )
  assert.ok(canonical.length, 'Canonical catalogue cannot be empty')
  const canonicalSet = new Set(canonical)
  assert.equal(canonicalSet.size, canonical.length, 'Duplicate canonical article slug')
  const englishSet = new Set(englishArticleSlugs)
  assert.equal(englishSet.size, englishArticleSlugs.length, 'Duplicate English article slug')

  for (const slug of canonical) {
    assert.match(slug, /^[a-z0-9][a-z0-9-]*$/, 'Invalid canonical article slug')
  }
  for (const slug of englishArticleSlugs) {
    assert.ok(canonicalSet.has(slug), `English edition has no canonical article: ${slug}`)
  }

  return [
    ...canonical.map((slug) => `articles/${slug}.md`),
    ...englishArticleSlugs.map((slug) => `en/articles/${slug}.md`),
  ].sort()
}

// Historical full texts are registered by the same immutable source catalogue.
// They do not increase the current-article count or admit compatibility redirects.
export function expectedHistoricalEditions(
  collections,
  englishArticleSlugs,
  historicalEditions = {},
  historicalEnglishArticleSlugs = []
) {
  const canonical = new Set(expectedCanonicalEditions(collections, englishArticleSlugs))
  assert.ok(
    historicalEditions &&
      typeof historicalEditions === 'object' &&
      !Array.isArray(historicalEditions),
    'Invalid historical catalogue'
  )
  assert.ok(Array.isArray(historicalEnglishArticleSlugs), 'Invalid historical English catalogue')
  assert.equal(
    new Set(historicalEnglishArticleSlugs).size,
    historicalEnglishArticleSlugs.length,
    'Duplicate historical English edition'
  )
  const editions = new Map()
  for (const [slug, target] of Object.entries(historicalEditions)) {
    assert.match(slug, /^[a-z0-9][a-z0-9-]*$/, 'Invalid historical article slug')
    assert.match(target, /^[a-z0-9][a-z0-9-]*$/, 'Invalid historical canonical target')
    const path = `articles/${slug}.md`,
      canonicalPath = `articles/${target}.md`
    assert.ok(!canonical.has(path), 'Historical edition duplicates a current article')
    assert.ok(canonical.has(canonicalPath), 'Historical target has no current article')
    editions.set(path, canonicalPath)
  }
  for (const slug of historicalEnglishArticleSlugs) {
    assert.ok(
      Object.hasOwn(historicalEditions, slug),
      'English historical edition has no registered full text'
    )
    const target = `en/articles/${historicalEditions[slug]}.md`
    assert.ok(canonical.has(target), 'Historical target has no current English edition')
    editions.set(`en/articles/${slug}.md`, target)
  }
  return editions
}

export function assertCatalogCoverage(
  release,
  collections,
  englishArticleSlugs,
  historicalEditions = {},
  historicalEnglishArticleSlugs = []
) {
  validateRelease(release)
  const canonical = expectedCanonicalEditions(collections, englishArticleSlugs)
  const historical = expectedHistoricalEditions(
    collections,
    englishArticleSlugs,
    historicalEditions,
    historicalEnglishArticleSlugs
  )
  const expected = [...canonical, ...historical.keys()]
  const actual = new Set(release.files.map((file) => file.path))
  const missing = expected.filter((path) => !actual.has(path))
  const expectedSet = new Set(expected)
  const unexpected = [...actual].filter((path) => !expectedSet.has(path)).sort()

  assert.deepEqual(
    missing,
    [],
    'Missing canonical article editions or registered historical full texts in reader source lock'
  )
  assert.deepEqual(
    unexpected,
    [],
    'Reader source lock contains noncanonical editions outside registered historical full texts'
  )
  for (const file of release.files) {
    assert.equal(
      file.canonicalPath ?? file.path,
      historical.get(file.path) ?? file.path,
      `Unexpected canonical target: ${file.path}`
    )
  }
  return expected.length
}

async function sourceCatalog(root) {
  // Read authority only from this exact committed source, never the blog or a
  // floating branch. Older source snapshots without histories retain their scope.
  const commit = head(root)
  const authorityPaths = ['book.mjs', 'book.en.mjs', 'seo-routes.mjs']
  const committedSeo = execFileSync('git', ['-C', root, 'show', `${commit}:seo-routes.mjs`], {
    encoding: 'utf8',
  })
  // The current SEO module also executes this source-owned routing module.
  // Bind it before any import; older snapshots without that dependency still work.
  if (committedSeo.includes('./language-routing.mjs')) authorityPaths.push('language-routing.mjs')
  for (const path of authorityPaths) {
    const actual = await readFile(resolve(root, path))
    const committed = execFileSync('git', ['-C', root, 'show', `${commit}:${path}`])
    assert.ok(actual.equals(committed), `Uncommitted source catalogue: ${path}`)
  }
  const [book, translated, seo] = await Promise.all([
    import(pathToFileURL(resolve(root, 'book.mjs')).href),
    import(pathToFileURL(resolve(root, 'book.en.mjs')).href),
    import(pathToFileURL(resolve(root, 'seo-routes.mjs')).href),
  ])
  return {
    collections: book.collections,
    englishArticleSlugs: translated.englishArticleSlugs,
    historicalEditions: book.historicalEditions ?? {},
    historicalEnglishArticleSlugs: translated.historicalEnglishArticleSlugs ?? [],
    canonicalUrl: seo.canonicalUrl,
  }
}

function checkCoverage(release, source) {
  return assertCatalogCoverage(
    release,
    source.collections,
    source.englishArticleSlugs,
    source.historicalEditions,
    source.historicalEnglishArticleSlugs
  )
}

function sourceCanonicalPath(source, path) {
  const url = source.canonicalUrl(path)
  assert.ok(url.startsWith(baseUrl), 'Source canonical must stay on the canonical reader domain')
  const target = url.slice(baseUrl.length) + '.md'
  assert.match(target, articlePath, 'Unsafe source canonical path')
  return target
}

export async function loadRelease(path = 'reader-source.json') {
  return validateRelease(JSON.parse(await readFile(path, 'utf8')))
}

export async function prepareRelease(root, paths) {
  const commit = head(root)
  const source = await sourceCatalog(root)
  const files = []
  for (const path of paths) {
    assert.match(path, articlePath, 'Unsafe or unsupported article path')
    const bytes = await readFile(resolve(root, path))
    const committed = execFileSync('git', ['-C', root, 'show', `${commit}:${path}`])
    assert.ok(bytes.equals(committed), `Uncommitted article: ${path}`)
    const canonicalPath = sourceCanonicalPath(source, path)
    files.push({
      path,
      sha256: digest(bytes),
      ...(canonicalPath === path ? {} : { canonicalPath }),
    })
  }
  const release = validateRelease({ schemaVersion: 1, repository, commit, baseUrl, files })
  checkCoverage(release, source)
  return release
}

export async function checkSource(root, release) {
  validateRelease(release)
  assert.equal(head(root), release.commit, 'Checked-out reader does not match the release pin')
  const source = await sourceCatalog(root)
  checkCoverage(release, source)
  for (const file of release.files) {
    assert.equal(
      file.canonicalPath ?? file.path,
      sourceCanonicalPath(source, file.path),
      `Canonical target differs from fixed source: ${file.path}`
    )
    const bytes = await readFile(resolve(root, file.path))
    const committed = execFileSync('git', ['-C', root, 'show', `${release.commit}:${file.path}`])
    assert.ok(bytes.equals(committed), `Uncommitted article: ${file.path}`)
    assert.equal(digest(bytes), file.sha256, `Stale source: ${file.path}`)
  }
}

export function checkCanonical(html, path, canonicalPath = path) {
  const expected =
    homepageFiles.find((entry) => entry.path === path)?.url ??
    baseUrl + canonicalPath.replace(/\.md$/, '')
  const links = activeElements(html, 'link').filter(
    (link) => Array.isArray(link.rel) && link.rel.includes('canonical')
  )
  assert.equal(links.length, 1, `Expected one canonical: ${path}`)
  assert.equal(links[0].href, expected, `Wrong canonical: ${path}`)
}

export async function stampRelease(root, output, release, blogCommit) {
  await checkSource(root, release)
  assert.match(blogCommit, sha, 'Blog deployment commit must be recorded')
  const files = []
  for (const file of release.files) {
    const htmlPath = file.path.replace(/\.md$/, '.html')
    const bytes = await readFile(resolve(output, htmlPath))
    checkCanonical(bytes.toString('utf8'), file.path, file.canonicalPath)
    files.push({ path: file.path, sourceSha256: file.sha256, htmlPath, htmlSha256: digest(bytes) })
  }
  // Pages are part of the release too; green article checks alone did not
  // catch a stale reader homepage after PR #49.
  const homepages = []
  for (const homepage of homepageFiles) {
    const source = await readFile(resolve(root, homepage.path))
    const committed = execFileSync('git', [
      '-C',
      root,
      'show',
      `${release.commit}:${homepage.path}`,
    ])
    assert.ok(source.equals(committed), `Uncommitted homepage: ${homepage.path}`)
    const html = await readFile(resolve(output, homepage.htmlPath))
    checkCanonical(html.toString('utf8'), homepage.path)
    checkTopicEntry(html.toString('utf8'), homepage.path)
    homepages.push({
      path: homepage.path,
      sourceSha256: digest(source),
      htmlPath: homepage.htmlPath,
      htmlSha256: digest(html),
    })
  }
  const topics = []
  for (const page of topicPages) {
    const source = await readFile(resolve(root, page.path))
    const committed = execFileSync('git', ['-C', root, 'show', `${release.commit}:${page.path}`])
    assert.ok(source.equals(committed), `Uncommitted topic: ${page.path}`)
    const html = await readFile(resolve(output, page.htmlPath))
    checkTopicHtml(html.toString('utf8'), page.path)
    topics.push({
      path: page.path,
      sourceSha256: digest(source),
      htmlPath: page.htmlPath,
      htmlSha256: digest(html),
    })
  }
  const receipt = {
    schemaVersion: 1,
    repository,
    baseUrl,
    sourceCommit: release.commit,
    blogCommit,
    files,
    homepages,
    topics,
  }
  await writeFile(resolve(output, 'reader-release.json'), JSON.stringify(receipt, null, 2) + '\n')
  return receipt
}

export async function verifyPublic(
  release,
  { fetcher = fetch, blogCommit, maxWaitMs = 0, intervalMs = 20000 } = {}
) {
  validateRelease(release)
  const deadline = Date.now() + maxWaitMs
  while (true) {
    try {
      const get = async (url) => {
        const response = await fetcher(url, {
          redirect: 'error',
          signal: AbortSignal.timeout(30000),
          headers: { 'cache-control': 'no-cache' },
        })
        assert.equal(response.status, 200, `Public readback returned ${response.status}: ${url}`)
        return Buffer.from(await response.arrayBuffer())
      }
      const receipt = JSON.parse((await get(baseUrl + 'reader-release.json')).toString('utf8'))
      assert.equal(receipt.schemaVersion, 1)
      assert.equal(receipt.repository, repository)
      assert.equal(receipt.baseUrl, baseUrl)
      assert.equal(
        receipt.sourceCommit,
        release.commit,
        'Canonical deployment is still on an older source'
      )
      assert.match(receipt.blogCommit, sha)
      if (blogCommit)
        assert.equal(
          receipt.blogCommit,
          blogCommit,
          'Canonical deployment is still on an older blog commit'
        )
      assert.equal(receipt.files.length, release.files.length)
      for (const source of release.files) {
        const file = receipt.files.find((entry) => entry.path === source.path)
        assert.ok(file, `Missing public edition: ${source.path}`)
        assert.equal(file.sourceSha256, source.sha256)
        assert.equal(file.htmlPath, source.path.replace(/\.md$/, '.html'))
        assert.match(file.htmlSha256, hash)
        // Verify the clean URL readers actually use, not just the receipt or a cache-busted URL.
        const bytes = await get(baseUrl + source.path.replace(/\.md$/, ''))
        assert.equal(digest(bytes), file.htmlSha256, `Stale public body: ${source.path}`)
        checkCanonical(bytes.toString('utf8'), source.path, source.canonicalPath)
      }
      assert.equal(receipt.homepages?.length, homepageFiles.length, 'Missing homepage receipts')
      for (const homepage of homepageFiles) {
        const page = receipt.homepages.find((entry) => entry.path === homepage.path)
        assert.ok(page, `Missing homepage: ${homepage.path}`)
        assert.match(page.sourceSha256, hash)
        assert.equal(page.htmlPath, homepage.htmlPath)
        assert.match(page.htmlSha256, hash)
        // Verify the exact public root and /en/ that readers visit.
        const bytes = await get(homepage.url)
        assert.equal(digest(bytes), page.htmlSha256, `Stale public homepage: ${homepage.path}`)
        checkCanonical(bytes.toString('utf8'), homepage.path)
        checkTopicEntry(bytes.toString('utf8'), homepage.path)
      }
      assert.equal(receipt.topics?.length, topicPages.length, 'Missing topic receipts')
      for (const topic of topicPages) {
        const page = receipt.topics.find((entry) => entry.path === topic.path)
        assert.ok(page, `Missing topic: ${topic.path}`)
        assert.match(page.sourceSha256, hash)
        assert.equal(page.htmlPath, topic.htmlPath)
        assert.match(page.htmlSha256, hash)
        const bytes = await get(topic.url)
        assert.equal(digest(bytes), page.htmlSha256, `Stale public topic: ${topic.path}`)
        checkTopicHtml(bytes.toString('utf8'), topic.path)
      }
      return receipt
    } catch (error) {
      if (Date.now() >= deadline) throw error
      console.log(`Waiting for canonical deployment: ${error.message}`)
      await new Promise((done) => setTimeout(done, Math.min(intervalMs, deadline - Date.now())))
    }
  }
}

async function main() {
  const [command, ...args] = process.argv.slice(2)
  if (command === 'prepare') {
    const [root, ...paths] = args
    const release = await prepareRelease(root, paths)
    await writeFile('reader-source.json', JSON.stringify(release, null, 2) + '\n')
    console.log(`Prepared ${release.files.length} editions at ${release.commit}; not published`)
    return
  }
  const release = await loadRelease()
  if (command === 'pin') console.log(release.commit)
  else if (command === 'source') await checkSource(args[0], release)
  else if (command === 'stamp')
    await stampRelease(args[0], args[1], release, process.env.GITHUB_SHA ?? head('.'))
  else if (command === 'verify') {
    const receipt = await verifyPublic(release, {
      blogCommit: process.env.GITHUB_SHA,
      maxWaitMs: Number(args[0] ?? 0),
    })
    console.log(
      `Canonical reader verified: ${receipt.sourceCommit}; ${receipt.files.length} edition bodies match`
    )
  } else
    throw new Error(
      'Usage: reader-release.mjs prepare <source> <article paths...> | pin | source <source> | stamp <source> <output> | verify [wait-ms]'
    )
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
