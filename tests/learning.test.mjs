import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addTime,
  createDefaultProgress,
  getStreakDays,
  loadProgress,
  mark,
  parseProgress,
  recentDays,
  recordSong,
  recordLesson,
  saveProgress,
} from '../src/lib/storage.ts'
import { makePlan, retryPreset, weakSpots } from '../src/lib/plan.ts'
import { settingsFor } from '../src/lib/practice.ts'
import { getSongById } from '../src/data/repertoire.ts'

const day = '2026-01-01'
const legacyKey = 'keystep_piano_progress_v1'
const currentKey = 'keystep_piano_progress_v2'
const ode = 'ode-to-joy'
const breeze = 'morning-breeze'
const take = (overrides = {}) => ({
  at: day + 'T04:00:00Z',
  songId: ode,
  mode: 'wait',
  hand: 'right',
  speed: 0.85,
  guide: 'full',
  start: 1,
  end: 2,
  durationSec: 22,
  target: 8,
  correct: 8,
  missed: 0,
  wrong: 0,
  accuracy: 100,
  fullSong: false,
  mastered: false,
  ...overrides,
})

// In-memory substitute scoped to this file, including runtimes with native localStorage.
function useStorage(t, storage) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
}

test('v1 progress keeps lesson, song and preference history without awarding v2 mastery', (t) => {
  const legacy = JSON.stringify({
    completedLessonIds: ['s0-l1', 's0-l1', 'no-longer-offered'],
    songStats: { [ode]: { bestAccuracy: 97, sessions: 4, mastered: true, lastPlayedAt: day } },
    dailyMinutesByDate: { [day]: 11 },
    favoriteSongIds: [breeze, 'removed'],
    sightReadingStats: { correct: 8, total: 9, mistakeCounts: { 62: 1 } },
    activeSongId: breeze,
    tonePreset: 'ep',
    theme: 'night',
    guideLevel: 'landmark',
  })
  const data = new Map([[legacyKey, legacy]])
  useStorage(t, {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  })
  const migrated = loadProgress()
  assert.equal(migrated.version, 2)
  assert.deepEqual(migrated.completedLessonIds, ['s0-l1'])
  assert.deepEqual(migrated.favoriteSongIds, [breeze])
  assert.equal(migrated.activeSongId, breeze)
  assert.equal(migrated.theme, 'night')
  assert.equal(migrated.tonePreset, 'ep')
  assert.equal(migrated.guideLevel, 'landmark')
  assert.equal(migrated.sightReadingStats.mistakeCounts[62], 1)
  assert.equal(migrated.dailyMinutesByDate[day], 11)
  assert.equal(migrated.songStats[ode].legacyBest, 97)
  assert.equal(migrated.songStats[ode].mastered, false)
  assert.equal(migrated.songStats[ode].bestFullAccuracy, undefined)
  const current = recordSong(migrated, take(), 15, day)
  assert.equal(saveProgress(current), true)
  assert.ok(data.has(currentKey))
  assert.equal(data.get(legacyKey), legacy)
  assert.deepEqual(loadProgress(), current)
})

test('complete backup round-trips with a full take, transfer result and sub-minute progress', () => {
  const p = recordSong(
    createDefaultProgress(),
    take({
      mode: 'playalong',
      guide: 'pure',
      end: 8,
      target: 30,
      correct: 30,
      fullSong: true,
      mastered: true,
      durationSec: 65,
    }),
    undefined,
    day
  )
  p.goal = 30
  p.transfers.push({ total: 8, correct: 7, at: take().at })
  p.rhythmBestScores['dotted-rest'] = 82
  assert.deepEqual(parseProgress(JSON.stringify(p)), p)
  assert.equal(makePlan(p).mastered, 1)
  assert.equal(p.songStats[ode].bestFullAccuracy, 100)
})

test('invalid files are rejected and broken entries are ignored in otherwise valid backups', () => {
  for (const invalid of ['{', '{}', 'null', JSON.stringify({ ...createDefaultProgress(), version: 99 })]) {
    assert.throws(() => parseProgress(invalid))
  }
  const restored = parseProgress(
    JSON.stringify({
      ...createDefaultProgress(),
      activeSongId: 'removed',
      history: [null, take({ speed: -1 }), take({ mode: 'listen' }), take({ target: 0 }), take()],
      transfers: [{ total: 8, correct: 9, at: take().at }],
    })
  )
  assert.deepEqual(restored.history, [take()])
  assert.deepEqual(restored.transfers, [])
  assert.equal(restored.activeSongId, ode)
})

test('an unreadable current save is retained and valid legacy data remains recoverable', (t) => {
  const data = new Map([
    [currentKey, '{broken'],
    [
      legacyKey,
      JSON.stringify({
        ...createDefaultProgress(),
        version: undefined,
        completedLessonIds: ['s0-l2'],
      }),
    ],
  ])
  useStorage(t, {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  })
  const migrated = loadProgress()
  assert.deepEqual(migrated.completedLessonIds, ['s0-l2'])
  assert.equal(saveProgress(migrated), true)
  assert.equal(data.get(currentKey + '_unreadable'), '{broken')
  assert.deepEqual(loadProgress(), migrated)
})

test('many retries preserve the oldest and newest daily assessment, variant and sound settings', () => {
  let p = createDefaultProgress()
  p.audio = { volume: 0, room: 55, touch: 'firm', keyNoise: false }
  for (let i = 0; i < 65; i++) {
    const date = new Date(2026, 0, i === 0 ? 1 : 2, 13, 0, i)
    p = recordLesson(p, {
      at: date.toISOString(),
      lessonId: 's0-l3',
      variant: i,
      assisted: i === 1,
      passed: true,
      correct: 8,
      total: 8,
    })
  }
  const restored = parseProgress(JSON.stringify(p))
  assert.deepEqual(restored, p)
  assert.deepEqual(
    restored.lessonAttempts.slice(-2).map((a) => a.variant),
    [1, 0]
  )
  assert.equal(restored.lessonAttempts[0].variant, 64)
  assert.equal(restored.lessonAttempts.length, 32)
  assert.equal(getStreakDays(mark(createDefaultProgress(), 'lesson', day), new Date(2026, 0, 1)), 1)
})

test('practising a short passage 120 times keeps the earlier whole piece available for comparison', () => {
  const earlier = take({ mode: 'playalong', fullSong: true, target: 30, correct: 30, end: 8, onTime: 28 })
  let p = recordSong(createDefaultProgress(), earlier)
  for (let i = 0; i < 120; i++) p = recordSong(p, take({ at: '2026-01-02T04:00:00Z' }))
  assert.equal(p.history.length, 101)
  assert.deepEqual(parseProgress(JSON.stringify(p)).history.at(-1), earlier)
})

test('storage failures return a fresh profile and an explicit save failure', (t) => {
  const fail = () => {
    throw new Error('storage unavailable')
  }
  useStorage(t, { getItem: fail, setItem: fail })
  assert.deepEqual(loadProgress(), createDefaultProgress())
  assert.equal(saveProgress(createDefaultProgress()), false)
})

test('auto-timing carries seconds, preserves earlier activities and skips externally timed seconds', () => {
  const p = mark(createDefaultProgress(), 'lesson', day)
  const first = recordSong(p, take({ durationSec: 50 }), undefined, day)
  const both = recordSong(first, take({ durationSec: 16 }), undefined, day)
  assert.equal(both.dailyMinutesByDate[day], 1)
  assert.equal(both.dailySeconds[day], 6)
  assert.deepEqual(both.dailyChecklistByDate[day], { lesson: true, drill: false, song: true })
  assert.equal(first.dailySeconds[day], 50)
  const timer = recordSong(addTime(both, 22, day), take(), 0, day)
  assert.equal(timer.dailySeconds[day], 28)
  assert.equal(timer.songStats[ode].sessions, 3)
  assert.equal(timer.songStats[ode].mastered, false)
  assert.equal(timer.songStats[ode].bestFullAccuracy, undefined)
  assert.equal(recordSong(timer, take({ correct: 0, missed: 8, accuracy: 0 })), timer)
})

test('local day boundaries and streaks include short practices over New Year', () => {
  const p = addTime(addTime(createDefaultProgress(), 59, '2025-12-31'), 12, day)
  const today = new Date(2026, 0, 2, 12)
  const week = recentDays(p, 3, today)
  assert.deepEqual(
    week.map((d) => d.key),
    ['2025-12-31', day, '2026-01-02']
  )
  assert.deepEqual(
    week.map((d) => d.seconds),
    [59, 12, 0]
  )
  assert.equal(getStreakDays(p, today), 2)
  assert.equal(getStreakDays(p, new Date(2026, 0, 3, 12)), 0)
})

test('new learner gets the guided first phrase, next lesson and a plan that fits each goal', () => {
  const p = createDefaultProgress()
  const plan = makePlan(p)
  assert.equal(plan.beginner, true)
  assert.equal(plan.lesson.id, 's0-l1')
  assert.equal(plan.song.id, ode)
  assert.equal(plan.drill, 'sight')
  assert.deepEqual(plan.preset, { start: 1, end: 2, mode: 'wait', guide: 'full', hand: 'right' })
  for (const goal of [5, 15, 30]) {
    const next = makePlan({ ...p, goal, completedLessonIds: ['s0-l1'] })
    assert.equal(
      next.minutes.reduce((a, b) => a + b),
      goal
    )
    assert.equal(next.lesson.id, 's0-l2')
  }
})

test('the most recent trouble spot selects the song, preceding measure and rhythm warm-up', () => {
  const p = createDefaultProgress()
  const weak = take({
    songId: breeze,
    mode: 'playalong',
    hand: 'left',
    start: 2,
    end: 4,
    correct: 2,
    target: 3,
    missed: 1,
    accuracy: 67,
    weakMeasure: 4,
  })
  const plan = makePlan(recordSong(p, weak, undefined, day))
  assert.equal(plan.song.id, breeze)
  assert.deepEqual(plan.preset, {
    start: 3,
    end: 4,
    speed: 0.7,
    guide: 'full',
    mode: 'playalong',
    hand: 'left',
  })
  assert.equal(plan.drill, 'rhythm')
  const first = retryPreset(take({ weakMeasure: 1, speed: 0.5 }))
  assert.deepEqual([first.start, first.end, first.speed], [1, 1, 0.5])
})

test('only a clean replay of the same passage and hand resolves a rhythm problem', () => {
  const left = take({
    songId: breeze,
    mode: 'playalong',
    hand: 'left',
    start: 3,
    end: 4,
    target: 2,
    correct: 2,
  })
  const weak = { ...left, weakMeasure: 4, weakReason: '拖拍' }
  const other = take({ weakMeasure: 2, wrong: 1, accuracy: 89 })
  for (const change of [
    { mode: 'wait' },
    { songId: ode },
    { start: 1, end: 2 },
    { hand: 'right' },
    { fromSeek: true },
    { wrong: 1, accuracy: 67 },
    { missed: 1, accuracy: 50 },
  ]) {
    assert.deepEqual(weakSpots([{ ...left, ...change }, weak]), [weak])
  }
  assert.deepEqual(weakSpots([left, weak, other]), [other])
  assert.deepEqual(weakSpots([{ ...left, hand: 'both' }, weak]), [])
  assert.deepEqual(weakSpots([weak, left, weak]), [weak])
})

test('a one-hand pickup can be resolved within a two-hand song, but a two-hand bar needs both', () => {
  for (const songId of ['starlight-relay', 'fur-elise', breeze]) {
    const weak = take({ songId, hand: 'both', wrong: 1, weakMeasure: 1 })
    const retry = settingsFor(getSongById(songId), 'full', retryPreset(weak))
    assert.equal(retry.hand, songId === breeze ? 'both' : 'right')
    assert.deepEqual(weakSpots([take({ songId, ...retry }), weak]), [])
    if (songId === breeze) assert.deepEqual(weakSpots([take({ songId }), weak]), [weak])
  }
})

test('a full accurate take fades the guide and offers a fresh melody, unless a pitch needs review', () => {
  const p = recordSong(
    createDefaultProgress(),
    take({ end: 8, target: 30, correct: 30, fullSong: true }),
    undefined,
    day
  )
  const plan = makePlan(p)
  assert.equal(plan.challenge, true)
  assert.equal(plan.preset.guide, 'landmark')
  assert.equal(plan.drill, 'transfer')
  p.sightReadingStats.mistakeCounts = { 62: 1, 65: 3 }
  const review = makePlan(p)
  assert.equal(review.drill, 'sight')
  assert.match(review.detail, /F4/)
})
