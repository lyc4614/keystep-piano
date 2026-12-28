import type { UserProgress } from '../types/music'
import { getTodayKey } from './musicTheory'

const STORAGE_KEY = 'keystep_piano_progress_v1'

export function createDefaultProgress(): UserProgress {
  return {
    completedLessonIds: [],
    songStats: {},
    dailyMinutesByDate: {},
    dailyChecklistByDate: {},
    sightReadingStats: {
      total: 0,
      correct: 0,
      avgReactionMs: 0,
      bestStreak: 0,
      mistakeCounts: {},
    },
    rhythmBestScores: {},
    chordQuizStats: {
      total: 0,
      correct: 0,
    },
    favoriteSongIds: ['morning-breeze', 'canon-pop'],
    activeSongId: 'ode-to-joy',
    theme: 'ivory',
    tonePreset: 'grand',
    guideLevel: 'full',
    hideIntroBanner: false,
  }
}

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return createDefaultProgress()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultProgress()
    const parsed = JSON.parse(raw) as Partial<UserProgress>
    const def = createDefaultProgress()
    return {
      ...def,
      ...parsed,
      sightReadingStats: {
        ...def.sightReadingStats,
        ...(parsed.sightReadingStats || {}),
        mistakeCounts: {
          ...(parsed.sightReadingStats?.mistakeCounts || {}),
        },
      },
      chordQuizStats: {
        ...def.chordQuizStats,
        ...(parsed.chordQuizStats || {}),
      },
    }
  } catch {
    return createDefaultProgress()
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // ignore quota errors
  }
}

export function getStreakDays(dailyMinutes: Record<string, number>): number {
  let streak = 0
  const today = new Date()
  for (let i = 0; i < 365; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`
    const mins = dailyMinutes[key] || 0
    if (mins > 0) {
      streak++
    } else if (i > 0) {
      break
    }
  }
  return streak
}

export function getTodayChecklist(progress: UserProgress) {
  const key = getTodayKey()
  return (
    progress.dailyChecklistByDate[key] || {
      drill: false,
      lesson: false,
      song: false,
    }
  )
}
