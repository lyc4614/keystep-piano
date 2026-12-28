import test from 'node:test'
import { engrave, scoreGrid, staffLayout, SPACE } from '../src/lib/engraving.ts'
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

test('eighth pairs in Für Elise share a shallow beam without crossing hands, rests or quarter beats', () => {
  const song = REPERTOIRE.find((s) => s.id === 'fur-elise')
  const columns = engrave(song.notes, 3, 0)
  const beams = columns.filter((c) => c.beamTo)
  assert.equal(beams.length, 17)
  for (const a of beams) {
    const b = columns.find((g) => g.clef === a.clef && g.beat === a.beamTo.beat)
    assert.equal(a.duration, 0.5)
    assert.equal(b.duration, 0.5)
    assert.equal(a.hand, b.hand)
    assert.equal(a.up, b.up)
    assert.equal(a.beat + 0.5, b.beat)
    assert.equal(Math.floor(a.beat), Math.floor(b.beat))
    assert.equal(b.stemEnd, a.beamTo.y)
    assert.ok(Math.abs(b.stemEnd - a.stemEnd) <= SPACE / 2)
  }
  assert.equal(columns.find((c) => c.beat === 7.5 && c.clef === 'treble').beamed, false)
  assert.equal(
    engrave(REPERTOIRE[0].notes, 4, 0).some((c) => c.beamed),
    false
  )
})

test('chord stems span every tone, dotted chords use distinct spaces and seconds alternate sides', () => {
  const summer = REPERTOIRE.find((s) => s.id === 'summer-afternoon')
  const chords = engrave(summer.notes, 4, 0).filter((c) => c.clef === 'bass')
  assert.equal(chords.length, 15)
  for (const c of chords) {
    assert.equal(c.heads.length, 2)
    if (c.duration === 4) continue
    assert.equal(c.stemStart, c.up ? c.low : c.high)
    assert.ok(c.up ? c.stemEnd < c.high : c.stemEnd > c.low)
  }
  const sample = [61, 63, 64].map((midi, i) => ({
    ...summer.notes[0],
    id: 'n' + i,
    midi,
    duration: 3,
    clef: 'treble',
    hand: 'right',
  }))
  const [group] = engrave(sample, 4, 0)
  assert.deepEqual(
    group.heads.map((h) => h.dx),
    [0, 12, 0]
  )
  assert.notEqual(group.heads[0].signX, group.heads[1].signX)
  const grid = scoreGrid(sample, 4, 1, [group])
  assert.ok(group.heads.every((h) => grid.xAt(0) + h.signX >= 8))
  assert.equal(new Set(group.heads.map((h) => h.dotY)).size, 3)
  for (const h of group.heads) assert.equal(Math.abs(h.dotY % SPACE), SPACE / 2)
})

test('both staves agree on playback and seek positions across every subdivision and final bar', () => {
  for (const s of REPERTOIRE) {
    const meter = s.timeSignature[0]
    const grid = scoreGrid(s.notes, meter, s.totalMeasures)
    for (let beat = 0; beat < meter * s.totalMeasures; beat += 0.5) {
      const x = grid.xAt(beat),
        m = Math.floor(beat / meter)
      assert.equal(grid.beatAt(x), beat, s.id)
      assert.ok(x >= grid.bars[m] && x < grid.bars[m + 1])
      assert.ok(grid.xAt(beat + 0.5) > x)
    }
    assert.equal(grid.xAt(meter * s.totalMeasures), grid.width)
    for (const n of s.notes)
      assert.ok(grid.bars[Math.floor(n.startBeat / meter) + 1] - grid.xAt(n.startBeat) >= 20)
  }
})

test('finger and label lanes clear stem and ledger extents in every library arrangement', () => {
  for (const s of REPERTOIRE) {
    const columns = engrave(s.notes, s.timeSignature[0], s.keySigSharps)
    assert.equal(columns.flatMap((c) => c.heads).length, s.notes.length)
    const { rows, height } = staffLayout(columns, [...new Set(columns.map((c) => c.clef))], true, false, true)
    for (const row of rows) {
      for (const c of row.groups) {
        const bottom = Math.max(c.low, c.duration < 4 ? c.stemEnd : 0)
        const top = Math.min(c.high, c.duration < 4 ? c.stemEnd : 0)
        assert.ok(row.labelY - bottom >= 15, s.id)
        if (row.clef === 'treble' && c.fingers) assert.ok(top - row.fingerY >= 10, s.id)
        if (row.clef === 'bass') assert.ok(row.y + top >= rows[0].y + rows[0].labelY + 12, s.id)
        assert.ok(row.y + row.labelY < height)
      }
    }
  }
})

test('rendered pure scores and compact cards never print answer labels, chord symbols or hints', async (t) => {
  const { createServer } = await import('vite')
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const vite = await createServer({
    logLevel: 'error',
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(async () => vite.close())
  const { GrandStaff } = await vite.ssrLoadModule('/src/components/GrandStaff.tsx')
  for (const s of REPERTOIRE) {
    for (const compact of [false, true]) {
      const html = renderToStaticMarkup(createElement(GrandStaff, { ...s, guideLevel: 'pure', compact }))
      const labels = [...html.matchAll(/<text\b[^>]*>(.*?)<\/text>/g)].map((m) => m[1])
      assert.ok(
        labels.every((label) => /^\d+$/.test(label)),
        s.id
      )
      assert.doesNotMatch(html, /NaN|undefined|Infinity/)
      assert.equal((html.match(/<ellipse\b[^>]*fill="currentColor"/g) ?? []).length, s.notes.length)
    }
  }
})
