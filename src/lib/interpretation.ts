import type { NoteEvent, Song } from '../types/music'

// Keep the written pulse untouched. Shape the dynamics within each two-bar
// unit, bring out the top line, and soften inner voices in block chords.
export function expression(song: Song, note: NoteEvent) {
  const beat = note.startBeat,
    meter = song.timeSignature[0]
  const chord = song.notes.filter((n) => n.hand === note.hand && n.startBeat === beat)
  const first = beat % meter === 0
  const bass = note.hand === 'left'
  const top = note.midi === Math.max(...chord.map((n) => n.midi))
  const arch = Math.sin((Math.PI * (beat % (2 * meter))) / (2 * meter))
  const last = beat + note.duration >= meter * song.totalMeasures
  const level = bass ? 0.34 + 0.06 * arch + (first ? 0.1 : 0) : 0.55 + 0.16 * arch + (first ? 0.07 : 0)
  return {
    velocity: Math.max(0.23, level - (top ? 0 : 0.09) - (last ? 0.09 : 0) - (chord.length - 1) * 0.028),
    length: note.duration * (bass ? 0.91 : last ? 0.99 : 0.96),
  }
}
