import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  BookOpen,
  Award,
  Eye,
  Music2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react'
import type { DrillTab, NoteEvent, UserProgress } from '../types/music'
import { CHORD_ROOTS, CHORD_TYPES, POP_PROGRESSIONS, getPitchInfo } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'
import { midiManager } from '../lib/midiManager'
import { GrandStaff } from './GrandStaff'
import { PianoKeyboard } from './PianoKeyboard'

import { useDemoQueue, useLearningKeys } from './useLearningKeys'
import { TransferTrainer } from './TransferTrainer'
import {
  chordSpelling,
  rhythmScore,
  openingSightQuestion,
  pickWeightedQuestion,
  SIGHT_SCOPES,
  type SightScope,
  type SightQuestion,
} from '../lib/learningExercises'
import './learning.css'

interface DrillsViewProps {
  onRecordTransfer: (correct: number, total: number) => void
  initialTab?: DrillTab
  progress: UserProgress
  onRecordSightResult: (midi: number, correct: boolean, reactionMs: number, streak: number) => void
  onRecordRhythmScore: (patternId: string, score: number) => void
  onRecordChordQuiz: (correct: boolean) => void
}

/* ==================== 1. SIGHT-READING BLITZ ==================== */

const SightReadingTrainer: React.FC<{
  progress: UserProgress
  onRecord: (midi: number, correct: boolean, reactionMs: number, streak: number) => void
}> = ({ progress, onRecord }) => {
  const [opening] = useState(() => openingSightQuestion(progress.sightReadingStats.mistakeCounts))
  const [scope, setScope] = useState<SightScope>(opening.scope)
  const [showLandmarkHint, setShowLandmarkHint] = useState(true)
  const [streak, setStreak] = useState(0)
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong'
    text: string
  } | null>(null)
  const nextTimer = useRef<number | undefined>(undefined)
  const flashTimer = useRef<number | undefined>(undefined)
  const answered = useRef(false)
  const solved = useRef(false)
  const resetQuestion = () => {
    window.clearTimeout(nextTimer.current)
    window.clearTimeout(flashTimer.current)
    answered.current = false
    solved.current = false
    setWrongMidis(new Set())
  }
  useEffect(
    () => () => {
      window.clearTimeout(nextTimer.current)
      window.clearTimeout(flashTimer.current)
    },
    []
  )
  const [wrongMidis, setWrongMidis] = useState<Set<number>>(new Set())
  const [question, setQuestion] = useState<SightQuestion>(opening.question)
  const questionStartRef = useRef(0)
  useEffect(() => {
    questionStartRef.current = performance.now()
  }, [])

  const currentScopeDef = SIGHT_SCOPES.find((s) => s.id === scope)!

  const nextQuestion = useCallback(
    (sc: SightScope, avoid?: number) => {
      const def = SIGHT_SCOPES.find((s) => s.id === sc)!
      const q = pickWeightedQuestion(def.pool, progress.sightReadingStats.mistakeCounts, avoid)
      setQuestion(q)
      questionStartRef.current = performance.now()
    },
    [progress.sightReadingStats.mistakeCounts]
  )

  const handleAnswer = useCallback(
    (midi: number) => {
      if (solved.current) return
      const first = !answered.current
      answered.current = true
      const reaction = Math.min(8000, Math.round(performance.now() - questionStartRef.current))
      const expected = getPitchInfo(question.midi, question.accidentalPref)
      const pressed = getPitchInfo(midi)

      if (midi === question.midi) {
        solved.current = true
        const nextStreak = first ? streak + 1 : 0
        setStreak(nextStreak)
        setFeedback({
          status: 'correct',
          text: first
            ? `正确！${expected.displayName} (${expected.solfege}) · 反应 ${(reaction / 1000).toFixed(2)}s`
            : `已改正 · ${expected.displayName}，本题按首次作答计分`,
        })
        if (first) onRecord(question.midi, true, reaction, nextStreak)
        nextTimer.current = window.setTimeout(() => {
          resetQuestion()
          setFeedback(null)
          nextQuestion(scope, question.midi)
        }, 420)
      } else {
        setStreak(0)
        setFeedback({
          status: 'wrong',
          text: `刚才按了 ${pressed.displayName}，目标音是 ${expected.displayName} (${expected.solfege})，再试一次！`,
        })
        setWrongMidis(new Set([midi]))
        window.clearTimeout(flashTimer.current)
        flashTimer.current = window.setTimeout(() => setWrongMidis(new Set()), 420)
        if (first) onRecord(question.midi, false, reaction, 0)
      }
    },
    [question, streak, onRecord, nextQuestion, scope]
  )

  const keys = useLearningKeys(handleAnswer)

  const staffNote: NoteEvent[] = useMemo(
    () => [
      {
        id: 'sight-q',
        midi: question.midi,
        startBeat: 1.5,
        duration: 2,
        hand: question.clef === 'treble' ? 'right' : 'left',
        clef: question.clef,
        accidentalPref: question.accidentalPref,
      },
    ],
    [question]
  )

  const topWeakNotes = useMemo(() => {
    return Object.entries(progress.sightReadingStats.mistakeCounts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([m, c]) => ({
        pitch: getPitchInfo(Number(m), [63, 70].includes(Number(m)) ? 'flat' : 'sharp'),
        count: c,
      }))
  }, [progress.sightReadingStats.mistakeCounts])

  const acc =
    progress.sightReadingStats.total > 0
      ? Math.round((progress.sightReadingStats.correct / progress.sightReadingStats.total) * 100)
      : 0

  return (
    <div className="space-y-5">
      {/* Scope selector */}
      <div className="sight-scopes flex flex-wrap gap-2">
        {SIGHT_SCOPES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={scope === s.id}
            title={s.desc}
            onClick={() => {
              resetQuestion()
              setScope(s.id)
              setFeedback(null)
              setStreak(0)
              nextQuestion(s.id)
            }}
            className="px-3.5 py-2 rounded-xl border text-left transition-all cursor-pointer"
            style={{
              borderColor: scope === s.id ? 'var(--accent-rh)' : 'var(--border-subtle)',
              backgroundColor: scope === s.id ? 'var(--accent-rh-soft)' : 'var(--bg-surface)',
            }}
          >
            <div className="text-xs font-bold">{s.label}</div>
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {s.desc}
            </div>
          </button>
        ))}
      </div>

      {/* Main Sight-Reading Card */}
      <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span>
              当前连击：
              <strong className="text-base font-mono" style={{ color: 'var(--accent-rh)' }}>
                {streak}
              </strong>
            </span>
            <span>
              历史最佳：<strong className="font-mono">{progress.sightReadingStats.bestStreak}</strong>
            </span>
            <span>
              总准确率：<strong className="font-mono">{acc}%</strong>
            </span>
            {progress.sightReadingStats.avgReactionMs > 0 && (
              <span>
                平均反应：
                <strong className="font-mono">
                  {(progress.sightReadingStats.avgReactionMs / 1000).toFixed(2)}s
                </strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => pianoAudio.noteOn(question.midi, 0.78, 1.0)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-soft)' }}
            >
              <Volume2 className="w-3.5 h-3.5" /> 听音提示
            </button>
            <button
              type="button"
              onClick={() => setShowLandmarkHint((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
              style={{
                borderColor: showLandmarkHint ? 'var(--accent-lh)' : 'var(--border-subtle)',
                backgroundColor: showLandmarkHint ? 'var(--accent-lh-soft)' : 'transparent',
                color: showLandmarkHint ? 'var(--accent-lh)' : 'var(--text-secondary)',
              }}
            >
              <Eye className="w-3.5 h-3.5" />
              {showLandmarkHint ? '地标提示：开' : '纯谱盲测'}
            </button>
          </div>
        </div>

        {/* Single-note Staff Display */}
        <div className="max-w-md mx-auto">
          <GrandStaff
            notes={staffNote}
            totalMeasures={1}
            singleClef={question.clef}
            guideLevel={showLandmarkHint ? 'landmark' : 'pure'}
            compact
          />
        </div>

        {/* Feedback banner */}
        <div className="min-h-10 flex items-center justify-center">
          {feedback ? (
            <div
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold"
              style={{
                backgroundColor:
                  feedback.status === 'correct' ? 'var(--accent-ok-soft)' : 'var(--accent-err-soft)',
                color: feedback.status === 'correct' ? 'var(--accent-ok)' : 'var(--accent-err)',
              }}
            >
              {feedback.text}
            </div>
          ) : (
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              请直接按下对应的钢琴键（支持点击下方琴键 / 电脑键盘 / USB 电钢琴）
            </p>
          )}
        </div>

        <PianoKeyboard
          startMidi={scope === 'bass-start' || scope === 'grand' ? 48 : 60}
          endMidi={
            scope === 'bass-start' ? 60 : scope === 'treble-start' ? 67 : scope === 'treble-full' ? 79 : 72
          }
          {...keys}
          wrongMidis={wrongMidis}
          showNoteNames={showLandmarkHint ? 'c-only' : 'none'}
          showLaptopKeys
          laptopBaseMidi={48}
        />

        {/* Adaptive weak notes summary */}
        {topWeakNotes.length > 0 && showLandmarkHint && (
          <details
            className="pt-3 border-t text-xs"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <summary className="font-semibold cursor-pointer">查看优先复习的音</summary>
            {topWeakNotes.map((w) => (
              <span
                key={w.pitch.midi}
                className="inline-block mt-2 mr-2 px-2 py-0.5 rounded-md font-semibold"
                style={{ backgroundColor: 'var(--accent-err-soft)', color: 'var(--accent-err)' }}
              >
                {w.pitch.displayName} ({w.pitch.solfege})
              </span>
            ))}
          </details>
        )}
      </div>

      <div className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
        当前题库：{currentScopeDef.label}（{currentScopeDef.pool.length} 个音）
      </div>
    </div>
  )
}

/* ==================== 2. RHYTHM TAPPER ==================== */

interface RhythmPattern {
  id: string
  name: string
  desc: string
  defaultBpm: number
  totalBeats: number // 8 beats = 2 bars of 4/4
  targetBeats: number[] // beat offsets starting from 0
}

const RHYTHM_PATTERNS: RhythmPattern[] = [
  {
    id: 'basic-quarters',
    name: '四分与二分音符',
    desc: '先每拍敲一次，再隔一拍敲一次',
    defaultBpm: 76,
    totalBeats: 8,
    targetBeats: [0, 1, 2, 4, 5, 6],
  },
  {
    id: 'eighths-flow',
    name: '八分音符',
    desc: '体会“一 哒、二 哒”半拍均分',
    defaultBpm: 72,
    totalBeats: 8,
    targetBeats: [0, 1, 2, 2.5, 3, 4, 5, 5.5, 6],
  },
  {
    id: 'dotted-rest',
    name: '附点节奏',
    desc: '第一下敲完等一拍半，再敲第二下',
    defaultBpm: 74,
    totalBeats: 8,
    targetBeats: [0, 1.5, 2, 4, 5.5, 6],
  },
  {
    id: 'pop-syncopation',
    name: '切分节奏',
    desc: '数出每个半拍，留意弱拍上的落点',
    defaultBpm: 78,
    totalBeats: 8,
    targetBeats: [0, 1.5, 2.5, 3, 4, 5.5, 6.5, 7],
  },
]

const RhythmTrainer: React.FC<{
  bestScores: Record<string, number>
  onRecordScore: (patternId: string, score: number) => void
}> = ({ bestScores, onRecordScore }) => {
  const [patternId, setPatternId] = useState(RHYTHM_PATTERNS[0].id)
  const pattern = RHYTHM_PATTERNS.find((p) => p.id === patternId)!
  const [bpm, setBpm] = useState(pattern.defaultBpm)
  const [phase, setPhase] = useState<'idle' | 'countin' | 'active' | 'done'>('idle')
  const [countInBeat, setCountInBeat] = useState(0)
  const [playheadBeat, setPlayheadBeat] = useState(0)
  const [lastJudge, setLastJudge] = useState<{ label: string; color: string; offsetMs: number } | null>(null)
  const [hitResults, setHitResults] = useState<
    { targetBeat: number; offsetMs: number; quality: 'perfect' | 'early' | 'late' }[]
  >([])
  const [finalScore, setFinalScore] = useState<number | null>(null)

  const extraTaps = useRef(0)
  const [extraCount, setExtraCount] = useState(0)
  const startTimeRef = useRef<number>(0)
  const matchedTargetsRef = useRef<Set<number>>(new Set())
  const hitResultsRef = useRef<
    { targetBeat: number; offsetMs: number; quality: 'perfect' | 'early' | 'late' }[]
  >([])
  const rafRef = useRef<number | null>(null)
  const lastClickBeatRef = useRef(-5)

  const stopRun = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    setPhase('idle')
    setPlayheadBeat(0)
    setCountInBeat(0)
    setHitResults([])
    setLastJudge(null)
    setFinalScore(null)
  }, [])

  const startRun = useCallback(() => {
    pianoAudio.ensureContext()
    extraTaps.current = 0
    matchedTargetsRef.current.clear()
    hitResultsRef.current = []
    setHitResults([])
    setLastJudge(null)
    setFinalScore(null)
    lastClickBeatRef.current = -5
    const beatMs = 60000 / bpm
    // 4-beat count-in before beat 0
    startTimeRef.current = performance.now() + beatMs * 4
    setPhase('countin')

    const loop = (now: number) => {
      const elapsedBeats = (now - startTimeRef.current) / beatMs
      const beatInt = Math.floor(elapsedBeats)

      if (beatInt > lastClickBeatRef.current && beatInt >= -4 && beatInt < pattern.totalBeats) {
        lastClickBeatRef.current = beatInt
        const isAccent = ((beatInt % 4) + 4) % 4 === 0
        pianoAudio.playMetronomeClick(isAccent)
      }

      if (elapsedBeats < 0) {
        setPhase('countin')
        setCountInBeat(Math.min(4, Math.floor(elapsedBeats + 4) + 1))
        setPlayheadBeat(0)
      } else if (elapsedBeats <= pattern.totalBeats + 0.35) {
        setPhase('active')
        setPlayheadBeat(Math.min(pattern.totalBeats, elapsedBeats))
      } else {
        setPhase('done')
        // Calculate final score
        const results = hitResultsRef.current
        const score = rhythmScore(results, pattern.targetBeats.length, extraTaps.current)
        setExtraCount(extraTaps.current)
        setFinalScore(score)
        if (results.length || extraTaps.current) onRecordScore(pattern.id, score)
        return
      }

      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
  }, [bpm, pattern, onRecordScore])

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const handleTap = useCallback(() => {
    pianoAudio.noteOn(67, 0.72, 0.22)
    if (phase !== 'active' && phase !== 'countin') return

    const beatMs = 60000 / bpm
    const nowBeat = (performance.now() - startTimeRef.current) / beatMs
    const windowBeats = Math.min(0.24, 200 / beatMs)
    if (nowBeat < -windowBeats || nowBeat >= pattern.totalBeats) return

    // Adjacent eighth-note windows must not overlap.
    let bestTarget: number | null = null
    let bestDiff = Infinity
    for (const tb of pattern.targetBeats) {
      if (matchedTargetsRef.current.has(tb)) continue
      const diff = Math.abs(nowBeat - tb)
      if (diff < bestDiff && diff <= windowBeats) {
        bestDiff = diff
        bestTarget = tb
      }
    }

    if (bestTarget !== null) {
      matchedTargetsRef.current.add(bestTarget)
      const offsetMs = Math.round((nowBeat - bestTarget) * beatMs)
      const quality: 'perfect' | 'early' | 'late' =
        Math.abs(offsetMs) <= 75 ? 'perfect' : offsetMs < 0 ? 'early' : 'late'

      const rec = { targetBeat: bestTarget, offsetMs, quality }
      hitResultsRef.current = [...hitResultsRef.current, rec]
      setHitResults(hitResultsRef.current)

      setLastJudge(
        quality === 'perfect'
          ? {
              label: `精准命中 (${offsetMs >= 0 ? '+' : ''}${offsetMs}ms)`,
              color: 'var(--accent-ok)',
              offsetMs,
            }
          : quality === 'early'
            ? { label: `略微抢拍 (${offsetMs}ms)`, color: 'var(--accent-lh)', offsetMs }
            : { label: `略微拖拍 (+${offsetMs}ms)`, color: 'var(--accent-rh)', offsetMs }
      )
    } else {
      extraTaps.current++
      setLastJudge({ label: '这次偏离目标拍，继续跟下一拍', color: 'var(--accent-err)', offsetMs: 0 })
    }
  }, [phase, bpm, pattern.targetBeats, pattern.totalBeats])

  // Spacebar tap support
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, select, textarea, [role="dialog"]')) return
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        if (phase === 'active' || phase === 'countin') {
          handleTap()
        } else if (phase === 'idle' || phase === 'done') {
          startRun()
        }
      }
    }
    window.addEventListener('keydown', onDown)
    return () => window.removeEventListener('keydown', onDown)
  }, [phase, handleTap, startRun])

  useEffect(() => {
    if (phase !== 'active' && phase !== 'countin') return
    return midiManager.subscribe({
      onNoteOn: () => {
        if (!document.querySelector('dialog[open]')) handleTap()
      },
    })
  }, [phase, handleTap])

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {RHYTHM_PATTERNS.map((p) => {
          const active = p.id === patternId
          const best = bestScores[p.id]
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                stopRun()
                setPatternId(p.id)
                setBpm(p.defaultBpm)
              }}
              className="text-left p-3.5 rounded-xl border transition-all cursor-pointer"
              style={{
                borderColor: active ? 'var(--accent-rh)' : 'var(--border-subtle)',
                backgroundColor: active ? 'var(--accent-rh-soft)' : 'var(--bg-surface)',
              }}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold">{p.name}</span>
                {best !== undefined && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: 'var(--accent-ok-soft)', color: 'var(--accent-ok)' }}
                  >
                    最高 {best}分
                  </span>
                )}
              </div>
              <p className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
                {p.desc}
              </p>
            </button>
          )
        })}
      </div>

      <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={phase === 'idle' || phase === 'done' ? startRun : stopRun}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer"
              style={{
                backgroundColor:
                  phase === 'idle' || phase === 'done' ? 'var(--accent-rh)' : 'var(--accent-lh)',
              }}
            >
              {phase === 'idle' || phase === 'done' ? (
                <>
                  <Play className="w-4 h-4" /> 开始 · 预备四拍
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" /> 停止重来
                </>
              )}
            </button>

            <div className="flex items-center gap-2 text-xs">
              <span style={{ color: 'var(--text-muted)' }}>速度</span>
              <input
                type="range"
                aria-label="节拍速度"
                min={55}
                max={105}
                value={bpm}
                disabled={phase === 'active' || phase === 'countin'}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-24 accent-[var(--accent-rh)] cursor-pointer"
              />
              <span className="font-mono font-bold">{bpm} BPM</span>
            </div>
          </div>

          {phase === 'countin' && (
            <span
              className="px-3 py-1 rounded-full text-sm font-bold"
              style={{ backgroundColor: 'var(--accent-lh-soft)', color: 'var(--accent-lh)' }}
            >
              预备拍：{countInBeat} / 4
            </span>
          )}
        </div>

        {/* Visual 2-Measure Beat Track */}
        <div
          className="relative rounded-2xl p-6 border overflow-hidden"
          style={{ backgroundColor: 'var(--staff-paper)', borderColor: 'var(--border-subtle)' }}
        >
          {/* Beat grid lines */}
          <div className="relative h-20">
            {Array.from({ length: pattern.totalBeats + 1 }).map((_, b) => (
              <div
                key={b}
                style={{ left: `${(b / pattern.totalBeats) * 100}%` }}
                className="absolute top-0 bottom-0 flex flex-col justify-between items-center -translate-x-1/2"
              >
                <div
                  className="w-px h-full"
                  style={{
                    backgroundColor: b % 4 === 0 ? 'var(--border-strong)' : 'var(--border-subtle)',
                    width: b % 4 === 0 ? 2 : 1,
                  }}
                />
                {b < pattern.totalBeats && (
                  <span className="text-[10px] font-mono mt-1" style={{ color: 'var(--text-muted)' }}>
                    {(b % 4) + 1}
                  </span>
                )}
              </div>
            ))}

            {/* Target rhythm dots */}
            {pattern.targetBeats.map((tb) => {
              const hit = hitResults.find((h) => h.targetBeat === tb)
              const dotColor = hit
                ? hit.quality === 'perfect'
                  ? 'var(--accent-ok)'
                  : 'var(--accent-lh)'
                : 'var(--accent-rh)'
              const isOffbeat = tb % 1 !== 0
              return (
                <div
                  key={tb}
                  style={{ left: `${(tb / pattern.totalBeats) * 100}%` }}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
                >
                  <div
                    className={`rounded-full flex items-center justify-center text-white font-bold shadow-sm transition-transform ${
                      isOffbeat ? 'w-3.5 h-3.5 sm:w-6 sm:h-6 text-[10px]' : 'w-4 h-4 sm:w-8 sm:h-8 text-xs'
                    }`}
                    style={{
                      backgroundColor: dotColor,
                      transform: hit ? 'scale(1.15)' : 'scale(1)',
                    }}
                  >
                    {isOffbeat ? '&' : Math.floor(tb % 4) + 1}
                  </div>
                </div>
              )
            })}

            {/* Moving Playhead */}
            {phase === 'active' && (
              <div
                style={{
                  left: `${(playheadBeat / pattern.totalBeats) * 100}%`,
                  backgroundColor: 'var(--accent-lh)',
                }}
                className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 transition-none"
              />
            )}
          </div>
        </div>

        {/* Big Tap Pad (Great for both Laptop Spacebar and iPad Touch) */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault()
              handleTap()
            }}
            onClick={(e) => {
              if (e.detail === 0) handleTap()
            }}
            className="w-full max-w-md py-6 rounded-2xl border-2 text-base font-bold transition-transform active:scale-98 cursor-pointer select-none"
            style={{
              borderColor: phase === 'active' ? 'var(--accent-rh)' : 'var(--border-strong)',
              backgroundColor: phase === 'active' ? 'var(--accent-rh-soft)' : 'var(--bg-surface-soft)',
              color: phase === 'active' ? 'var(--accent-rh)' : 'var(--text-secondary)',
            }}
          >
            {phase === 'active' ? '按空格、点这里或弹 MIDI 琴' : '预备四拍后，跟着圆点打拍'}
          </button>

          {lastJudge && (
            <div className="text-sm font-bold" style={{ color: lastJudge.color }}>
              {lastJudge.label}
            </div>
          )}

          {finalScore !== null && (
            <div
              className="px-5 py-3 rounded-xl border text-center space-y-0.5"
              style={{ backgroundColor: 'var(--accent-ok-soft)', borderColor: 'var(--accent-ok)' }}
            >
              <div className="text-base font-bold" style={{ color: 'var(--accent-ok)' }}>
                稳拍评分：{finalScore} / 100
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                命中 {hitResults.length} / {pattern.targetBeats.length} 拍 · 漏{' '}
                {pattern.targetBeats.length - hitResults.length} 拍 · 多敲 {extraCount} 拍
                {!hitResults.length && !extraCount && ' · 未检测到输入，本轮未计入记录'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ==================== 3. POP CHORD LAB & EAR QUIZ ==================== */

const ChordLab: React.FC<{
  quizStats: { total: number; correct: number }
  onRecordQuiz: (correct: boolean) => void
}> = ({ quizStats, onRecordQuiz }) => {
  const { stop, schedule } = useDemoQueue()
  const [rootMidi, setRootMidi] = useState(60)
  const [chordId, setChordId] = useState('maj')
  const [activeProgId, setActiveProgId] = useState<string | null>(null)
  const [activeProgStep, setActiveProgStep] = useState<number | null>(null)
  const [quizTarget, setQuizTarget] = useState<{
    root: number
    typeId: 'maj' | 'min' | 'maj7' | 'dom7'
  } | null>(null)
  const [quizMsg, setQuizMsg] = useState<string | null>(null)

  const chordDef = CHORD_TYPES.find((c) => c.id === chordId) || CHORD_TYPES[0]
  const rootObj = CHORD_ROOTS.find((r) => r.midi === rootMidi) || CHORD_ROOTS[0]
  const chordMidis = useMemo(() => chordDef.intervals.map((iv) => rootMidi + iv), [chordDef, rootMidi])

  const staffNotes: NoteEvent[] = useMemo(
    () => [
      {
        id: 'ch-bass',
        midi: rootMidi - 12,
        startBeat: 0,
        duration: 4,
        hand: 'left',
        clef: 'bass',
      },
      ...chordMidis.map((m, i) => ({
        id: `ch-r-${i}`,
        midi: m,
        accidentalPref: chordSpelling(getPitchInfo(rootMidi), getPitchInfo(m)),
        startBeat: 0,
        duration: 4,
        hand: 'right' as const,
        clef: 'treble' as const,
        chordSymbol: i === 0 ? `${rootObj.label}${chordDef.suffix}` : undefined,
      })),
    ],
    [chordMidis, rootMidi, rootObj.label, chordDef.suffix]
  )

  const playCurrentChord = (arpeggio: boolean) => {
    stop()
    setActiveProgStep(null)
    pianoAudio.playChord([rootMidi - 12, ...chordMidis], arpeggio ? 115 : 12, 1.35, 0.72)
  }

  const playProgression = (progId: string) => {
    const prog = POP_PROGRESSIONS.find((p) => p.id === progId)
    if (!prog) return
    stop()
    pianoAudio.ensureContext()
    setActiveProgId(progId)
    prog.chords.forEach((c, idx) => {
      schedule(() => {
        setActiveProgStep(idx)
        pianoAudio.playChord([c.leftMidi, ...c.rightMidis], 42, 1.25, 0.7)
      }, idx * 1150)
    })
    schedule(
      () => {
        setActiveProgStep(null)
      },
      prog.chords.length * 1150 + 250
    )
  }

  const startEarQuiz = () => {
    stop()
    setActiveProgStep(null)
    const roots = [60, 62, 64, 65, 67, 69]
    const types: ('maj' | 'min' | 'maj7' | 'dom7')[] = ['maj', 'min', 'maj7', 'dom7']
    const root = roots[Math.floor(Math.random() * roots.length)]
    const typeId = types[Math.floor(Math.random() * types.length)]
    setQuizTarget({ root, typeId })
    setQuizMsg(null)
    const def = CHORD_TYPES.find((c) => c.id === typeId)!
    pianoAudio.playChord([root - 12, ...def.intervals.map((i) => root + i)], 50, 1.4, 0.75)
  }

  const answerEarQuiz = (choice: 'maj' | 'min' | 'maj7' | 'dom7') => {
    if (!quizTarget || quizMsg) return
    const correct = choice === quizTarget.typeId
    const actualName = CHORD_TYPES.find((c) => c.id === quizTarget.typeId)!.name
    onRecordQuiz(correct)
    setQuizMsg(
      correct
        ? `听对了！这就是「${actualName}」的色彩。`
        : `答偏了，刚才是「${actualName}」，点重播再感受一下它的味道！`
    )
  }

  return (
    <div className="space-y-6">
      {/* Chord Explorer */}
      <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">看和弦，听区别</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              先选根音，再切换和弦类型。留意哪些音发生了变化。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playCurrentChord(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
              style={{ backgroundColor: 'var(--accent-rh)' }}
            >
              <Volume2 className="w-3.5 h-3.5" /> 柱式试听
            </button>
            <button
              type="button"
              onClick={() => playCurrentChord(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer"
              style={{
                borderColor: 'var(--accent-lh)',
                color: 'var(--accent-lh)',
                backgroundColor: 'var(--accent-lh-soft)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5" /> 琶音分解
            </button>
          </div>
        </div>

        {/* Root & Quality Pickers */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex flex-wrap gap-1.5">
            {CHORD_ROOTS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => {
                  stop()
                  setActiveProgStep(null)
                  setRootMidi(r.midi)
                  const midis = chordDef.intervals.map((iv) => r.midi + iv)
                  pianoAudio.playChord([r.midi - 12, ...midis], 25, 1.1, 0.72)
                }}
                className="w-9 h-9 rounded-xl text-sm font-bold border cursor-pointer"
                style={{
                  borderColor: rootMidi === r.midi ? 'var(--accent-rh)' : 'var(--border-subtle)',
                  backgroundColor: rootMidi === r.midi ? 'var(--accent-rh-soft)' : 'var(--bg-surface-soft)',
                  color: rootMidi === r.midi ? 'var(--accent-rh)' : 'var(--text-primary)',
                }}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CHORD_TYPES.map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => {
                  stop()
                  setActiveProgStep(null)
                  setChordId(ct.id)
                  const midis = ct.intervals.map((iv) => rootMidi + iv)
                  pianoAudio.playChord([rootMidi - 12, ...midis], 25, 1.1, 0.72)
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor: chordId === ct.id ? 'var(--accent-lh)' : 'var(--border-subtle)',
                  backgroundColor: chordId === ct.id ? 'var(--accent-lh-soft)' : 'transparent',
                  color: chordId === ct.id ? 'var(--accent-lh)' : 'var(--text-secondary)',
                }}
              >
                {ct.name} ({rootObj.label}
                {ct.suffix})
              </button>
            ))}
          </div>
        </div>

        {/* Chord Summary + Staff + Keyboard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div
            className="lg:col-span-5 rounded-xl p-4 border space-y-2"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold" style={{ color: 'var(--accent-rh)' }}>
                {rootObj.label}
                {chordDef.suffix}
              </span>
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {chordDef.name}
              </span>
            </div>
            <div className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <div>
                <strong>组成音：</strong>
                {staffNotes
                  .slice(1)
                  .map((n) => getPitchInfo(n.midi, n.accidentalPref).displayName)
                  .join(' · ')}
              </div>
              <div>
                <strong>情感色彩：</strong>
                {chordDef.mood}
              </div>
              <div>
                <strong>流行用法：</strong>
                {chordDef.popUsage}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <GrandStaff notes={staffNotes} totalMeasures={1} guideLevel="full" compact />
          </div>
        </div>

        <PianoKeyboard
          startMidi={48}
          endMidi={83}
          highlightMidis={[rootMidi - 12, ...chordMidis]}
          showNoteNames="all"
          showLaptopKeys={false}
          compact
          onKeyDown={(m) => pianoAudio.noteOn(m, 0.78, 0.9)}
        />
      </div>

      {/* Pop Progressions + Ear Training Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-surface rounded-2xl p-5 space-y-3.5">
          <h3 className="text-base font-bold">四种常见的和弦进行</h3>
          <div className="space-y-3">
            {POP_PROGRESSIONS.map((prog) => {
              const isActive = activeProgId === prog.id
              return (
                <div
                  key={prog.id}
                  className="p-3.5 rounded-xl border space-y-2.5"
                  style={{
                    borderColor: isActive ? 'var(--accent-rh)' : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface-soft)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold">{prog.name}</span>
                      <span
                        className="ml-2 text-xs font-mono font-semibold px-2 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--accent-lh-soft)', color: 'var(--accent-lh)' }}
                      >
                        {prog.numbers}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => playProgression(prog.id)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--accent-rh)' }}
                    >
                      <Play className="w-3 h-3" /> 连播试听
                    </button>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {prog.mood} · {prog.examples}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {prog.chords.map((c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          stop()
                          setActiveProgId(prog.id)
                          setActiveProgStep(idx)
                          pianoAudio.playChord([c.leftMidi, ...c.rightMidis], 35, 1.2, 0.72)
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer"
                        style={{
                          borderColor:
                            isActive && activeProgStep === idx ? 'var(--accent-lh)' : 'var(--border-subtle)',
                          backgroundColor:
                            isActive && activeProgStep === idx
                              ? 'var(--accent-lh-soft)'
                              : 'var(--bg-surface)',
                        }}
                      >
                        {c.symbol}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Ear Quiz */}
        <div className="lg:col-span-5 card-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">听音辨色小测</h3>
              <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                已答对 {quizStats.correct} / {quizStats.total}
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              听一遍，选出和弦类型。拿不准时可以重听，只有第一次选择计分。
            </p>
          </div>

          <div
            className="rounded-xl p-4 border text-center space-y-3"
            style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={startEarQuiz}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent-rh)' }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {quizTarget ? '下一题' : '播放和弦'}
              </button>
              {quizTarget && (
                <button
                  type="button"
                  onClick={() => {
                    const def = CHORD_TYPES.find((c) => c.id === quizTarget.typeId)!
                    pianoAudio.playChord(
                      [quizTarget.root - 12, ...def.intervals.map((i) => quizTarget.root + i)],
                      50,
                      1.4,
                      0.75
                    )
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
                >
                  <Volume2 className="w-3.5 h-3.5" /> 再听一遍
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'maj', label: '大三和弦', hint: '明亮阳光' },
                  { id: 'min', label: '小三和弦', hint: '温柔忧郁' },
                  { id: 'maj7', label: '大七和弦', hint: '梦幻日系' },
                  { id: 'dom7', label: '属七和弦', hint: '张力推力' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!quizTarget || Boolean(quizMsg)}
                  onClick={() => answerEarQuiz(opt.id)}
                  className="p-2.5 rounded-xl border text-left transition-all disabled:opacity-45 cursor-pointer"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {opt.hint}
                  </div>
                </button>
              ))}
            </div>

            {quizMsg && (
              <div className="text-xs font-semibold pt-1" style={{ color: 'var(--accent-rh)' }}>
                {quizMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ==================== WRAPPER ==================== */

export const DrillsView: React.FC<DrillsViewProps> = ({
  initialTab = 'sight',
  progress,
  onRecordSightResult,
  onRecordRhythmScore,
  onRecordChordQuiz,
  onRecordTransfer,
}) => {
  const [tab, setTab] = useState<DrillTab>(initialTab)

  const tabs: { id: DrillTab; label: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'sight',
      label: '单音识谱',
      desc: '辨认位置和音高',
      icon: <Award className="w-4 h-4" />,
    },
    {
      id: 'transfer',
      label: '新谱小测',
      desc: '独立读八个音',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'rhythm',
      label: '节奏拍打',
      desc: '听清每一拍',
      icon: <Activity className="w-4 h-4" />,
    },
    {
      id: 'chord',
      label: '和弦工坊',
      desc: '听辨和弦色彩',
      icon: <Music2 className="w-4 h-4" />,
    },
  ]

  return (
    <div className="learning-drills space-y-5">
      <h2 className="text-3xl font-serif-editorial font-bold">专项训练</h2>
      <div className="learning-tabs grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
        {tabs.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={active}
              className="rounded-2xl p-2.5 sm:p-4 flex items-center gap-2 sm:gap-3 text-left border transition-all cursor-pointer"
              style={{
                borderColor: active ? 'var(--accent-rh)' : 'var(--border-subtle)',
                backgroundColor: active ? 'var(--accent-rh-soft)' : 'var(--bg-surface)',
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: active ? 'var(--accent-rh)' : 'var(--bg-surface-soft)',
                  color: active ? '#fff' : 'var(--text-secondary)',
                }}
              >
                {t.icon}
              </div>
              <div>
                <div className="text-sm font-bold">{t.label}</div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t.desc}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {tab === 'sight' && <SightReadingTrainer progress={progress} onRecord={onRecordSightResult} />}
      {tab === 'transfer' && <TransferTrainer onRecord={onRecordTransfer} onReview={() => setTab('sight')} />}
      {tab === 'rhythm' && (
        <RhythmTrainer bestScores={progress.rhythmBestScores} onRecordScore={onRecordRhythmScore} />
      )}
      {tab === 'chord' && <ChordLab quizStats={progress.chordQuizStats} onRecordQuiz={onRecordChordQuiz} />}
    </div>
  )
}
