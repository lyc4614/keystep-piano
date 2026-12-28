import test from 'node:test'
import assert from 'node:assert/strict'
import { CURRICULUM, ALL_LESSONS } from '../src/data/curriculum.ts'
import { REPERTOIRE } from '../src/data/repertoire.ts'
import {
  getPitchInfo,
  getLaptopKeyForMidi,
  LAPTOP_KEY_OFFSETS,
  CHORD_ROOTS,
  CHORD_TYPES,
} from '../src/lib/musicTheory.ts'
import {
  makePhrase,
  countCorrect,
  rhythmScore,
  chordSpelling,
  openingSightQuestion,
  SIGHT_SCOPES,
} from '../src/lib/learningExercises.ts'

test('first sight-reading question follows the strongest error into its actual scope', () => {
  for (const [midi, id, clef, accidentalPref] of [
    [48, 'bass-start', 'bass'],
    [53, 'bass-start', 'bass'],
    [67, 'treble-start', 'treble'],
    [79, 'treble-full', 'treble'],
    [66, 'accidentals', 'treble', 'sharp'],
    [70, 'accidentals', 'treble', 'flat'],
    [63, 'accidentals', 'treble', 'flat'],
  ]) {
    const result = openingSightQuestion({ 60: 1, [midi]: 3 })
    assert.equal(result.scope, id)
    assert.equal(result.question.midi, midi)
    assert.equal(result.question.clef, clef)
    assert.equal(result.question.accidentalPref, accidentalPref)
    assert.ok(SIGHT_SCOPES.find((s) => s.id === id).pool.includes(result.question))
  }
  assert.equal(openingSightQuestion({ 9: 8, 53: 2 }).question.midi, 53)
  assert.equal(openingSightQuestion({ 53: 0 }).scope, 'treble-start')
  assert.equal(openingSightQuestion({}).scope, 'treble-start')
})

test('all lesson links and keyboard targets are reachable', () => {
  assert.equal(CURRICULUM.length, 5)
  assert.equal(new Set(ALL_LESSONS.map((l) => l.id)).size, ALL_LESSONS.length)
  assert.deepEqual(
    ALL_LESSONS.find((l) => l.id === 's0-l2')
      .blocks.find((b) => b.type === 'keyboard-demo')
      .targetMidis.map((m) => getLaptopKeyForMidi(m)),
    ['Z', 'Q', 'I']
  )
  for (const lesson of ALL_LESSONS) {
    const link = lesson.practiceLink
    if (link?.type === 'song') assert.ok(REPERTOIRE.some((s) => s.id === link.songId))
    if (link?.type === 'drill') assert.ok(['transfer', 'sight', 'rhythm', 'chord'].includes(link.drill))
    for (const block of lesson.blocks) {
      if (block.type !== 'keyboard-demo') continue
      for (const midi of [...block.highlightMidis, ...(block.targetMidis || [])]) {
        assert.ok(midi >= block.range[0] && midi <= block.range[1])
        assert.equal(48 + LAPTOP_KEY_OFFSETS[getLaptopKeyForMidi(midi).toLowerCase()], midi)
      }
    }
  }
})

test('each fresh phrase covers five white keys in two measures without repeating the previous melody', () => {
  let prior = []
  for (let trial = 0; trial < 64; trial++) {
    const notes = makePhrase(prior)
    assert.notDeepEqual(notes, prior)
    assert.ok(notes.every((n) => !n.hint && !n.finger && !n.chordSymbol))
    assert.deepEqual(
      notes.map((n) => n.startBeat),
      [0, 1, 2, 3, 4, 5, 6, 7]
    )
    const answers = notes.map((n) => n.midi)
    assert.deepEqual([...new Set(answers)].sort(), [60, 62, 64, 65, 67])
    assert.equal(countCorrect(notes, answers), 8)
    answers[5] += 1
    assert.equal(countCorrect(notes, answers), 7)
    assert.equal(countCorrect(notes, []), 0)
    prior = notes
  }
})

test('rhythm scores account for misses, extra taps and signed timing errors', () => {
  const precise = [{ offsetMs: 3 }, { offsetMs: -22 }]
  assert.equal(rhythmScore(precise, 2, 0), 100)
  assert.equal(rhythmScore(precise, 4, 0), 50)
  assert.equal(rhythmScore(precise, 2, 1), 67)
  assert.equal(rhythmScore([{ offsetMs: -130 }, { offsetMs: 150 }], 2, 0), 60)
  assert.equal(rhythmScore([], 4, 0), 0)
  assert.equal(rhythmScore([], 0, 0), 0)
})

test('chord explorer spells thirds, suspensions and sevenths by degree', () => {
  for (const chord of CHORD_TYPES) {
    for (const root of CHORD_ROOTS) {
      const base = getPitchInfo(root.midi)
      const steps = chord.intervals.map((iv) => {
        const midi = root.midi + iv
        return getPitchInfo(midi, chordSpelling(base, getPitchInfo(midi))).diatonicStep - base.diatonicStep
      })
      assert.deepEqual(steps, [0, chord.id === 'sus4' ? 3 : 2, 4, 6].slice(0, chord.intervals.length))
    }
  }
})
