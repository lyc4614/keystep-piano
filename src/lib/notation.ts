import type { Clef, NoteEvent } from '../types/music'
import { getPitchInfo, type PitchInfo } from './musicTheory.ts'

type Alteration = PitchInfo['accidental']
type Sign = '♯' | '♭' | '♮'

function signatureFor(letter: string, fifths: number): Alteration {
  if (fifths > 0 && 'FCGDAEB'.slice(0, fifths).includes(letter)) return '#'
  if (fifths < 0 && 'BEADGCF'.slice(0, -fifths).includes(letter)) return 'b'
  return ''
}

/** Independent of playback/scroll position. A bar starts with its key signature. */
export function writtenAccidentals(
  notes: readonly NoteEvent[],
  beatsPerMeasure: number,
  keySigSharps: number
): Map<string, Sign> {
  const alterations = new Map<string, Alteration>()
  const signs = new Map<string, Sign>()
  for (const note of [...notes].sort((a, b) => a.startBeat - b.startBeat)) {
    const pitch = getPitchInfo(note.midi, note.accidentalPref)
    const measure = Math.floor(note.startBeat / beatsPerMeasure)
    const key = `${measure}:${note.clef}:${pitch.diatonicStep}`
    const previous = alterations.get(key) ?? signatureFor(pitch.letter, keySigSharps)
    if (previous === pitch.accidental) continue
    signs.set(note.id, pitch.accidental === '#' ? '♯' : pitch.accidental === 'b' ? '♭' : '♮')
    alterations.set(key, pitch.accidental)
  }
  return signs
}

export interface StaffRest {
  startBeat: number
  duration: number
  fullMeasure: boolean
}

/** Fill gaps in the library's single voice per staff, in quarter-note beats. */
export function staffRests(
  notes: readonly NoteEvent[],
  clef: Clef,
  beatsPerMeasure: number,
  measureCount: number
): StaffRest[] {
  const rests: StaffRest[] = []
  let cursor = 0
  function fillUntil(end: number) {
    while (cursor < end) {
      const beat = cursor % beatsPerMeasure
      const remaining = Math.min(end - cursor, beatsPerMeasure - beat)
      const fullMeasure = beat === 0 && remaining === beatsPerMeasure
      // A full bar of silence uses a whole rest even in 3/4.
      const duration = fullMeasure
        ? beatsPerMeasure
        : beat % 2 === 0 && remaining >= 2
          ? 2
          : Math.min(Math.floor(cursor) + 1 - cursor, remaining)
      rests.push({ startBeat: cursor, duration, fullMeasure })
      cursor += duration
    }
  }
  const staff = notes.filter((n) => n.clef === clef).sort((a, b) => a.startBeat - b.startBeat)
  for (const note of staff) {
    fillUntil(note.startBeat)
    // Simultaneous chord tones occupy the same part of a measure.
    cursor = Math.max(cursor, note.startBeat + note.duration)
  }
  fillUntil(measureCount * beatsPerMeasure)
  return rests
}
