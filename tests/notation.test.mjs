import test from 'node:test'
import assert from 'node:assert/strict'
import { REPERTOIRE } from '../src/data/repertoire.ts'
import { getLaptopKeyForMidi, getLaptopKey, LAPTOP_KEY_OFFSETS } from '../src/lib/musicTheory.ts'
import { writtenAccidentals, staffRests } from '../src/lib/notation.ts'

test('every song and every pitch E2 through A5 round-trips through the computer keyboard', () => {
  const check = (midi, label) => {
    const key = getLaptopKeyForMidi(midi)
    assert.ok(key, label)
    assert.equal(48 + LAPTOP_KEY_OFFSETS[getLaptopKey({ code: '', key })], midi, label)
  }
  for (let m = 40; m <= 81; m++) check(m, String(m))
  for (const song of REPERTOIRE) {
    for (const n of song.notes) check(n.midi, song.id + ' / ' + n.id)
  }
  assert.deepEqual(
    [48, 60, 72].map((m) => getLaptopKeyForMidi(m)),
    ['Z', 'Q', 'I']
  )
})

test('Shift pedal, symbols and Chinese punctuation leave the physical key intact', () => {
  assert.equal(getLaptopKey({ code: 'Semicolon', key: '；' }), ';')
  assert.equal(getLaptopKey({ code: 'Digit4', key: '$' }), '4')
  assert.equal(getLaptopKey({ code: 'BracketRight', key: '}' }), ']')
  assert.equal(getLaptopKey({ code: 'ShiftLeft', key: 'Shift' }), '')
})

test('Für Elise needs a natural on D5 in measures 2 and 6', () => {
  const { notes } = REPERTOIRE.find((song) => song.id === 'fur-elise')
  const signs = writtenAccidentals(notes, 3, 0)
  const naturals = notes.filter((n) => signs.get(n.id) === '♮')
  assert.deepEqual(
    naturals.map((n) => [n.startBeat, n.midi]),
    [
      [5, 74],
      [17, 74],
    ]
  )
})

test('G major uses its signature and restores F sharp after a natural, separately per bar, octave and staff', () => {
  const { notes } = REPERTOIRE.find((song) => song.id === 'night-voyage')
  assert.equal(writtenAccidentals(notes, 4, 1).size, 0)
  const sequence = [65, 65, 66, 65, 66].map((midi, i) => ({
    id: 'n' + i,
    midi,
    startBeat: i,
    clef: 'treble',
  }))
  sequence.push({ id: 'bass', midi: 66, startBeat: 1, clef: 'bass' })
  sequence.push({ id: 'octave', midi: 78, startBeat: 1, clef: 'treble' })
  assert.deepEqual(
    [...writtenAccidentals(sequence.reverse(), 4, 1)],
    [
      ['n0', '♮'],
      ['n2', '♯'],
      ['n3', '♮'],
    ]
  )
})

test('a silent 3/4 bar has one whole rest, an upbeat has a half rest, and chord tones do not consume extra beats', () => {
  const { notes } = REPERTOIRE.find((song) => song.id === 'fur-elise')
  assert.deepEqual(staffRests(notes, 'treble', 3, 9)[0], { startBeat: 0, duration: 2, fullMeasure: false })
  const bass = staffRests(notes, 'bass', 3, 9)
  assert.deepEqual(bass[0], { startBeat: 0, duration: 3, fullMeasure: true })
  assert.equal(
    bass.some((r) => r.startBeat >= 24),
    false
  )
  assert.deepEqual(staffRests(REPERTOIRE[0].notes, 'treble', 4, 8), [])
})
