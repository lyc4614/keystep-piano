import type { Clef, NoteEvent } from '../types/music'
import type { PitchInfo } from './musicTheory'

const pitches = [60, 62, 64, 65, 67]

export type SightScope = 'treble-start' | 'treble-full' | 'bass-start' | 'grand' | 'accidentals'

export interface SightQuestion {
  midi: number
  clef: Clef
  accidentalPref?: 'sharp' | 'flat'
}

export const SIGHT_SCOPES: { id: SightScope; label: string; desc: string; pool: SightQuestion[] }[] = [
  {
    id: 'treble-start',
    label: '五指位',
    desc: 'C4 – G4 五指位白键（零基础首选）',
    pool: [60, 62, 64, 65, 67].map((midi) => ({ midi, clef: 'treble' })),
  },
  {
    id: 'treble-full',
    label: '高音谱表',
    desc: 'C4 – G5 高音谱表全部常用白键',
    pool: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79].map((midi) => ({
      midi,
      clef: 'treble',
    })),
  },
  {
    id: 'bass-start',
    label: '低音谱表',
    desc: 'C3 – C4 左手常用白键',
    pool: [48, 50, 52, 53, 55, 57, 59, 60].map((midi) => ({ midi, clef: 'bass' })),
  },
  {
    id: 'grand',
    label: '高低音综合',
    desc: 'C3 – C5 双谱表随机切换',
    pool: [
      ...[48, 50, 52, 53, 55, 57, 59].map((midi) => ({ midi, clef: 'bass' as Clef })),
      ...[60, 62, 64, 65, 67, 69, 71, 72].map((midi) => ({ midi, clef: 'treble' as Clef })),
    ],
  },
  {
    id: 'accidentals',
    label: '临时升降号',
    desc: '加入 F♯、C♯、B♭、E♭ 常见调性黑键',
    pool: [
      { midi: 60, clef: 'treble' },
      { midi: 61, clef: 'treble', accidentalPref: 'sharp' },
      { midi: 62, clef: 'treble' },
      { midi: 63, clef: 'treble', accidentalPref: 'flat' },
      { midi: 64, clef: 'treble' },
      { midi: 65, clef: 'treble' },
      { midi: 66, clef: 'treble', accidentalPref: 'sharp' },
      { midi: 67, clef: 'treble' },
      { midi: 69, clef: 'treble' },
      { midi: 70, clef: 'treble', accidentalPref: 'flat' },
      { midi: 71, clef: 'treble' },
      { midi: 72, clef: 'treble' },
    ],
  },
]

export function pickWeightedQuestion(
  pool: SightQuestion[],
  mistakes: Record<number, number>,
  avoidMidi?: number
): SightQuestion {
  const candidates = pool.length > 1 ? pool.filter((q) => q.midi !== avoidMidi) : pool
  const weights = candidates.map((q) => 1 + (mistakes[q.midi] || 0) * 1.6)
  const total = weights.reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i]
    if (r <= 0) return candidates[i]
  }
  return candidates[0]
}

// Prefer the smallest familiar scope that can actually ask the recommended note.
// Sorting before lookup keeps ties consistent with the daily plan.
export function mostMissedPitch(mistakes: Record<number, number>) {
  const ranked = Object.entries(mistakes)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
  for (const [key] of ranked) {
    for (const scope of SIGHT_SCOPES) {
      const question = scope.pool.find((q) => q.midi === Number(key))
      if (question) return { scope: scope.id, question }
    }
  }
}

export function openingSightQuestion(mistakes: Record<number, number>) {
  const weak = mostMissedPitch(mistakes)
  if (weak) return weak
  const first = SIGHT_SCOPES[0]
  return { scope: first.id, question: pickWeightedQuestion(first.pool, mistakes) }
}

// Assemble two related four-beat motifs. A new test cannot repeat the last
// sequence or the opening of Ode to Joy. Keep leaps inside a third.
export function makePhrase(previous: NoteEvent[] = []): NoteEvent[] {
  const motifs = [
    [0, 1, 2, 3],
    [1, 2, 3, 4],
    [2, 1, 0, 2],
    [0, 2, 1, 0],
    [1, 1, 0, 2],
    [2, 0, 1, 3],
    [0, 1, 0, 2],
    [0, 1, 2, 1],
  ].flatMap((line) => [line, line.map((i) => 4 - i), [...line].reverse()])
  const variants = motifs
    .flatMap((a) => motifs.filter((b) => Math.abs(b[0] - a[3]) <= 2).map((b) => [...a, ...b]))
    .filter(
      (line) => new Set(line).size === 5 && line.some((finger, i) => pitches[finger] !== previous[i]?.midi)
    )
  return variants[Math.floor(Math.random() * variants.length)].map((finger, i) => ({
    id: 'read-' + i,
    midi: pitches[finger],
    startBeat: i,
    hand: 'right',
    clef: 'treble',
    duration: 1,
  }))
}

export function countCorrect(notes: NoteEvent[], answers: number[]) {
  return notes.filter((n, i) => n.midi === answers[i]).length
}

export function rhythmScore(hits: { offsetMs: number }[], targetCount: number, extra: number) {
  if (targetCount <= 0) return 0
  const points = hits.reduce((sum, hit) => {
    const ms = Math.abs(hit.offsetMs)
    return sum + (ms <= 75 ? 100 : ms <= 145 ? 75 : 45)
  }, 0)
  return Math.min(100, Math.round(points / (targetCount + extra)))
}

// Choose an enharmonic spelling that preserves the expected chord degree.
// A minor third above C is E-flat, for instance.
export function chordSpelling(root: PitchInfo, sharp: PitchInfo): 'flat' | 'sharp' {
  const interval = sharp.midi - root.midi
  const step = interval === 0 ? 0 : interval <= 4 ? 2 : interval === 5 ? 3 : interval === 7 ? 4 : 6
  return sharp.diatonicStep - root.diatonicStep === step ? 'sharp' : 'flat'
}
