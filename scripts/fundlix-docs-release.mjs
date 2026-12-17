import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const files = ['docs.css', 'index.html', 'zh-CN/index.html']
const mountPath = 'fundlix'
const canonical = 'https://hpoenixf.com/fundlix/'
const lockFile = new URL('../fundlix-docs-source.json', import.meta.url)
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const commitPattern = /^[a-f0-9]{40}$/
const digestPattern = /^[a-f0-9]{64}$/

export function loadLock(url = lockFile) {
  const data = JSON.parse(readFileSync(url, 'utf8'))
  assert.deepEqual(Object.keys(data).sort(), ['commit', 'files'])
  assert.match(data.commit, commitPattern, 'Fundlix source must be a complete lowercase Git SHA')
  assert.deepEqual(
    Object.keys(data.files).sort(),
    files,
    'Fundlix docs must lock exactly three public files'
  )
  for (const name of files)
    assert.match(data.files[name], digestPattern, 'Invalid SHA-256 for ' + name)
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
  directory(resolve(publicDir, 'zh-CN'))
  const checked = files.map((name) => {
    const bytes = regularFile(resolve(publicDir, name))
    assert.equal(sha256(bytes), lock.files[name], 'Fundlix source content mismatch: ' + name)
    return [name, bytes]
  })
  // Non-recursive mkdir deliberately refuses anything the blog already mounts here.
  const target = resolve(outDir, mountPath)
  mkdirSync(target)
  mkdirSync(resolve(target, 'zh-CN'))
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
    response.headers.get('content-type')?.startsWith(mime),
    'Unexpected content type: ' + url
  )
  return Buffer.from(await response.arrayBuffer())
}

async function verifyLive(lock, timeBudget) {
  const end = Date.now() + timeBudget
  let failure
  do {
    try {
      const manifest = await readLive(canonical + 'docs-release.json', 'application/json')
      assert.deepEqual(
        JSON.parse(manifest.toString('utf8')),
        receipt(lock),
        'Public receipt does not match source lock'
      )
      for (const name of files) {
        const route = name.replace(/index\.html$/, '')
        const mime = name.endsWith('.css') ? 'text/css' : 'text/html'
        assert.equal(
          sha256(await readLive(canonical + route, mime)),
          lock.files[name],
          'Published content mismatch: ' + route
        )
      }
      console.log('Verified Fundlix product docs receipt and three exact public files.')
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
