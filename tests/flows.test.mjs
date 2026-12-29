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
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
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
async function mount(t, initial) {
  win.localStorage.clear()
  if (initial) win.localStorage.setItem('keystep_piano_progress_v2', JSON.stringify(initial))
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

test('an incoming song change leaves the current take intact until the next studio visit', async (t) => {
  await mount(t)
  await click('试弹前两小节')
  await play('eert')
  const key = 'keystep_piano_progress_v2'
  const newValue = JSON.stringify({ ...profile(), activeSongId: 'morning-breeze' })
  localStorage.setItem(key, newValue)
  await act(async () => window.dispatchEvent(new win.StorageEvent('storage', { key, newValue })))
  const selected = () => document.querySelector('select[aria-label="切换练习曲目"]').value
  assert.equal(selected(), 'ode-to-joy')
  await play('trew')
  assert.equal(profile().history[0].accuracy, 100)
  assert.equal(profile().history[0].songId, 'ode-to-joy')
  await click('今日练琴')
  await click('跟弹练习')
  assert.equal(selected(), 'morning-breeze')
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

test('the daily review starts at the test before showing the lesson or any hints', async (t) => {
  const { createDefaultProgress } = await vite.ssrLoadModule('/src/lib/storage.ts')
  const previous = new Date()
  previous.setDate(previous.getDate() - 1)
  const first = {
    lessonId: 's0-l2',
    correct: 3,
    total: 3,
    passed: true,
    assisted: false,
    at: previous.toISOString(),
  }
  await mount(t, { ...createDefaultProgress(), completedLessonIds: ['s0-l2'], lessonAttempts: [first] })
  await click(/复测 · 在黑键旁/)
  assert.equal(button('看提示').disabled, false)
  assert.doesNotMatch(text(), /标记本课完成/)
  await play('iqz')
  assert.equal(profile().lessonAttempts.length, 2)
  await click('今日练琴')
  assert.match(text(), /3 天后复测/)
  assert.match(text(), /隔天保持 1 课/)
})

test('touch and release preferences survive changes to the device dialog without scoring live keys', async (t) => {
  await mount(t)
  await click('试弹前两小节')
  await click('MIDI 与音色')
  await click('轻柔')
  await act(async () => document.querySelector('.tone-settings input[type=checkbox]').click())
  await play('eerttrew')
  assert.equal(profile().history.length, 0)
  assert.equal(profile().audio.touch, 'soft')
  assert.equal(profile().audio.keyNoise, false)
  await click('关闭设备设置')
  await play('eerttrew')
  assert.equal(profile().history[0].accuracy, 100)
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

test('guided lesson checks never count as an independent pass, and a fresh variant can be passed', async (t) => {
  await mount(t)
  await click('学习路线')
  await click('从第一课开始')
  await click('下一课')
  await click('开始小测')
  await click('看提示')
  await play('qzi')
  assert.deepEqual(profile().completedLessonIds, [])
  assert.equal(profile().lessonAttempts.length, 1)
  assert.equal(profile().lessonAttempts[0].assisted, true)
  assert.equal(profile().lessonAttempts[0].passed, true)
  await click('独立再测')
  await play('iqz')
  assert.deepEqual(profile().completedLessonIds, ['s0-l2'])
  assert.equal(profile().lessonAttempts.length, 2)
  assert.equal(profile().lessonAttempts[0].assisted, false)
  assert.match(text(), /独立过关/)
})

test('wrong finger pattern gives specific feedback, and repeating the same exercise is guided', async (t) => {
  await mount(t)
  await click('学习路线')
  await click('从第一课开始')
  await click('下一课')
  await click('下一课')
  await click('直接小测')
  await play('qwetrewt')
  assert.equal(profile().lessonAttempts[0].correct, 7)
  assert.match(text(), /应弹 C4，弹了 G4/)
  await click('带提示重练原题')
  await play('qwetrewq')
  assert.equal(profile().lessonAttempts[0].correct, 8)
  assert.equal(profile().lessonAttempts[0].assisted, true)
  assert.deepEqual(profile().completedLessonIds, [])
})

test('the half-beat lesson marks hints requested during the count-in as guided', async (t) => {
  await mount(t)
  await click('学习路线')
  await click(/八分音符和切分节奏/)
  await click('直接小测')
  let now = 0
  const scheduled = []
  t.mock.method(performance, 'now', () => now)
  t.mock.method(window, 'setTimeout', (fn, delay) => {
    scheduled.push([fn, delay])
    return scheduled.length
  })
  await click('开始四拍预备')
  await click('看提示')
  await act(async () => {
    for (const [fn, delay] of scheduled) {
      now = delay
      fn()
      if ([3200, 3600, 4400, 4800, 5600].includes(now)) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }))
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }))
      }
    }
  })
  assert.equal(profile().lessonAttempts[0].correct, 5)
  assert.equal(profile().lessonAttempts[0].assisted, true)
  assert.equal(profile().lessonAttempts[0].passed, true)
  assert.deepEqual(profile().completedLessonIds, [])
})

test('blind listening keeps answers locked while loading and cancels a pending preview on exit', async (t) => {
  await mount(t)
  await click('学习路线')
  await click('从第一课开始')
  await click('直接小测')
  const { pianoAudio } = await vite.ssrLoadModule('/src/lib/pianoAudio.ts')
  let pending = false,
    cancel
  t.mock.method(pianoAudio, 'ensureContext', () => ({}))
  t.mock.method(pianoAudio, 'preview', (notes) => {
    assert.equal(notes.length, 2)
    pending = true
    return new Promise((resolve) => {
      cancel = () => resolve(false)
    })
  })
  t.mock.method(pianoAudio, 'stopAll', () => {
    if (pending) cancel()
    pending = false
  })
  await click('播放本题')
  assert.ok(pending)
  assert.equal(button('第一个更响').disabled, true)
  assert.equal(button('正在播放').disabled, true)
  await click('返回本课')
  assert.ok(!pending)
  assert.deepEqual(profile().lessonAttempts, [])
})
