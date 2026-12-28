import { getPitchInfo, isLandmarkMidi } from './musicTheory.ts'
import { writtenAccidentals } from './notation.ts'
import type { Clef, NoteEvent } from '../types/music'

export const SPACE = 11
export const STAFF_HEIGHT = 4 * SPACE
const MIDDLE = STAFF_HEIGHT / 2
const HALF = SPACE / 2
const STEM = 3 * SPACE
const HEAD = 6

export function staffY(step: number, clef: Clef) {
  return ((clef === 'treble' ? 38 : 26) - step) * HALF
}

// The two staves share the same time axis. Allow extra space only on beats
// containing subdivisions; use the same mapping for playback, rests and seeking.
export function scoreGrid(
  notes: readonly NoteEvent[],
  meter: number,
  count: number,
  columns: NoteColumn[] = []
) {
  const beats = count * meter
  const split = new Set(
    notes
      .filter((n) => !Number.isInteger(n.startBeat) || n.duration === 0.5)
      .map((n) => Math.floor(n.startBeat))
  )
  const starts = [0]
  // Accidentals in a stacked chord can extend farther left than the standard
  // opening margin. Reserve the extra width on both staves together.
  const pads = new Map<number, number>()
  for (const c of columns) {
    if (c.beat % meter !== 0) continue
    const left = Math.min(...c.heads.map((h) => h.signX))
    pads.set(c.beat, Math.max(pads.get(c.beat) ?? 0, -left - 16))
  }
  const centers: number[] = []
  for (let i = 0; i < beats; i++) {
    const width = split.has(i) ? ((i + 1) % meter === 0 ? 88 : 78) : 58
    const pad = pads.get(i) ?? 0
    centers.push(starts[i] + 24 + pad)
    starts.push(starts[i] + width + pad)
  }
  const bars = Array.from({ length: count + 1 }, (_, i) => starts[i * meter])
  const width = starts[beats]
  const xAt = (beat: number) => {
    if (beat >= beats) return width
    const i = Math.floor(Math.max(0, beat))
    const left = centers[i]
    const right = centers[i + 1] ?? width
    // Keep the second eighth before the barline even if the next chord needs extra room.
    if (split.has(i)) {
      const mid = left + (starts[i + 1] - left + 24) / 2
      return beat - i <= 0.5
        ? left + (mid - left) * 2 * (beat - i)
        : mid + (right - mid) * 2 * (beat - i - 0.5)
    }
    return left + (right - left) * (Math.max(0, beat) - i)
  }
  const beatAt = (x: number) => {
    for (let t = 0.5; t < beats; t += 0.5) {
      if (x < (xAt(t - 0.5) + xAt(t)) / 2) return t - 0.5
    }
    return beats - 0.5
  }
  return { xAt, beatAt, bars, width }
}

function makeColumn(notes: NoteEvent[], signs: ReturnType<typeof writtenAccidentals>) {
  const sorted = [...notes].sort((a, b) => a.midi - b.midi)
  const { clef, hand, startBeat: beat, duration } = sorted[0]
  const heads = sorted.map((note) => {
    const pitch = getPitchInfo(note.midi, note.accidentalPref)
    return {
      note,
      pitch,
      sign: signs.get(note.id),
      landmark: isLandmarkMidi(note.midi, clef).label,
      y: staffY(pitch.diatonicStep, clef),
      dx: 0,
      signX: 0,
      dotY: 0,
    }
  })
  const high = heads[heads.length - 1].y
  const low = heads[0].y
  return {
    beat,
    clef,
    hand,
    duration,
    heads,
    high,
    low,
    fingers: sorted.flatMap((n) => (n.finger ? [n.finger] : [])).join('/'),
    ledgers: [] as number[],
    dotX: 0,
    up: true,
    stemX: 0,
    stemStart: 0,
    stemEnd: 0,
    beamed: false,
    // Only the first chord in a pair draws the connecting beam.
    beamTo: null as { beat: number; y: number } | null,
  }
}
export type NoteColumn = ReturnType<typeof makeColumn>

function positionHeads(column: NoteColumn, up: boolean) {
  const { heads, high, low } = column
  column.up = up
  column.stemX = up ? HEAD : -HEAD
  column.stemStart = up ? low : high
  column.stemEnd = up ? Math.min(MIDDLE, high - STEM) : Math.max(MIDDLE, low + STEM)
  // Start at the base of the stem. Adjacent seconds alternate sides.
  const order = up ? heads : [...heads].reverse()
  for (let i = 1; i < order.length; i++) {
    const prev = order[i - 1]
    if (!prev.dx && Math.abs(order[i].y - prev.y) <= HALF) order[i].dx = 2 * column.stemX
  }
  for (let y = -SPACE; y >= high; y -= SPACE) column.ledgers.push(y)
  for (let y = STAFF_HEIGHT + SPACE; y <= low; y += SPACE) column.ledgers.push(y)
  const signEdge = Math.min(...heads.map((h) => h.dx)) - 15
  const slots: number[] = []
  const dots = new Set<number>()
  column.dotX = Math.max(...heads.map((h) => h.dx)) + 12
  for (const h of [...heads].reverse()) {
    if (h.sign) {
      // Adjacent altered chord tones need separate accidental columns.
      let slot = slots.findIndex((y) => h.y - y >= SPACE * 2)
      if (slot === -1) slot = slots.length
      slots[slot] = h.y
      h.signX = signEdge - slot * 12
    }
    h.dotY = h.y % SPACE === 0 ? h.y - HALF : h.y
    while (dots.has(h.dotY)) h.dotY += SPACE
    dots.add(h.dotY)
  }
}

/** A staff contains one rhythmic voice. An entire chord uses a common stem,
 * and paired eighths on a quarter beat share direction and a shallow beam. */
export function engrave(notes: readonly NoteEvent[], meter: number, sharps: number) {
  const signs = writtenAccidentals(notes, meter, sharps)
  const columns: NoteColumn[] = []
  for (const clef of ['treble', 'bass'] as const) {
    const groups = new Map<number, NoteEvent[]>()
    for (const n of notes) {
      if (n.clef !== clef) continue
      const group = groups.get(n.startBeat) ?? []
      group.push(n)
      groups.set(n.startBeat, group)
    }
    const row = [...groups.values()].map((g) => makeColumn(g, signs)).sort((a, b) => a.beat - b.beat)
    for (let i = 0; i < row.length; i++) {
      const a = row[i],
        b = row[i + 1]
      if (
        a.duration === 0.5 &&
        Number.isInteger(a.beat) &&
        b?.duration === 0.5 &&
        b.beat === a.beat + 0.5 &&
        a.hand === b.hand
      ) {
        const up = Math.min(a.high, b.high) + Math.max(a.low, b.low) > 2 * MIDDLE
        positionHeads(a, up)
        positionHeads(b, up)
        const offset = up ? b.high - a.high : b.low - a.low
        const delta = Math.max(-HALF, Math.min(HALF, offset * 0.32))
        a.stemEnd = (up ? Math.min : Math.max)(a.stemEnd, b.stemEnd - delta)
        b.stemEnd = a.stemEnd + delta
        a.beamed = b.beamed = true
        a.beamTo = { beat: b.beat, y: b.stemEnd }
        i++
      } else positionHeads(a, a.high + a.low > 2 * MIDDLE)
    }
    columns.push(...row)
  }
  return columns
}

// Reserve fixed lanes across the entire score. Fingerings and reading aids
// should never jump into a stem, a ledger line or the other staff.
export function staffLayout(
  columns: NoteColumn[],
  clefs: Clef[],
  full: boolean,
  landmarks: boolean,
  showHints: boolean
) {
  let edge = full && columns.some((c) => c.heads.some((h) => h.note.chordSymbol)) ? 39 : 22
  const rows = clefs.map((clef) => {
    const groups = columns.filter((c) => c.clef === clef)
    const stems = groups.filter((c) => c.duration < 4)
    const top = Math.min(0, ...groups.map((c) => c.high - 12), ...stems.map((c) => c.stemEnd - 3))
    const bottom = Math.max(
      STAFF_HEIGHT,
      ...groups.map((c) => c.low + 12),
      ...stems.map((c) => c.stemEnd + 3)
    )
    const fingers = full && groups.some((c) => c.fingers)
    const names = full || (landmarks && groups.some((c) => c.heads.some((h) => h.landmark)))
    const y = edge - top + (fingers && clef === 'treble' ? 21 : 0)
    const labelY = bottom + 13
    const fingerY = clef === 'treble' ? top - 9 : labelY + 17
    edge = y + bottom + (names ? 17 : 0) + (fingers && clef === 'bass' ? 18 : 0) + 17
    return { clef, y, groups, labelY, fingerY }
  })
  return { rows, height: Math.ceil(edge + (full && showHints ? 16 : 0)) }
}
