import test from 'node:test'
import assert from 'node:assert/strict'
import { REPERTOIRE } from '../src/data/repertoire.ts'
import { availableHands, buildPlan, PracticeTake, settingsFor } from '../src/lib/practice.ts'

const [ode, breeze] = REPERTOIRE
const timed = { mode: 'playalong', speed: 0.75, guide: 'pure' }
const fresh = (song, opts = {}, seek) =>
  new PracticeTake(buildPlan(song, settingsFor(song, 'full', opts), seek))
const playAll = (take, offset = 0) => {
  const { start, targets, beatMs, end } = take.plan
  for (const n of targets) {
    assert.equal(take.strike(n.midi, (n.startBeat - start) * beatMs + offset), 'hit')
  }
  return take.review((end - start) * beatMs).session
}

test('an empty hand never earns full marks', () => {
  assert.deepEqual(availableHands(ode, 1, 8), ['right'])
  assert.equal(settingsFor(ode, 'full', { hand: 'left' }).hand, 'right')
  const noTargets = buildPlan(ode, { ...settingsFor(ode, 'full', timed), hand: 'left' })
  assert.equal(new PracticeTake(noTargets).review(1000), null)
  assert.equal(fresh(ode, timed).review(1000).session.accuracy, 0)
})

test('synchronous chord events advance once, ignoring repeated pitches within the chord', () => {
  const take = fresh(breeze)
  assert.equal(take.strike(64, 2), 'hit')
  assert.equal(take.strike(64, 2), 'ignore')
  assert.equal(take.index, 0)
  assert.equal(take.strike(48, 2), 'hit')
  assert.equal(take.index, 1)
  assert.equal(take.matched.size, 2)
  assert.equal(take.review(100).session.wrong, 0)
})

test('waiting grades pitch and hesitation, never promotes a partial take', () => {
  const tail = fresh(ode, {}, 30)
  const result = playAll(tail)
  assert.equal(result.target, 1)
  assert.equal(result.fromSeek, true)
  assert.equal(result.start, 8)
  assert.equal(result.fullSong, false)
  assert.equal(result.mastered, false)
  const first = fresh(ode, { start: 1, end: 2 })
  assert.equal(first.plan.targets.length, 8)
  assert.equal(first.strike(62, 2), 'wrong')
  const report = playAll(first)
  assert.equal(report.weakMeasure, 1)
  assert.equal(report.accuracy, 89)
  assert.equal(report.fullSong, false)
  const paused = fresh(ode, { start: 4, end: 4 })
  paused.strike(64, 4100)
  paused.strike(62, 4300)
  paused.strike(62, 5000)
  assert.match(paused.review(5100).session.weakReason, /停顿/)
})

test('mastery requires the whole score, sufficient tempo and independent reading', () => {
  for (const song of REPERTOIRE) {
    const pass = playAll(fresh(song, timed))
    assert.equal(pass.mastered, true, song.id)
    assert.equal(pass.correct, song.notes.length)
  }
  for (const opts of [
    { hand: 'left' },
    { end: 4 },
    { speed: 0.6 },
    { guide: 'landmark' },
    { mode: 'wait' },
  ]) {
    assert.equal(playAll(fresh(breeze, { ...timed, ...opts })).mastered, false)
  }
  assert.equal(fresh(breeze, { mode: 'listen' }).review(300), null)
})

test('timed strikes prefer the nearest unmatched pitch and exclude genuinely early count-in taps', () => {
  const take = fresh(ode, timed)
  assert.equal(take.strike(64, -500), 'ignore')
  assert.equal(take.strike(64, -90), 'hit')
  const { beatMs } = take.plan
  assert.equal(take.strike(62, 13.8 * beatMs), 'hit')
  const target = take.plan.targets.find((n) => n.startBeat === 14)
  assert.ok(take.matched.has(target.id))
  assert.equal(take.review(40000).session.missed, 28)
  assert.equal(take.review(40000).session.missed, 28)
  const late = playAll(fresh(ode, timed), 160)
  assert.equal(late.accuracy, 100)
  assert.equal(late.mastered, false)
  assert.match(late.weakReason, /拖拍/)
})
