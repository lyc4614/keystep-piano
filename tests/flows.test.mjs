import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { Window } from 'happy-dom'
import { createElement, act, StrictMode } from 'react'

const win = new Window({
  url: 'http://localhost/',
  settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true },
})
for (const key of [
  'window',
  'document',
  'navigator',
  'HTMLElement',
  'HTMLButtonElement',
  'HTMLSelectElement',
  'HTMLInputElement',
  'Element',
  'Node',
  'Event',
  'KeyboardEvent',
  'localStorage',
  'ResizeObserver',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'getComputedStyle',
]) {
  Object.defineProperty(globalThis, key, { value: win[key], configurable: true, writable: true })
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const { createRoot } = await import('react-dom/client')
const vite = await createServer({
  logLevel: 'error',
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
})
const { App } = await vite.ssrLoadModule('/src/App.tsx')
test.after(async () => {
  await vite.close()
  await win.happyDOM.abort()
})

const profile = () => JSON.parse(win.localStorage.getItem('keystep_piano_progress_v2'))
const text = () => document.body.textContent.replace(/\s+/g, ' ')
function button(name) {
  const matches = [...document.querySelectorAll('button')].filter((b) => {
    const title = b.getAttribute('aria-label') || b.textContent.trim()
    return typeof name === 'string' ? title === name : name.test(title)
  })
  assert.ok(matches.length, 'Button ' + name + ' missing. ' + text().slice(0, 360))
  return matches[0]
}
async function click(name) {
  await act(async () => button(name).click())
}
async function play(seq) {
  for (const k of seq) {
    await act(async () => {
      for (const type of ['keydown', 'keyup'])
        window.dispatchEvent(
          new KeyboardEvent(type, { code: 'Key' + k.toUpperCase(), key: k, bubbles: true })
        )
    })
  }
}
async function mount(t) {
  win.localStorage.clear()
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(createElement(StrictMode, null, createElement(App))))
  t.after(async () => {
    await act(async () => root.unmount())
    document.body.replaceChildren()
  })
}

test('wrong final note creates a review task, clean retry resolves it, first reading counts only once', async (t) => {
  await mount(t)
  await click('试弹前两小节')
  await play('eerttreqw')
  assert.match(text(), /89%/)
  assert.equal(profile().history[0].weakMeasure, 2)
  assert.equal(profile().history[0].target, 8)
  await click('今日练琴')
  await click('复习薄弱小节')
  await play('eerttrew')
  assert.match(text(), /100%/)
  await click('八音视奏')
  await play('qwertwer')
  assert.equal(profile().transfers.length, 1)
  await click('重练本句')
  await play('qwertwer')
  assert.equal(profile().transfers.length, 1)
  await click('今日练琴')
  assert.doesNotMatch(text(), /复习薄弱小节/)
  assert.equal(profile().songStats['ode-to-joy'].mastered, false)
})

test('classroom accepts physical keys and routes into the correct lesson', async (t) => {
  await mount(t)
  await click('学习路线')
  await click('从第一课开始')
  await click('下一课')
  await play('zqi')
  assert.match(text(), /三个 C 都找到了/)
  await click('标记本课完成')
  assert.deepEqual(profile().completedLessonIds, ['s0-l2'])
})

test('library favourites persist and G2 is accessible in the beginner two-hand song', async (t) => {
  await mount(t)
  await click('分级曲库')
  await click('收藏晴空微风')
  await click('我的收藏')
  assert.deepEqual(profile().favoriteSongIds, ['morning-breeze'])
  await click('练习全曲')
  await play('zeteq')
  assert.match(text(), /G2/)
  await play('kw')
  assert.match(text(), /6 \/ 27/)
  await click('地标')
  await play('zeteq')
  assert.doesNotMatch(document.querySelector('.ps-current').textContent, /G2/)
})

test('stopping the manual clock midway through a take never double-counts its ticks', async (t) => {
  await mount(t)
  let now = 0,
    tick
  t.mock.method(performance, 'now', () => now)
  t.mock.method(window, 'setInterval', (fn) => {
    tick = fn
    return 77
  })
  await click('开始计时')
  await click('试弹前两小节')
  await play('e')
  for (const note of 'ert') {
    now += 1000
    await act(async () => tick())
    await play(note)
  }
  await act(async () => document.querySelector('button[title="暂停计时"]').click())
  for (const note of 'trew') {
    now += 1000
    await play(note)
  }
  assert.equal(profile().history[0].durationSec, 7)
  assert.deepEqual(Object.values(profile().dailySeconds), [7])
})

test('a fresh save from another tab updates the course list and stops the local timer', async (t) => {
  await mount(t)
  await click('开始计时')
  const key = 'keystep_piano_progress_v2'
  const newValue = JSON.stringify({ ...profile(), completedLessonIds: ['s0-l1'], theme: 'night' })
  localStorage.setItem(key, newValue)
  await act(async () => window.dispatchEvent(new win.StorageEvent('storage', { key, newValue })))
  assert.match(text(), /1 \/ 15 课/)
  assert.equal(document.documentElement.dataset.theme, 'night')
  assert.equal(document.querySelector('button[title="暂停计时"]'), null)
  assert.equal(localStorage.getItem(key), newValue)
})

test('legacy backups restore through the real file input, with user confirmation', async (t) => {
  await mount(t)
  const legacy = {
    completedLessonIds: ['s0-l1'],
    songStats: {},
    dailyMinutesByDate: {},
    sightReadingStats: {},
    theme: 'night',
  }
  const input = document.querySelector('input[type=file]')
  const files = new win.DataTransfer()
  files.items.add(new win.File([JSON.stringify(legacy)], 'backup.json', { type: 'application/json' }))
  win.confirm = () => true
  await act(async () => {
    input.files = files.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await win.happyDOM.waitUntilComplete()
  })
  assert.deepEqual(profile().completedLessonIds, ['s0-l1'])
  assert.equal(document.documentElement.dataset.theme, 'night')
})
