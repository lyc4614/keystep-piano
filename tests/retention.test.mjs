import test from 'node:test'
import assert from 'node:assert/strict'
import { lessonReviews, nextReview, periodReview } from '../src/lib/retention.ts'
import { createDefaultProgress, dateKey } from '../src/lib/storage.ts'

// Exercise a leap day and a month boundary using local dates for any system time zone.
const day = (offset, hour = 12, minute = 0) => new Date(2028, 1, 28 + offset, hour, minute)
const at = (...args) => day(...args).toISOString()
const profile = (...attempts) => ({ ...createDefaultProgress(), lessonAttempts: attempts.reverse() })
const id = 's0-l1'
const passed = (offset, options = {}) => ({
  lessonId: id,
  at: at(offset),
  correct: 3,
  total: 3,
  passed: true,
  assisted: false,
  ...options,
})
const assisted = (offset) => passed(offset, { assisted: true })
const failed = (offset) => passed(offset, { passed: false, correct: 1 })

test('reading, guided work and independent work remain distinct, and only due checks enter the plan', () => {
  const p = profile(
    assisted(0),
    failed(1),
    passed(2, { lessonId: 's0-l2' }),
    passed(6, { lessonId: 's1-l1' })
  )
  p.completedLessonIds = ['s0-l1', 's0-l3', 's0-l2']
  assert.equal(nextReview(p, day(0)), undefined)
  assert.match(nextReview(profile(failed(0)), day(1, 7)).reason, /还没通过/)
  assert.equal(nextReview(p, day(1)), undefined)
  assert.deepEqual(
    lessonReviews(p, day(2)).map((l) => [l.lessonId, l.state]),
    [
      [id, 'retry'],
      ['s0-l2', 'independent'],
      ['s0-l3', 'read'],
    ]
  )
  assert.equal(nextReview(p, day(5)).lessonId, id)
  assert.match(nextReview(profile(assisted(0)), day(1)).reason, /提示/)
  assert.equal(nextReview({ ...profile(), completedLessonIds: [id] }, day(3)), undefined)
})

test('local midnight advances the review day and only an independent first try can extend spacing', () => {
  const first = passed(0, { at: at(0, 23, 59) })
  // One minute apart, still on different calendar days.
  const p = profile(first, passed(1, { at: at(1, 0, 0) }), passed(1), passed(2))
  assert.equal(lessonReviews(p, day(2))[0].state, 'retained')
  assert.equal(nextReview(p, day(3)), undefined)
  assert.equal(nextReview(p, day(4)).lessonId, id)
  const replay = profile(first, assisted(1), passed(1), passed(1))
  const review = lessonReviews(replay, day(1))[0]
  assert.equal(review.state, 'independent')
  assert.deepEqual(
    review.recalls.map((r) => r.success),
    [false]
  )
  assert.equal(nextReview(replay, day(2)).lessonId, id)
  const late = lessonReviews(profile(first, passed(9)), day(9))[0]
  assert.equal(late.untilDue, 3)
})

test('consecutive spaced recalls extend to 28 days and a miss schedules next-day remediation', () => {
  const milestones = [0, 1, 4, 11, 25, 53]
  const p = profile(...milestones.map((offset) => passed(offset)))
  assert.deepEqual(
    milestones.map((offset) => lessonReviews(p, day(offset))[0].untilDue),
    [1, 3, 7, 14, 28, 28]
  )
  assert.equal(nextReview(p, day(80)), undefined)
  p.lessonAttempts.unshift(failed(81))
  assert.equal(lessonReviews(p, day(81))[0].state, 'retry')
  assert.equal(nextReview(p, day(82)).lessonId, id)
  const report = periodReview(p, 28, day(81))
  assert.equal(report.current.recalls, 1)
  assert.equal(report.current.retained, 0)
  assert.equal(report.previous.recalls, 1)
  assert.equal(report.previous.retained, 1)
})

test('7 and 28 day windows count local days once, include partial minutes, and never manufacture previous scores', () => {
  const p = profile()
  const fresh = periodReview(p, 7, day(6))
  assert.equal(fresh.song, undefined)
  assert.equal(fresh.current.days, 0)
  assert.equal(fresh.previous.recalls, 0)
  p.dailyMinutesByDate[dateKey(day(-1))] = 5
  p.dailySeconds[dateKey(day(0))] = 23
  p.dailyChecklistByDate[dateKey(day(1))] = { drill: true, song: false, lesson: false }
  p.transfers = [
    { correct: 3, total: 8, at: at(0) },
    { correct: 8, total: 8, at: at(6) },
    { correct: 0, total: 8, at: at(7) },
  ]
  const week = periodReview(p, 7, day(6))
  assert.deepEqual(
    [week.current.seconds, week.current.days, week.current.sight, week.current.phrases],
    [23, 3, 11, 2]
  )
  assert.deepEqual([week.previous.seconds, week.previous.days, week.previous.phrases], [300, 1, 0])
  assert.equal(week.current.chart[0].key, dateKey(day(0)))
  const month = periodReview(p, 28, day(6))
  assert.deepEqual([month.current.seconds, month.current.days, month.current.chart.length], [323, 4, 28])
  assert.equal(month.previous.days, 0)
})

const take = (offset, overrides = {}) => ({
  songId: 'ode-to-joy',
  hand: 'right',
  mode: 'playalong',
  guide: 'pure',
  speed: 0.75,
  fullSong: true,
  target: 30,
  correct: 25,
  wrong: 2,
  onTime: 19,
  at: at(offset),
  ...overrides,
})

test('a cycle compares only the first matching daily whole performance and leaves legacy timing blank', () => {
  const p = profile()
  p.history = [
    take(6, { speed: 1 }),
    take(6, { guide: 'full' }),
    take(6, { songId: 'morning-breeze', hand: 'both' }),
    take(6, { mode: 'wait' }),
    take(6, { fromSeek: true }),
    take(6, { fullSong: false }),
    take(6, { hand: 'left' }),
    take(4, { at: at(4, 18), correct: 30, onTime: 30 }),
    take(4),
    take(0, { onTime: 0 }),
    take(-1, { onTime: undefined }),
    take(-8, { correct: 30 }),
  ]
  const { song, current, previous } = periodReview(p, 7, day(6))
  assert.deepEqual([song.songId, song.speed, song.guide, song.hand], ['ode-to-joy', 0.75, 'pure', 'right'])
  assert.deepEqual(
    [current.takes, current.hits, current.attempts, current.timedTargets, current.onTime],
    [2, 50, 64, 60, 19]
  )
  assert.deepEqual([previous.takes, previous.attempts, previous.timedTargets], [1, 32, 0])
})
