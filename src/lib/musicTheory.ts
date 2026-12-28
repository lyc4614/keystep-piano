import type { Clef } from '../types/music'

export const NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const
export const SOLFEGE_MAP: Record<string, string> = {
  C: 'Do',
  D: 'Re',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
}

const PITCH_CLASS_SHARP: { letter: number; accidental: '' | '#' }[] = [
  { letter: 0, accidental: '' }, // C
  { letter: 0, accidental: '#' }, // C#
  { letter: 1, accidental: '' }, // D
  { letter: 1, accidental: '#' }, // D#
  { letter: 2, accidental: '' }, // E
  { letter: 3, accidental: '' }, // F
  { letter: 3, accidental: '#' }, // F#
  { letter: 4, accidental: '' }, // G
  { letter: 4, accidental: '#' }, // G#
  { letter: 5, accidental: '' }, // A
  { letter: 5, accidental: '#' }, // A#
  { letter: 6, accidental: '' }, // B
]

const PITCH_CLASS_FLAT: { letter: number; accidental: '' | 'b' }[] = [
  { letter: 0, accidental: '' }, // C
  { letter: 1, accidental: 'b' }, // Db
  { letter: 1, accidental: '' }, // D
  { letter: 2, accidental: 'b' }, // Eb
  { letter: 2, accidental: '' }, // E
  { letter: 3, accidental: '' }, // F
  { letter: 4, accidental: 'b' }, // Gb
  { letter: 4, accidental: '' }, // G
  { letter: 5, accidental: 'b' }, // Ab
  { letter: 5, accidental: '' }, // A
  { letter: 6, accidental: 'b' }, // Bb
  { letter: 6, accidental: '' }, // B
]

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function isBlackKey(midi: number): boolean {
  const pc = ((midi % 12) + 12) % 12
  return pc === 1 || pc === 3 || pc === 6 || pc === 8 || pc === 10
}

export interface PitchInfo {
  midi: number
  octave: number
  letter: (typeof NOTE_LETTERS)[number]
  letterIndex: number
  accidental: '' | '#' | 'b'
  name: string // e.g. C4, F#4, Bb3
  displayName: string // e.g. C4, F♯4, B♭3
  solfege: string // e.g. Do, Fa♯
  diatonicStep: number // C4 = 28, E4 = 30, G4 = 32, F3 = 24
}

export function getPitchInfo(midi: number, accidentalPref: 'sharp' | 'flat' = 'sharp'): PitchInfo {
  const pc = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  const entry = accidentalPref === 'flat' ? PITCH_CLASS_FLAT[pc] : PITCH_CLASS_SHARP[pc]
  const letter = NOTE_LETTERS[entry.letter]
  const accSymbol = entry.accidental === '#' ? '♯' : entry.accidental === 'b' ? '♭' : ''

  return {
    midi,
    octave,
    letter,
    letterIndex: entry.letter,
    accidental: entry.accidental,
    name: `${letter}${entry.accidental}${octave}`,
    displayName: `${letter}${accSymbol}${octave}`,
    solfege: `${SOLFEGE_MAP[letter]}${accSymbol}`,
    diatonicStep: octave * 7 + entry.letter,
  }
}

export function isLandmarkMidi(midi: number, clef: Clef): { isLandmark: boolean; label?: string } {
  if (midi === 60) return { isLandmark: true, label: '中央 C' }
  if (clef === 'treble') {
    if (midi === 67) return { isLandmark: true, label: '高音 G' }
    if (midi === 72) return { isLandmark: true, label: '高音 C' }
  } else {
    if (midi === 53) return { isLandmark: true, label: '低音 F' }
    if (midi === 48) return { isLandmark: true, label: '低音 C' }
  }
  return { isLandmark: false }
}

/**
 * Laptop QWERTY piano mapping:
 * The original two rows stay anchored at Z = C3 and Q = C4.
 * Extra notes are fixed keys so changing songs never transposes a familiar key.
 */
export const LAPTOP_KEY_OFFSETS: Record<string, number> = {
  // E2–B2, including the low roots in the first two-hand arrangement.
  a: -8,
  f: -7,
  '4': -6,
  k: -5,
  '8': -4,
  l: -3,
  '1': -2,
  ';': -1,
  // Lower octave (C3 - B3 by default)
  z: 0,
  s: 1,
  x: 2,
  d: 3,
  c: 4,
  v: 5,
  g: 6,
  b: 7,
  h: 8,
  n: 9,
  j: 10,
  m: 11,
  // Upper octave (C4 - E5 by default)
  q: 12,
  '2': 13,
  w: 14,
  '3': 15,
  e: 16,
  r: 17,
  '5': 18,
  t: 19,
  '6': 20,
  y: 21,
  '7': 22,
  u: 23,
  i: 24,
  '9': 25,
  o: 26,
  '0': 27,
  p: 28,
  '[': 29,
  '-': 30,
  ']': 31,
  '=': 32,
  '\\': 33,
}

const punctuationKeys: Record<string, string> = {
  Semicolon: ';',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Minus: '-',
  Equal: '=',
}

/** Use physical positions even with Shift held (pedal) or a Chinese keyboard layout. */
export function getLaptopKey(event: Pick<KeyboardEvent, 'key' | 'code'>): string {
  const { code, key } = event
  const value = /^(Key[A-Z]|Digit[0-9])$/.test(code)
    ? code.slice(-1).toLowerCase()
    : (punctuationKeys[code] ?? key.toLowerCase())
  return Object.hasOwn(LAPTOP_KEY_OFFSETS, value) ? value : ''
}

export function getLaptopKeyForMidi(midi: number, baseMidi = 48): string | undefined {
  const diff = midi - baseMidi
  for (const [k, offset] of Object.entries(LAPTOP_KEY_OFFSETS)) {
    if (offset === diff) return k.toUpperCase()
  }
  return undefined
}

export interface ChordDefinition {
  id: string
  name: string
  suffix: string
  intervals: number[]
  mood: string
  popUsage: string
}

export const CHORD_TYPES: ChordDefinition[] = [
  {
    id: 'maj',
    name: '大三和弦',
    suffix: '',
    intervals: [0, 4, 7],
    mood: '明亮、阳光、稳定',
    popUsage: '流行歌里最核心的主和弦/属和弦（如 C、F、G）',
  },
  {
    id: 'min',
    name: '小三和弦',
    suffix: 'm',
    intervals: [0, 3, 7],
    mood: '温柔、忧郁、深情',
    popUsage: '抒情慢歌灵魂（如 Am、Dm、Em）',
  },
  {
    id: 'maj7',
    name: '大七和弦',
    suffix: 'maj7',
    intervals: [0, 4, 7, 11],
    mood: '梦幻、浪漫、日系小清新',
    popUsage: '影视纯音乐、City Pop 和周杰伦式抒情前奏常客',
  },
  {
    id: 'min7',
    name: '小七和弦',
    suffix: 'm7',
    intervals: [0, 3, 7, 10],
    mood: '柔和、微醺、都市感',
    popUsage: '比普通小三和弦更高级松弛（如 Am7、Dm7）',
  },
  {
    id: 'dom7',
    name: '属七和弦',
    suffix: '7',
    intervals: [0, 4, 7, 10],
    mood: '强烈推动感、期待回到主音',
    popUsage: '副歌前或结尾前制造张力（如 G7 → C）',
  },
  {
    id: 'sus4',
    name: '挂四和弦',
    suffix: 'sus4',
    intervals: [0, 5, 7],
    mood: '悬停、清澈、史诗感',
    popUsage: '流行前奏与副歌铺垫，常解决回大三和弦（Gsus4 → G）',
  },
]

export const CHORD_ROOTS = [
  { label: 'C', midi: 60 },
  { label: 'D', midi: 62 },
  { label: 'E', midi: 64 },
  { label: 'F', midi: 65 },
  { label: 'G', midi: 67 },
  { label: 'A', midi: 69 },
  { label: 'B', midi: 71 },
]

export interface PopProgression {
  id: string
  name: string
  numbers: string
  mood: string
  examples: string
  chords: { symbol: string; roman: string; leftMidi: number; rightMidis: number[] }[]
}

export const POP_PROGRESSIONS: PopProgression[] = [
  {
    id: '1564',
    name: '黄金四大和弦',
    numbers: '1 - 5 - 6 - 4',
    mood: '温暖、开阔、万人合唱感',
    examples: '无数华语与欧美流行副歌通用骨架',
    chords: [
      { symbol: 'C', roman: 'I', leftMidi: 48, rightMidis: [60, 64, 67] },
      { symbol: 'G', roman: 'V', leftMidi: 43, rightMidis: [59, 62, 67] },
      { symbol: 'Am', roman: 'vi', leftMidi: 45, rightMidis: [60, 64, 69] },
      { symbol: 'F', roman: 'IV', leftMidi: 41, rightMidis: [60, 65, 69] },
    ],
  },
  {
    id: '4536251',
    name: '日系/华语抒情万能套路',
    numbers: '4 - 5 - 3 - 6 - 2 - 5 - 1',
    mood: '细腻催泪、动漫影视感极强',
    examples: '抒情芭乐、久石让/日剧配乐高频进行',
    chords: [
      { symbol: 'Fmaj7', roman: 'IVmaj7', leftMidi: 41, rightMidis: [60, 64, 65, 69] },
      { symbol: 'G', roman: 'V', leftMidi: 43, rightMidis: [59, 62, 67] },
      { symbol: 'Em7', roman: 'iii7', leftMidi: 40, rightMidis: [59, 62, 64, 67] },
      { symbol: 'Am7', roman: 'vi7', leftMidi: 45, rightMidis: [60, 64, 67, 69] },
      { symbol: 'Dm7', roman: 'ii7', leftMidi: 50, rightMidis: [60, 62, 65, 69] },
      { symbol: 'G7', roman: 'V7', leftMidi: 43, rightMidis: [59, 62, 65, 67] },
      { symbol: 'C', roman: 'I', leftMidi: 48, rightMidis: [60, 64, 67] },
    ],
  },
  {
    id: 'canon',
    name: '卡农经典下行走向',
    numbers: '1 - 5 - 6 - 3 - 4 - 1 - 4 - 5',
    mood: '典雅流动、古典与流行桥梁',
    examples: '《卡农》以及大量改编流行热曲',
    chords: [
      { symbol: 'C', roman: 'I', leftMidi: 48, rightMidis: [60, 64, 67] },
      { symbol: 'G', roman: 'V', leftMidi: 43, rightMidis: [59, 62, 67] },
      { symbol: 'Am', roman: 'vi', leftMidi: 45, rightMidis: [60, 64, 69] },
      { symbol: 'Em', roman: 'iii', leftMidi: 40, rightMidis: [59, 64, 67] },
      { symbol: 'F', roman: 'IV', leftMidi: 41, rightMidis: [60, 65, 69] },
      { symbol: 'C', roman: 'I', leftMidi: 48, rightMidis: [60, 64, 67] },
      { symbol: 'F', roman: 'IV', leftMidi: 41, rightMidis: [60, 65, 69] },
      { symbol: 'G', roman: 'V', leftMidi: 43, rightMidis: [59, 62, 67] },
    ],
  },
  {
    id: '6415',
    name: '热血深情小调起步',
    numbers: '6 - 4 - 1 - 5',
    mood: '先抑后扬、极具情绪张力',
    examples: '流行摇滚、影视高潮段常见走向',
    chords: [
      { symbol: 'Am', roman: 'vi', leftMidi: 45, rightMidis: [60, 64, 69] },
      { symbol: 'F', roman: 'IV', leftMidi: 41, rightMidis: [60, 65, 69] },
      { symbol: 'C', roman: 'I', leftMidi: 48, rightMidis: [60, 64, 67] },
      { symbol: 'G', roman: 'V', leftMidi: 43, rightMidis: [59, 62, 67] },
    ],
  },
]

export function getTodayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
