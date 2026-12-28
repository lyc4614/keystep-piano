import test from 'node:test'
import assert from 'node:assert/strict'
import { ALL_LESSONS } from '../src/data/curriculum.ts'
import { getLaptopKeyForMidi } from '../src/lib/musicTheory.ts'
import {
  assessGroup,
  assessTaps,
  buildChallenge,
  correction,
  HALF_BEAT_MS,
  lessonSkills,
  qualifies,
} from '../src/data/lessonChallenges.ts'

test('all lessons have an assessment, a hint, a correction and an offline exercise', () => {
  assert.deepEqual(Object.keys(lessonSkills).sort(), ALL_LESSONS.map((l) => l.id).sort())
  for (const { id } of ALL_LESSONS) {
    for (const field of ['title', 'task', 'hint', 'repair', 'away'])
      assert.ok(lessonSkills[id][field].length > 4)
    for (let variant = 0; variant < 8; variant++) {
      const game = buildChallenge(id, variant)
      if (game.type === 'listen') {
        assert.equal(game.questions.length, 4)
        assert.equal(new Set(game.questions.map((q) => q.answer)).size, 2)
        for (const q of game.questions) {
          assert.ok(q.events.length >= 2)
          assert.ok(q.events.every((e) => e.seconds > 0 && e.velocity > 0 && e.velocity <= 1 && e.at >= 0))
        }
      } else if (game.type === 'play') {
        assert.ok(game.groups.length >= 3)
        assert.equal(game.groups.flat().length, game.notes.length)
        for (const n of game.notes) {
          assert.ok(
            game.ranges.some(([lo, hi]) => n.midi >= lo && n.midi <= hi),
            id + ' ' + n.midi
          )
          assert.ok(getLaptopKeyForMidi(n.midi), id)
          assert.ok(n.startBeat >= 0 && n.startBeat + n.duration <= 8)
        }
        assert.ok(
          qualifies(
            game.groups.map((group, index) =>
              assessGroup(
                group,
                group.map((n) => ({ midi: n.midi, ms: index * 500 })),
                index
              )
            )
          )
        )
      } else {
        assert.ok(
          qualifies(
            assessTaps(
              game.slots,
              game.slots.map((s) => s * HALF_BEAT_MS)
            )
          )
        )
      }
    }
  }
})
test('mistake previews retain the original pitches and spacing across the bar line', () => {
  const game = buildChallenge('s2-l1')
  const clip = correction(game, 2)
  assert.equal(clip.label, '听第 2–4 组')
  assert.deepEqual(
    clip.events.map((e) => e.midi),
    [43, 74, 45, 72, 40, 71]
  )
  assert.deepEqual(
    clip.events.map((e) => e.at),
    [0, 0, 1300, 1300, 2600, 2600]
  )
  const audio = buildChallenge('s2-l4')
  assert.equal(correction(audio, 1).events, audio.questions[1].events)
  const pulse = buildChallenge('s1-l2')
  assert.deepEqual(
    correction(pulse, 0).events.map((e) => e.at),
    pulse.slots.map((slot) => slot * HALF_BEAT_MS)
  )
})

test('both hands can arrive in either order, but slow or wrong pairs do not pass', () => {
  const group = buildChallenge('s1-l4').groups[0]
  const answer = (low, ms) =>
    assessGroup(
      group,
      [
        { midi: 64, ms: 0 },
        { midi: low, ms },
      ],
      0
    )
  assert.ok(answer(48, 250).correct)
  assert.ok(!answer(48, 251).correct)
  assert.ok(!answer(47, 100).correct)
  assert.ok(!answer(64, 60).correct)
  assert.ok(!qualifies([]))
})
test('the half-beat assessment counts misses, extra taps and excessive timing error', () => {
  const target = [0, 1, 4]
  assert.ok(qualifies(assessTaps(target, [-150, 540, 1600])))
  for (const times of [[0, 400], [0, 400, 440, 1600], [0, 400, 1751], [0, 240, 1600], []]) {
    assert.ok(!qualifies(assessTaps(target, times)))
  }
})
test('ear-training answer keys follow the actual velocity, chord quality and overlap', () => {
  for (const q of buildChallenge('s0-l1').questions) assert.equal(q.events[q.answer].velocity, 0.86)
  for (const q of buildChallenge('s2-l2').questions)
    assert.equal(q.events[2].midi - q.events[1].midi, 4 - q.answer)
  for (const q of buildChallenge('s2-l4').questions) assert.equal(q.events[0].seconds > 1.5, !!q.answer)
  for (const q of buildChallenge('s3-l2').questions) assert.equal(q.events[q.answer].velocity, 0.9)
})
test('the final independent assessment draws a different melody and two simultaneous pairs', () => {
  let prev
  for (let i = 0; i < 20; i++) {
    const game = buildChallenge('s4-l1', i, prev)
    assert.notDeepEqual(game.notes, prev?.notes)
    assert.equal(game.groups.length, 8)
    assert.deepEqual(
      game.groups.filter((g) => g.length === 2).map((g) => g[0].startBeat),
      [0, 4]
    )
    prev = game
  }
})
