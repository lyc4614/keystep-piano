export type Hand = 'right' | 'left'
export type Clef = 'treble' | 'bass'
export type TonePreset = 'grand' | 'bright' | 'ep'
export type GuideLevel = 'full' | 'landmark' | 'pure'
export type ThemeMode = 'ivory' | 'night'
export type PracticeMode = 'listen' | 'wait' | 'playalong'
export type HandFilter = 'both' | 'right' | 'left'
export type AppTab = 'dashboard' | 'roadmap' | 'studio' | 'drills' | 'repertoire'
export type DrillTab = 'sight' | 'rhythm' | 'chord' | 'transfer'

export interface PracticePreset {
  mode?: PracticeMode
  hand?: HandFilter
  guide?: GuideLevel
  speed?: number
  start?: number
  end?: number
}

export interface PracticeSession {
  songId: string
  mode: 'wait' | 'playalong'
  hand: HandFilter
  guide: GuideLevel
  speed: number
  accuracy: number
  correct: number
  onTime?: number
  wrong: number
  missed: number
  target: number
  fullSong: boolean
  mastered: boolean
  weakMeasure?: number
  fromSeek?: boolean
  start?: number
  end?: number
  weakReason?: string
  durationSec: number
  at: string
}

export interface NoteEvent {
  id: string
  midi: number
  startBeat: number
  duration: number // in quarter-note beats: 0.5, 1, 1.5, 2, 3, 4
  hand: Hand
  clef: Clef
  finger?: number // 1-5
  accidentalPref?: 'sharp' | 'flat'
  chordSymbol?: string
  hint?: string
}

export interface Song {
  id: string
  title: string
  subtitle: string
  category: 'pop' | 'cinematic' | 'classical'
  level: 1 | 2 | 3
  stageId: string
  keySignature: string
  keySigSharps: number // positive = sharps, negative = flats
  timeSignature: [number, number]
  bpm: number
  totalMeasures: number
  keyboardRange: [number, number] // inclusive MIDI range
  skills: string[]
  practiceTips: string[]
  description: string
  notes: NoteEvent[]
}

export type LessonBlock =
  | {
      type: 'text'
      heading?: string
      paragraphs: string[]
    }
  | {
      type: 'checklist'
      title: string
      items: { title: string; detail: string }[]
    }
  | {
      type: 'hand-diagram'
      caption: string
    }
  | {
      type: 'keyboard-demo'
      title: string
      description: string
      range: [number, number]
      highlightMidis: number[]
      targetMidis?: number[] // if provided, interactive find-the-keys challenge
      prompt?: string
    }
  | {
      type: 'staff-demo'
      title: string
      description: string
      clef: Clef | 'grand'
      notes: { midi: number; clef: Clef; label?: string; isLandmark?: boolean }[]
    }
  | {
      type: 'chord-compare'
      title: string
      description: string
      items: {
        name: string
        label: string
        mood: string
        midis: number[]
        bassMidi?: number
      }[]
    }
  | {
      type: 'progression-demo'
      title: string
      description: string
      chords: {
        symbol: string
        roman: string
        rightMidis: number[]
        leftMidis: number[]
      }[]
    }
  | {
      type: 'tip'
      variant: 'info' | 'warning' | 'pop'
      title: string
      content: string
    }

export interface Lesson {
  id: string
  stageId: string
  order: number
  title: string
  durationMin: number
  summary: string
  goals: string[]
  blocks: LessonBlock[]
  practiceLink?:
    { type: 'song'; songId: string; label: string } | { type: 'drill'; drill: DrillTab; label: string }
}

export interface Stage {
  id: string
  index: number
  code: string
  title: string
  timeframe: string
  subtitle: string
  outcome: string
  accent: string
  lessons: Lesson[]
}

export interface SongProgress {
  bestAccuracy: number
  bestFullAccuracy?: number
  legacyBest?: number
  sessions: number
  lastPlayedAt: string
  mastered: boolean
}

export interface DailyChecklist {
  drill: boolean
  lesson: boolean
  song: boolean
}

export interface LessonAttempt {
  lessonId: string
  variant?: number
  at: string
  correct: number
  total: number
  passed: boolean
  assisted: boolean
}

export interface AudioPreferences {
  volume: number
  room: number
  touch: 'soft' | 'balanced' | 'firm'
  keyNoise: boolean
}

export interface UserProgress {
  version: 2
  goal: 5 | 15 | 30
  history: PracticeSession[]
  transfers: { correct: number; total: number; at: string }[]
  dailySeconds: Record<string, number>
  completedLessonIds: string[]
  lessonAttempts: LessonAttempt[]
  audio: AudioPreferences
  songStats: Record<string, SongProgress>
  dailyMinutesByDate: Record<string, number>
  dailyChecklistByDate: Record<string, DailyChecklist>
  sightReadingStats: {
    total: number
    correct: number
    avgReactionMs: number
    bestStreak: number
    mistakeCounts: Record<number, number>
  }
  rhythmBestScores: Record<string, number>
  chordQuizStats: {
    total: number
    correct: number
  }
  favoriteSongIds: string[]
  activeSongId: string
  theme: ThemeMode
  tonePreset: TonePreset
  guideLevel: GuideLevel
  hideIntroBanner: boolean
}
