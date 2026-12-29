import type { UserProgress, SongProgress } from '../types/music'
import { blankDay, createDefaultProgress, parseProgress } from './storage.ts'

function recent<T extends { at: string }>(remote: T[], local: T[], base: T[], key: (row: T) => string) {
  const seen = new Set([...base, ...remote].map(key))
  const result = [...remote]
  for (const row of local) {
    if (seen.has(key(row))) continue
    result.push(row)
    seen.add(key(row))
  }
  return result.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

function selections(remote: string[], local: string[], base: string[]) {
  const kept = remote.filter((id) => !base.includes(id) || local.includes(id))
  return [...new Set([...kept, ...local.filter((id) => !base.includes(id))])]
}

function seconds(p: UserProgress, day: string) {
  return (p.dailyMinutesByDate[day] || 0) * 60 + (p.dailySeconds[day] || 0)
}

// Cloud edits share a baseline. Add just the local delta to the new server
// state. A JSON backup has no baseline, so use maxima for aggregate counters
// to avoid counting repeated imports as new practice.
export function mergeProgress(
  remote: UserProgress,
  local: UserProgress,
  baseline?: UserProgress
): UserProgress {
  const base = baseline ?? createDefaultProgress()
  const count = (r = 0, l = 0, b = 0) => (baseline ? r + Math.max(0, l - b) : Math.max(r, l))
  const prefer = <T>(r: T, l: T, b: T) => (l !== b && (baseline || r === b) ? l : r)
  const out: UserProgress = {
    ...remote,
    goal: prefer(remote.goal, local.goal, base.goal),
    theme: prefer(remote.theme, local.theme, base.theme),
    guideLevel: prefer(remote.guideLevel, local.guideLevel, base.guideLevel),
    tonePreset: prefer(remote.tonePreset, local.tonePreset, base.tonePreset),
    activeSongId: prefer(remote.activeSongId, local.activeSongId, base.activeSongId),
    hideIntroBanner: prefer(remote.hideIntroBanner, local.hideIntroBanner, base.hideIntroBanner),
    audio: {
      volume: prefer(remote.audio.volume, local.audio.volume, base.audio.volume),
      room: prefer(remote.audio.room, local.audio.room, base.audio.room),
      touch: prefer(remote.audio.touch, local.audio.touch, base.audio.touch),
      keyNoise: prefer(remote.audio.keyNoise, local.audio.keyNoise, base.audio.keyNoise),
    },
    completedLessonIds: selections(
      remote.completedLessonIds,
      local.completedLessonIds,
      base.completedLessonIds
    ),
    favoriteSongIds: selections(remote.favoriteSongIds, local.favoriteSongIds, base.favoriteSongIds),
    history: recent(remote.history, local.history, base.history, (s) => s.songId + '/' + s.at),
    transfers: recent(remote.transfers, local.transfers, base.transfers, (t) => t.at),
    lessonAttempts: recent(
      remote.lessonAttempts,
      local.lessonAttempts,
      base.lessonAttempts,
      (a) => a.lessonId + '/' + a.at
    ),
    dailyMinutesByDate: { ...remote.dailyMinutesByDate },
    dailySeconds: { ...remote.dailySeconds },
    dailyChecklistByDate: { ...remote.dailyChecklistByDate },
    rhythmBestScores: { ...remote.rhythmBestScores },
    songStats: { ...remote.songStats },
    chordQuizStats: {
      total: count(remote.chordQuizStats.total, local.chordQuizStats.total, base.chordQuizStats.total),
      correct: count(
        remote.chordQuizStats.correct,
        local.chordQuizStats.correct,
        base.chordQuizStats.correct
      ),
    },
  }
  const days = new Set([...Object.keys(local.dailyMinutesByDate), ...Object.keys(local.dailySeconds)])
  for (const day of days) {
    const total = Math.min(86400, count(seconds(remote, day), seconds(local, day), seconds(base, day)))
    out.dailyMinutesByDate[day] = Math.floor(total / 60)
    out.dailySeconds[day] = total % 60
  }
  for (const [day, l] of Object.entries(local.dailyChecklistByDate)) {
    const r = remote.dailyChecklistByDate[day] ?? blankDay
    out.dailyChecklistByDate[day] = {
      drill: r.drill || l.drill,
      lesson: r.lesson || l.lesson,
      song: r.song || l.song,
    }
  }
  for (const [id, score] of Object.entries(local.rhythmBestScores)) {
    out.rhythmBestScores[id] = Math.max(remote.rhythmBestScores[id] ?? 0, score)
  }
  for (const [id, l] of Object.entries(local.songStats)) {
    const r = remote.songStats[id]
    if (!r) {
      out.songStats[id] = l
      continue
    }
    const stat: SongProgress = {
      sessions: count(r.sessions, l.sessions, base.songStats[id]?.sessions),
      lastPlayedAt: r.lastPlayedAt > l.lastPlayedAt ? r.lastPlayedAt : l.lastPlayedAt,
      bestAccuracy: Math.max(r.bestAccuracy, l.bestAccuracy),
      mastered: r.mastered || l.mastered,
    }
    for (const k of ['bestFullAccuracy', 'legacyBest'] as const) {
      if (r[k] != null || l[k] != null) stat[k] = Math.max(r[k] ?? 0, l[k] ?? 0)
    }
    out.songStats[id] = stat
  }
  const l = local.sightReadingStats,
    r = remote.sightReadingStats,
    b = base.sightReadingStats
  const mistakes = { ...r.mistakeCounts }
  for (const [key, value] of Object.entries(l.mistakeCounts)) {
    const midi = Number(key)
    const old = mistakes[midi] || 0
    mistakes[midi] = baseline ? Math.max(0, old + value - (b.mistakeCounts[midi] || 0)) : Math.max(old, value)
  }
  out.sightReadingStats = {
    total: count(r.total, l.total, b.total),
    correct: count(r.correct, l.correct, b.correct),
    bestStreak: Math.max(r.bestStreak, l.bestStreak),
    avgReactionMs: l.total > b.total && (baseline || l.total > r.total) ? l.avgReactionMs : r.avgReactionMs,
    mistakeCounts: mistakes,
  }
  return parseProgress(JSON.stringify(out))
}
