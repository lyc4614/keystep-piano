import type { PracticePreset, PracticeSession, UserProgress } from '../types/music'
import { getSongById, REPERTOIRE } from '../data/repertoire.ts'
import { ALL_LESSONS } from '../data/curriculum.ts'
import { getPitchInfo } from './musicTheory.ts'
import { availableHands } from './practice.ts'
import { mostMissedPitch } from './learningExercises.ts'
import { nextReview } from './retention.ts'

export const firstPhrase: PracticePreset = { mode: 'wait', hand: 'right', start: 1, end: 2, guide: 'full' }
export const titleOf = (id: string) => getSongById(id).title.split(' · ')[0]
export const rate = (count: number, total: number) => (total ? Math.round((100 * count) / total) + '%' : '—')
export const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((t) => String(t).padStart(2, '0')).join(':')

export function weakSpots(history: PracticeSession[]) {
  const spots = new Map<string, PracticeSession>()
  // A clean retry clears only the measures and skills actually replayed.
  for (const s of history.slice(0, 100).reverse()) {
    const song = getSongById(s.songId)
    if (!s.fromSeek && s.accuracy >= 90 && !s.missed && !s.wrong && !s.weakMeasure) {
      for (const [key, w] of spots) {
        const measure = w.weakMeasure
        if (!measure || s.songId !== w.songId) continue
        // A two-hand piece may have a one-hand pickup. Retrying just that bar
        // selects the only active hand, which still covers the original task.
        if (s.hand !== 'both' && s.hand !== w.hand) {
          const voices = availableHands(song, measure, measure)
          if (w.hand !== 'both' || voices.length !== 1 || voices[0] !== s.hand) continue
        }
        if (w.mode === 'playalong' && s.mode === 'wait') continue
        if (s.fullSong || (s.start && s.end && s.start <= measure && s.end >= measure)) spots.delete(key)
      }
    }
    if (s.weakMeasure && s.weakMeasure <= song.totalMeasures && s.weakMeasure > 0) {
      const key = [s.songId, s.hand, s.mode, s.weakMeasure].join('/')
      spots.delete(key)
      spots.set(key, s)
    }
  }
  return [...spots.values()].reverse()
}

export function retryPreset(s: PracticeSession): PracticePreset {
  const m = s.weakMeasure || 1
  return {
    start: Math.max(1, m - 1),
    end: m,
    hand: s.hand,
    mode: s.mode,
    guide: s.guide,
    speed: Math.min(0.7, s.speed),
  }
}

export function makePlan(p: UserProgress) {
  const review = nextReview(p)
  const lesson = review
    ? ALL_LESSONS.find((l) => l.id === review.lessonId)
    : ALL_LESSONS.find((l) => !p.completedLessonIds.includes(l.id))
  const weak = weakSpots(p.history)
  const recent = p.history[0]
  const todaySong = weak[0]?.songId ?? p.activeSongId
  const song = getSongById(todaySong)
  const prev = p.history.find((s) => s.songId === todaySong)
  const beginner = !recent && todaySong === 'ode-to-joy' && !Object.keys(p.songStats).length
  const challenge = !!prev && prev.fullSong && prev.accuracy >= 90 && !weak.length
  const preset: PracticePreset = beginner
    ? firstPhrase
    : weak.length
      ? retryPreset(weak[0])
      : challenge
        ? {
            mode: 'playalong',
            speed: prev.guide === 'pure' ? Math.min(1, prev.speed + 0.1) : 0.75,
            guide: prev.guide === 'full' ? 'landmark' : 'pure',
          }
        : { mode: 'wait', guide: p.guideLevel }
  const pitch = mostMissedPitch(p.sightReadingStats.mistakeCounts)?.question
  const drill =
    weak[0]?.mode === 'playalong'
      ? 'rhythm'
      : pitch
        ? 'sight'
        : recent || p.sightReadingStats.total >= 10
          ? 'transfer'
          : 'sight'
  const warmup = drill === 'transfer' ? '八音视奏' : drill === 'rhythm' ? '节奏拍打' : '识谱热身'
  const detail =
    drill === 'transfer'
      ? '换一条旋律，试试只看谱弹奏'
      : drill === 'rhythm'
        ? '先跟着节拍器拍准每一拍'
        : pitch
          ? '重点复习 ' + getPitchInfo(pitch.midi, pitch.accidentalPref).displayName + ' 附近的音'
          : '从中央 C 到 G，认一认五个音'
  const minutes = p.goal === 5 ? [1, 3, 1] : p.goal === 15 ? [3, 8, 4] : [5, 15, 10]
  return {
    song,
    beginner,
    weak,
    lesson,
    review,
    drill,
    warmup,
    detail,
    preset,
    minutes,
    challenge,
    mastered: REPERTOIRE.filter((s) => p.songStats[s.id]?.mastered).length,
  } as const
}
