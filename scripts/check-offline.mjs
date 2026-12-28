import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { Window } from 'happy-dom'

// Smoke test the actual production bundle with file loading disabled.
const artifact = new URL('../dist/KeyStep.html', import.meta.url)
const html = await readFile(artifact, 'utf8')
const win = new Window({
  url: artifact.href,
  settings: {
    disableJavaScriptEvaluation: true,
    disableJavaScriptFileLoading: true,
    disableCSSFileLoading: true,
  },
})
for (const key of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLButtonElement',
  'Element',
  'Node',
  'Event',
  'KeyboardEvent',
  'localStorage',
  'ResizeObserver',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'getComputedStyle',
  'MutationObserver',
]) {
  Object.defineProperty(globalThis, key, { value: win[key], configurable: true, writable: true })
}
document.write(html)
assert.equal(document.querySelectorAll('script').length, 1)
assert.equal(document.querySelectorAll('script[src],link[rel=stylesheet]').length, 0)
assert.ok(document.querySelector('link[rel=icon]').href.startsWith('data:'))
assert.ok(document.querySelector('style').textContent.includes('.ks-hero'))
const source = document.querySelector('script[type=module]').textContent
async function waitFor(check) {
  for (let n = 0; n < 100; n++) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  assert.fail('Offline UI did not reach the expected state: ' + document.body.textContent.slice(0, 150))
}
try {
  await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
  assert.equal(Object.keys(win.keyStepGrand).length, 103)
  for (const [id, recording] of Object.entries(win.keyStepGrand)) {
    assert.deepEqual(
      Buffer.from(recording, 'base64'),
      await readFile(new URL('grand/' + id + '.mp3', artifact))
    )
  }
  const findStart = () =>
    [...document.querySelectorAll('button')].find((b) => b.textContent === '试弹前两小节')
  await waitFor(findStart)
  assert.ok(document.querySelector('.ks-brand img').src.startsWith('data:'))
  findStart().click()
  await waitFor(() => document.querySelector('.ps-current'))
  for (const k of 'EERTTREW') {
    for (const type of ['keydown', 'keyup'])
      win.dispatchEvent(new win.KeyboardEvent(type, { code: 'Key' + k, key: k.toLowerCase(), bubbles: true }))
  }
  await waitFor(() => document.querySelector('.ps-review')?.textContent.includes('100%'))
  console.log('Offline HTML loads and grades the first phrase without external assets.')
} catch (error) {
  console.error(
    error.message,
    error.stack
      ?.split('\n')
      .slice(1, 5)
      .map((line) => line.slice(0, 100))
  )
  process.exitCode = 1
} finally {
  await win.happyDOM.abort()
}
