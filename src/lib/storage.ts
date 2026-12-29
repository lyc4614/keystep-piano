import type {
  DailyChecklist,
  LessonAttempt,
  PracticeSession,
  SongProgress,
  UserProgress,
} from '../types/music'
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
    lessonAttempts: [],
    audio: { volume: 85, room: 18, touch: 'balanced', keyNoise: true },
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
    (s.onTime === undefined || (Number.isInteger(s.onTime) && s.onTime >= 0 && s.onTime <= s.correct)) &&
    s.target > 0 &&
    s.accuracy <= 100 &&
    s.speed <= 1.2 &&
    s.speed >= 0.4 &&
    [s.speed, s.accuracy, s.correct, s.wrong, s.missed, s.target, s.durationSec].every(
      (v) => Number.isFinite(v) && v >= 0
    )
  )
}

function recentAttempts(entries: LessonAttempt[]) {
  const counts = new Map<string, number>()
  const days = new Map<string, Map<string, LessonAttempt>>()
  const keep = new Set<LessonAttempt>()
  const sorted = entries
    .filter(
      (a) =>
        a &&
        lessons.has(a.lessonId) &&
        typeof a.at === 'string' &&
        Number.isFinite(Date.parse(a.at)) &&
        Number.isInteger(a.total) &&
        a.total > 0 &&
        a.total <= 128 &&
        Number.isInteger(a.correct) &&
        a.correct >= 0 &&
        a.correct <= a.total &&
        typeof a.passed === 'boolean' &&
        typeof a.assisted === 'boolean'
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  // Retain first and last attempts from earlier study days even after
  // many repeats. Retention is decided by the first attempt on a due date.
  for (const a of sorted) {
    const n = counts.get(a.lessonId) || 0
    if (n < 30) keep.add(a)
    counts.set(a.lessonId, n + 1)
    const lessonDays = days.get(a.lessonId) ?? new Map<string, LessonAttempt>()
    days.set(a.lessonId, lessonDays)
    const d = dateKey(new Date(a.at))
    if (!lessonDays.has(d)) {
      if (lessonDays.size >= 60) continue
      keep.add(a)
    }
    lessonDays.set(d, a)
  }
  for (const rows of days.values()) for (const first of rows.values()) keep.add(first)
  return sorted
    .filter((a) => keep.has(a))
    .map(({ lessonId, at, correct, total, passed, assisted, variant }) => ({
      lessonId,
      ...(variant != null && Number.isSafeInteger(variant) && variant >= 0 ? { variant } : {}),
      at,
      correct,
      total,
      passed,
      assisted,
    }))
}

// Keep the most recent 100 runs for immediate feedback plus earlier daily
// benchmarks so practising a short loop cannot erase the comparison period.
function recentRuns(entries: PracticeSession[]) {
  if (entries.length <= 100) return entries
  const first = new Map<string, PracticeSession>()
  for (const s of entries) {
    if (!s.fullSong || s.fromSeek || s.mode !== 'playalong') continue
    const key = [dateKey(new Date(s.at)), s.songId, s.hand, s.guide, s.speed, s.target].join('/')
    if (first.size < 400 || first.has(key)) first.set(key, s)
  }
  const benchmarks = new Set(first.values())
  return entries.filter((s, i) => i < 100 || benchmarks.has(s))
}

export function recordLesson(p: UserProgress, attempt: LessonAttempt): UserProgress {
  const lessonAttempts = recentAttempts([attempt, ...p.lessonAttempts])
  if (!lessonAttempts.some((a) => a.lessonId === attempt.lessonId && a.at === attempt.at)) return p
  const completedLessonIds =
    attempt.passed && !attempt.assisted && !p.completedLessonIds.includes(attempt.lessonId)
      ? [...p.completedLessonIds, attempt.lessonId]
      : p.completedLessonIds
  return mark({ ...p, lessonAttempts, completedLessonIds }, 'lesson')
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
  if (Array.isArray(p.lessonAttempts)) result.lessonAttempts = recentAttempts(p.lessonAttempts)
  if (p.audio) {
    const { volume, room, touch, keyNoise } = p.audio
    if (Number.isFinite(volume)) result.audio.volume = number(volume, 100)
    if (Number.isFinite(room)) result.audio.room = number(room, 100)
    if (touch === 'soft' || touch === 'firm') result.audio.touch = touch
    if (typeof keyNoise === 'boolean') result.audio.keyNoise = keyNoise
  }
  result.completedLessonIds = [...new Set(p.completedLessonIds.filter((id) => lessons.has(id)))]
  if (Array.isArray(p.favoriteSongIds))
    result.favoriteSongIds = [...new Set(p.favoriteSongIds.filter((id) => songs.has(id)))]
  if (p.activeSongId && songs.has(p.activeSongId)) result.activeSongId = p.activeSongId
  if (p.theme === 'night') result.theme = p.theme
  if (p.hideIntroBanner === true) result.hideIntroBanner = true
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
  if (Array.isArray(p.history)) result.history = recentRuns(p.history.filter(validSession))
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
      .slice(0, 1000)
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
      { ...p, songStats: { ...p.songStats, [s.songId]: stat }, history: recentRuns([s, ...p.history]) },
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
    const checks = p.dailyChecklistByDate[k]
    if (p.dailyMinutesByDate[k] || p.dailySeconds[k] || checks?.drill || checks?.song || checks?.lesson)
      streak++
    else if (i) break
    d.setDate(d.getDate() - 1)
  }
  return streak
}
