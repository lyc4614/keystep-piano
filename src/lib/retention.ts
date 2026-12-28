import { ALL_LESSONS } from '../data/curriculum.ts'
import { recentDays } from './storage.ts'
import type { LessonAttempt, PracticeSession, UserProgress } from '../types/music'

// UTC is used only to number *local calendar dates*. An elapsed-time division
// would place late-evening attempts or DST transitions on the wrong day.
function dayNumber(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
}

export const reviewIntervals = [1, 3, 7, 14, 28] as const
export type ReviewState = 'read' | 'retry' | 'supported' | 'independent' | 'retained'
interface Review {
  lessonId: string
  title: string
  state: ReviewState
  untilDue?: number
  latest?: LessonAttempt
  recalls: { day: number; success: boolean }[]
}

function independent(result: LessonAttempt) {
  return result.passed && !result.assisted
}

function chronological<T extends { at: string }>(values: T[]) {
  // Newest first at rest. Reverse first to preserve event order on tied timestamps.
  return [...values].reverse().sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
}

export function lessonReviews(
  p: Pick<UserProgress, 'lessonAttempts' | 'completedLessonIds'>,
  today = new Date()
) {
  const now = dayNumber(today)
  const attempts = new Map<string, Map<number, LessonAttempt[]>>()
  for (const attempt of chronological(p.lessonAttempts ?? [])) {
    const day = dayNumber(new Date(attempt.at))
    if (!Number.isFinite(day) || day > now) continue
    const lesson = attempts.get(attempt.lessonId) ?? new Map<number, LessonAttempt[]>()
    const group = lesson.get(day) ?? []
    group.push(attempt)
    lesson.set(day, group)
    attempts.set(attempt.lessonId, lesson)
  }
  const reviews: Review[] = []
  for (const { id: lessonId, title } of ALL_LESSONS) {
    const days = attempts.get(lessonId)
    const review: Review = { lessonId, title, state: 'read', recalls: [] }
    if (!days) {
      if (p.completedLessonIds.includes(lessonId)) reviews.push(review)
      continue
    }
    let level = -1
    let due = 0
    for (const [day, tries] of days) {
      const first = tries[0]
      const last = tries[tries.length - 1]
      review.latest = last
      if (level >= 0 && day >= due) review.recalls.push({ day, success: independent(first) })
      if (!independent(last)) {
        level = -1
        review.state = last.passed ? 'supported' : 'retry'
        due = day + 1
        continue
      }
      // A same-day correction establishes a starting point, never retention.
      // Early successful practice must not move the scheduled check further away.
      if (level < 0 || !independent(first)) {
        level = 0
      } else if (day >= due) {
        level = Math.min(reviewIntervals.length - 1, level + 1)
      } else continue
      review.state = level === 0 ? 'independent' : 'retained'
      due = day + reviewIntervals[level]
    }
    review.untilDue = due - now
    reviews.push(review)
  }
  // Keep the original course order as a tie-breaker.
  return reviews.sort((a, b) => (a.untilDue ?? Infinity) - (b.untilDue ?? Infinity))
}

export function nextReview(
  p: UserProgress,
  today = new Date()
): { lessonId: string; reason: string } | undefined {
  const first = lessonReviews(p, today)[0]
  if (!first || first.untilDue === undefined || first.untilDue > 0) return
  const reason =
    first.state === 'retry'
      ? '上次还没通过，分步练一遍再试'
      : first.state === 'supported'
        ? '上次用过提示，今天独立试一次'
        : '到复测日了，先不看提示试一次'
  return { lessonId: first.lessonId, reason }
}

type Comparison = {
  song: PracticeSession
  current: PracticeSession[]
  previous: PracticeSession[]
}

// Use at most one take per day per exact set of playing conditions.
// Prefer a piece with comparable data over a more recent one-off performance.
function comparableTakes(p: UserProgress, start: number, end: number) {
  const groups = new Map<string, Comparison>()
  const seen = new Set<string>()
  const windowSize = end - start + 1
  for (const song of chronological(p.history)) {
    const day = dayNumber(new Date(song.at))
    if (
      !(day >= start - windowSize && day <= end) ||
      !song.fullSong ||
      song.fromSeek ||
      song.mode !== 'playalong'
    )
      continue
    const key = [song.songId, song.guide, song.hand, song.speed, song.target].join('/')
    const slot = key + '/' + day
    if (seen.has(slot)) continue
    seen.add(slot)
    const group = groups.get(key) ?? { song, current: [], previous: [] }
    if (day >= start) {
      group.current.push(song)
      group.song = song
    } else group.previous.push(song)
    groups.set(key, group)
  }
  const matches = [...groups.values()]
    .filter((group) => group.current.length)
    .sort((a, b) => Date.parse(b.song.at) - Date.parse(a.song.at))
  return matches.find((group) => group.previous.length) ?? matches[0]
}

export function periodReview(p: UserProgress, span: 7 | 28, today = new Date()) {
  const end = dayNumber(today)
  const start = end - span + 1
  const days = recentDays(p, 2 * span, today)
  const lessons = lessonReviews(p, today)
  const recalls = lessons.flatMap((l) => l.recalls)
  const performance = comparableTakes(p, start, end)
  const activity = new Set(
    [...(p.lessonAttempts ?? []), ...p.history, ...p.transfers].map((a) => dayNumber(new Date(a.at)))
  )
  function period(offset: number, plays: PracticeSession[]) {
    const low = start - offset
    const inPeriod = (day: number) => day >= low && day < low + span
    const chart = days.slice(span - offset, span * 2 - offset).map(({ day, key, seconds }) => {
      const marked = p.dailyChecklistByDate[key]
      return {
        day,
        key,
        seconds,
        active: Boolean(
          seconds || marked?.lesson || marked?.song || marked?.drill || activity.has(dayNumber(day))
        ),
      }
    })
    const tests = recalls.filter((x) => inPeriod(x.day))
    const phrases = p.transfers.filter((t) => t.total === 8 && inPeriod(dayNumber(new Date(t.at))))
    const target = plays.reduce((sum, s) => sum + s.target, 0)
    const correct = plays.reduce((sum, s) => sum + s.correct, 0)
    const wrong = plays.reduce((sum, s) => sum + s.wrong, 0)
    const timing = plays.filter(
      (s) => s.onTime != null && Number.isInteger(s.onTime) && s.onTime >= 0 && s.onTime <= s.correct
    )
    return {
      chart,
      days: chart.filter((d) => d.active).length,
      seconds: chart.reduce((sum, d) => sum + d.seconds, 0),
      recalls: tests.length,
      retained: tests.filter((t) => t.success).length,
      phrases: phrases.length,
      sight: phrases.reduce((sum, t) => sum + t.correct, 0),
      takes: plays.length,
      hits: correct,
      attempts: target + wrong,
      timedTargets: timing.reduce((sum, s) => sum + s.target, 0),
      onTime: timing.reduce((sum, s) => sum + (s.onTime ?? 0), 0),
    }
  }
  return {
    lessons,
    song: performance?.song,
    current: period(0, performance?.current ?? []),
    previous: period(span, performance?.previous ?? []),
  }
}
