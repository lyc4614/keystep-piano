import type { DailyChecklist, PracticeSession, SongProgress, UserProgress } from '../types/music'
import { getTodayKey } from './musicTheory.ts'
import { REPERTOIRE } from '../data/repertoire.ts'
import { ALL_LESSONS } from '../data/curriculum.ts'

export const PROGRESS_KEY = 'keystep_piano_progress_v2'
const KEY = PROGRESS_KEY
const OLD_KEY = 'keystep_piano_progress_v1'
const songs = new Set(REPERTOIRE.map((s) => s.id))
const lessons = new Set(ALL_LESSONS.map((l) => l.id))
export const blankDay: DailyChecklist = { drill: false, song: false, lesson: false }

export function createDefaultProgress(): UserProgress {
  return {
    version: 2,
    goal: 15,
    history: [],
    transfers: [],
    dailySeconds: {},
    completedLessonIds: [],
    songStats: {},
    dailyMinutesByDate: {},
    dailyChecklistByDate: {},
    sightReadingStats: { total: 0, correct: 0, avgReactionMs: 0, bestStreak: 0, mistakeCounts: {} },
    rhythmBestScores: {},
    chordQuizStats: { total: 0, correct: 0 },
    favoriteSongIds: [],
    activeSongId: 'ode-to-joy',
    theme: 'ivory',
    tonePreset: 'grand',
    guideLevel: 'full',
    hideIntroBanner: false,
  }
}

function number(value: unknown, max = 1e8) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(0, Math.round(value)))
    : 0
}
const date = /^\d{4}-\d{2}-\d{2}$/
function numbers(input: unknown, keys: RegExp, max: number) {
  return Object.fromEntries(
    Object.entries(input ?? {})
      .filter(([k]) => keys.test(k))
      .map(([k, v]) => [k, number(v, max)])
  )
}
function validSession(s: PracticeSession) {
  return (
    s &&
    songs.has(s.songId) &&
    ['wait', 'playalong'].includes(s.mode) &&
    ['both', 'left', 'right'].includes(s.hand) &&
    ['full', 'landmark', 'pure'].includes(s.guide) &&
    typeof s.at === 'string' &&
    Number.isFinite(Date.parse(s.at)) &&
    (s.weakReason == null || typeof s.weakReason === 'string') &&
    [s.start, s.end, s.weakMeasure].every(
      (n) =>
        n == null ||
        (Number.isInteger(n) && n > 0 && n <= REPERTOIRE.find((song) => song.id === s.songId)!.totalMeasures)
    ) &&
    typeof s.mastered === 'boolean' &&
    typeof s.fullSong === 'boolean' &&
    s.target > 0 &&
    s.accuracy <= 100 &&
    s.speed <= 1.2 &&
    s.speed >= 0.4 &&
    [s.speed, s.accuracy, s.correct, s.wrong, s.missed, s.target, s.durationSec].every(
      (v) => Number.isFinite(v) && v >= 0
    )
  )
}

// Migrate verified fields only. V1 merged partial and full runs, so keep the score as history.
export function parseProgress(raw: string): UserProgress {
  const p = JSON.parse(raw) as Partial<UserProgress>
  if (
    !p ||
    !Array.isArray(p.completedLessonIds) ||
    !p.songStats ||
    typeof p.songStats !== 'object' ||
    !p.dailyMinutesByDate ||
    !p.sightReadingStats ||
    (p.version != null && p.version !== 2)
  ) {
    throw new Error('无法识别这个文件。请使用拾键导出的学习记录。')
  }
  const result = createDefaultProgress()
  result.completedLessonIds = [...new Set(p.completedLessonIds.filter((id) => lessons.has(id)))]
  if (Array.isArray(p.favoriteSongIds))
    result.favoriteSongIds = [...new Set(p.favoriteSongIds.filter((id) => songs.has(id)))]
  if (p.activeSongId && songs.has(p.activeSongId)) result.activeSongId = p.activeSongId
  if (p.theme === 'night') result.theme = p.theme
  if (p.tonePreset === 'bright' || p.tonePreset === 'ep') result.tonePreset = p.tonePreset
  if (p.guideLevel === 'landmark' || p.guideLevel === 'pure') result.guideLevel = p.guideLevel
  if (p.goal === 5 || p.goal === 30) result.goal = p.goal
  for (const [id, s] of Object.entries(p.songStats)) {
    if (!songs.has(id) || !s) continue
    const old = p.version !== 2
    const stat: SongProgress = {
      sessions: number(s.sessions),
      bestAccuracy: number(s.bestAccuracy, 100),
      lastPlayedAt: typeof s.lastPlayedAt === 'string' ? s.lastPlayedAt : '',
      mastered: !old && s.mastered === true,
    }
    if (old || s.legacyBest != null) stat.legacyBest = old ? stat.bestAccuracy : number(s.legacyBest, 100)
    if (!old && s.bestFullAccuracy != null) stat.bestFullAccuracy = number(s.bestFullAccuracy, 100)
    result.songStats[id] = stat
  }
  if (Array.isArray(p.history)) result.history = p.history.filter(validSession).slice(0, 100)
  if (Array.isArray(p.transfers))
    result.transfers = p.transfers
      .filter(
        (t) =>
          t &&
          typeof t.at === 'string' &&
          Number.isFinite(Date.parse(t.at)) &&
          t.total === 8 &&
          Number.isInteger(t.correct) &&
          t.correct >= 0 &&
          t.correct <= t.total
      )
      .slice(0, 100)
  const sight = p.sightReadingStats
  result.sightReadingStats = {
    total: number(sight.total),
    correct: number(sight.correct, number(sight.total)),
    bestStreak: number(sight.bestStreak),
    avgReactionMs: number(sight.avgReactionMs),
    mistakeCounts: numbers(sight.mistakeCounts, /^\d{1,3}$/, 1000),
  }
  result.chordQuizStats.total = number(p.chordQuizStats?.total)
  result.chordQuizStats.correct = number(p.chordQuizStats?.correct, result.chordQuizStats.total)
  result.rhythmBestScores = numbers(p.rhythmBestScores, /^[a-z][a-z-]*$/, 100)
  result.dailyMinutesByDate = numbers(p.dailyMinutesByDate, date, 1440)
  result.dailySeconds = numbers(p.dailySeconds, date, 59)
  for (const [k, c] of Object.entries(p.dailyChecklistByDate ?? {})) {
    if (date.test(k) && c)
      result.dailyChecklistByDate[k] = { lesson: !!c.lesson, song: !!c.song, drill: !!c.drill }
  }
  return result
}

export function loadProgress() {
  for (const key of [KEY, OLD_KEY]) {
    try {
      const raw = localStorage.getItem(key)
      if (raw == null) continue
      try {
        return parseProgress(raw)
      } catch {
        if (key === KEY) localStorage.setItem(KEY + '_unreadable', raw)
      }
    } catch {
      /* Local storage can be disabled. */
    }
  }
  return createDefaultProgress()
}

export function saveProgress(p: UserProgress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
    return true
  } catch {
    return false
  }
}

export function mark(p: UserProgress, task: keyof DailyChecklist, day = getTodayKey()): UserProgress {
  const cur = p.dailyChecklistByDate[day] ?? blankDay
  if (cur[task]) return p
  return { ...p, dailyChecklistByDate: { ...p.dailyChecklistByDate, [day]: { ...cur, [task]: true } } }
}

export function addTime(p: UserProgress, seconds: number, day = getTodayKey()): UserProgress {
  const total = (p.dailySeconds[day] || 0) + number(seconds, 86400)
  return {
    ...p,
    dailySeconds: { ...p.dailySeconds, [day]: total % 60 },
    dailyMinutesByDate: {
      ...p.dailyMinutesByDate,
      [day]: (p.dailyMinutesByDate[day] || 0) + Math.floor(total / 60),
    },
  }
}

export function recordSong(
  p: UserProgress,
  s: PracticeSession,
  seconds = s.durationSec,
  day = getTodayKey()
): UserProgress {
  if (!validSession(s) || !(s.correct + s.wrong)) return p
  const prev = p.songStats[s.songId]
  const stat: SongProgress = {
    ...prev,
    lastPlayedAt: day,
    sessions: (prev?.sessions || 0) + 1,
    bestAccuracy: Math.max(prev?.bestAccuracy || 0, s.accuracy),
    mastered: prev?.mastered || (s.fullSong && s.mode === 'playalong' && s.mastered),
  }
  if (s.fullSong && s.mode === 'playalong')
    stat.bestFullAccuracy = Math.max(prev?.bestFullAccuracy || 0, s.accuracy)
  return mark(
    addTime(
      { ...p, songStats: { ...p.songStats, [s.songId]: stat }, history: [s, ...p.history].slice(0, 100) },
      seconds,
      day
    ),
    'song',
    day
  )
}

export function dateKey(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
export function recentDays(p: UserProgress, count: number, today = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today)
    d.setDate(d.getDate() - count + i + 1)
    const key = dateKey(d)
    return { day: d, key, seconds: (p.dailyMinutesByDate[key] || 0) * 60 + (p.dailySeconds[key] || 0) }
  })
}
export function getStreakDays(p: UserProgress, today = new Date()) {
  let streak = 0
  const d = new Date(today)
  for (let i = 0; i < 3660; i++) {
    const k = dateKey(d)
    if (p.dailyMinutesByDate[k] || p.dailySeconds[k]) streak++
    else if (i) break
    d.setDate(d.getDate() - 1)
  }
  return streak
}
