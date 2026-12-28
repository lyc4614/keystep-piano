// Turn the Vite bundle into one local file. Reject split assets instead of quietly
// producing a build that only works over HTTP.
import { readFile, writeFile, readdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'

const dist = new URL('../dist/', import.meta.url)
const page = await readFile(new URL('index.html', dist), 'utf8')
const icon = 'data:image/svg+xml;base64,' + (await readFile(new URL('favicon.svg', dist))).toString('base64')
const jsTag = /<script [^>]*src="(\.\/assets\/[^"]+\.js)"[^>]*><\/script>/
const cssTag = /<link rel="stylesheet" [^>]*href="(\.\/assets\/[^"]+\.css)"[^>]*>/
async function readAsset(tag) {
  const match = page.match(tag)
  assert.ok(match, 'Missing bundled asset for ' + tag)
  return readFile(new URL(match[1], dist), 'utf8')
}
const css = await readAsset(cssTag)
const js = await readAsset(jsTag)
assert.doesNotMatch(css, /@import|url\(\s*['"]?(?!['"]?data:)[./]/)
assert.doesNotMatch(js, /\bimport\s*\(|\bfrom\s*['"]\.\//)
const bank = {}
for (const file of (await readdir(new URL('grand/', dist))).sort()) {
  if (!file.endsWith('.mp3')) continue
  bank[file.slice(0, -4)] = (await readFile(new URL('grand/' + file, dist))).toString('base64')
}
assert.equal(Object.keys(bank).length, 103)
const single = page
  .replace(
    jsTag,
    () =>
      '<script type="module">window.keyStepGrand=' +
      JSON.stringify(bank) +
      ';\n' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script>'
  )
  .replace(cssTag, () => '<style>' + css + '</style>')
  .replaceAll('./favicon.svg', icon)
assert.doesNotMatch(single, /(?:href|src)="\.\/(?:assets\/|favicon)/)
await writeFile(new URL('KeyStep.html', dist), single)
console.log('Offline build ready in dist/KeyStep.html')
