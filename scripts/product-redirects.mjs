import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const output = process.argv[2]
if (!output) throw new Error('Usage: node scripts/product-redirects.mjs <export-directory>')

const root = join(output, 'fundlix')
const pages = ['', 'product/', 'try/', 'reading/', 'roadmap/', 'data/', 'eval/', 'suite/']

// Refuse to overwrite a page exported by the blog.
await mkdir(root)
for (const language of ['', 'zh-CN/']) {
  for (const page of pages) {
    const path = language + page
    const target = 'https://fundlix.net/' + path
    const html = `<!doctype html>
<html lang="${language ? 'zh-CN' : 'en'}">
<head>
<meta charset="utf-8">
<title>Fundlix</title>
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="${target}">
<script>location.replace("${target}" + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head>
<body><a href="${target}">Fundlix</a></body>
</html>
`
    const directory = join(root, path)
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'index.html'), html, { flag: 'wx' })
  }
}
