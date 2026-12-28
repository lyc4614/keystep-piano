import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type {
  GuideLevel,
  HandFilter,
  NoteEvent,
  PracticeMode,
  Song,
} from '../types/music'
import { REPERTOIRE } from '../data/repertoire'
import { LAPTOP_KEY_OFFSETS, getPitchInfo } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'
import { midiManager } from '../lib/midiManager'
import { GrandStaff } from './GrandStaff'
import { PianoKeyboard, type TargetKeyHint } from './PianoKeyboard'

interface PracticeStudioProps {
  song: Song
  onSelectSong: (songId: string) => void
  guideLevel: GuideLevel
  onGuideLevelChange: (level: GuideLevel) => void
  standMode: boolean
  onToggleStandMode: () => void
  onRecordSongSession: (songId: string, accuracy: number) => void
  midiConnectedCount: number
}

const GUIDE_OPTIONS: { id: GuideLevel; label: string; desc: string }[] = [
  { id: 'full', label: 'Lv.1 全提示', desc: '唱名 + 指法 + 琴键高亮' },
  { id: 'landmark', label: 'Lv.2 地标锚点', desc: '只留中央C/G/F锚点脱拐' },
  { id: 'pure', label: 'Lv.3 纯五线谱', desc: '纯净标准五线谱实战' },
]

export const PracticeStudio: React.FC<PracticeStudioProps> = ({
  song,
  onSelectSong,
  guideLevel,
  onGuideLevelChange,
  standMode,
  onToggleStandMode,
  onRecordSongSession,
  midiConnectedCount,
}) => {
  const [mode, setMode] = useState<PracticeMode>('wait')
  const [handFilter, setHandFilter] = useState<HandFilter>('both')
  const [speedRatio, setSpeedRatio] = useState(0.85)
  const [metronomeOn, setMetronomeOn] = useState(true)
  const [showTips, setShowTips] = useState(false)
  const [showLaptopLabels, setShowLaptopLabels] = useState(true)
  const [showSolfege, setShowSolfege] = useState(true)

  // A-B Measure Loop (1-indexed inclusive)
  const [loopEnabled, setLoopEnabled] = useState(false)
  const [loopStart, setLoopStart] = useState(1)
  const [loopEnd, setLoopEnd] = useState(song.totalMeasures)

  // Playback / Wait State
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(new Set())
  const [wrongMidis, setWrongMidis] = useState<Set<number>>(new Set())
  const [matchedNoteIds, setMatchedNoteIds] = useState<Set<string>>(new Set())
  const [completionBanner, setCompletionBanner] = useState<{
    accuracy: number
    correct: number
    wrong: number
  } | null>(null)

  const statsRef = useRef({ correct: 0, wrong: 0 })
  const beatRef = useRef(0)
  const firedNotesRef = useRef<Set<string>>(new Set())
  const lastMetronomeBeatRef = useRef(-1)
  const rafRef = useRef<number | null>(null)
  const lastFrameTimeRef = useRef<number>(0)

  const beatsPerMeasure = song.timeSignature[0]
  const totalBeats = song.totalMeasures * beatsPerMeasure
  const activeStartBeat = loopEnabled ? (loopStart - 1) * beatsPerMeasure : 0
  const activeEndBeat = loopEnabled ? loopEnd * beatsPerMeasure : totalBeats

  // Keyboard range tuned to song (at least C3..C5 so laptop keyboard maps cleanly)
  const kbStart = Math.min(48, song.keyboardRange[0])
  const kbEnd = Math.max(76, song.keyboardRange[1])
  const laptopBaseMidi = kbStart <= 45 ? 48 : 48 // Z=C3(48), Q=C4(60)

  // Reset state whenever song changes
  useEffect(() => {
    setIsPlaying(false)
    pianoAudio.stopAll()
    setLoopEnabled(false)
    setLoopStart(1)
    setLoopEnd(song.totalMeasures)
    setCurrentBeat(0)
    beatRef.current = 0
    firedNotesRef.current.clear()
    setMatchedNoteIds(new Set())
    setCompletionBanner(null)
    statsRef.current = { correct: 0, wrong: 0 }
    // Default single-hand songs to 'both' (since Ode only has RH anyway)
    setHandFilter('both')
  }, [song.id, song.totalMeasures])

  // Clamp loop bounds if user changes them
  useEffect(() => {
    if (loopStart > loopEnd) setLoopEnd(loopStart)
  }, [loopStart, loopEnd])

  // Ordered steps for Wait Mode (beats within active range containing practiced hand notes)
  const waitSteps = useMemo(() => {
    const map = new Map<number, NoteEvent[]>()
    for (const n of song.notes) {
      if (n.startBeat < activeStartBeat || n.startBeat >= activeEndBeat) continue
      const list = map.get(n.startBeat) || []
      list.push(n)
      map.set(n.startBeat, list)
    }
    const beats = Array.from(map.keys()).sort((a, b) => a - b)
    return beats
      .map((beat) => {
        const allAtBeat = map.get(beat) || []
        const userNotes = allAtBeat.filter((n) =>
          handFilter === 'both' ? true : n.hand === handFilter
        )
        const backingNotes = allAtBeat.filter((n) =>
          handFilter === 'both' ? false : n.hand !== handFilter
        )
        return { beat, allAtBeat, userNotes, backingNotes }
      })
      .filter((s) => s.userNotes.length > 0)
  }, [song.notes, activeStartBeat, activeEndBeat, handFilter])

  // Current Wait Mode step index derived from currentBeat
  const currentWaitStepIdx = useMemo(() => {
    if (waitSteps.length === 0) return 0
    const idx = waitSteps.findIndex((s) => s.beat >= currentBeat - 0.001)
    return idx === -1 ? waitSteps.length - 1 : idx
  }, [waitSteps, currentBeat])

  const currentWaitStep = waitSteps[currentWaitStepIdx] || null

  // Snap currentBeat to first wait step when entering wait mode or starting
  const snapToFirstWaitStep = useCallback(() => {
    if (waitSteps.length > 0) {
      const firstBeat = waitSteps[0].beat
      beatRef.current = firstBeat
      setCurrentBeat(firstBeat)
    } else {
      beatRef.current = activeStartBeat
      setCurrentBeat(activeStartBeat)
    }
  }, [waitSteps, activeStartBeat])

  const handleRestart = useCallback(() => {
    pianoAudio.stopAll()
    firedNotesRef.current.clear()
    lastMetronomeBeatRef.current = -1
    setMatchedNoteIds(new Set())
    setCompletionBanner(null)
    statsRef.current = { correct: 0, wrong: 0 }
    if (mode === 'wait') {
      snapToFirstWaitStep()
    } else {
      beatRef.current = activeStartBeat
      setCurrentBeat(activeStartBeat)
    }
  }, [mode, activeStartBeat, snapToFirstWaitStep])

  // Play/Pause toggle
  const togglePlay = useCallback(() => {
    pianoAudio.ensureContext()
    setCompletionBanner(null)
    if (mode === 'wait') {
      if (!isPlaying) {
        if (currentBeat < activeStartBeat || currentBeat >= activeEndBeat) {
          snapToFirstWaitStep()
        }
        setIsPlaying(true)
      } else {
        setIsPlaying(false)
      }
      return
    }

    if (isPlaying) {
      setIsPlaying(false)
      pianoAudio.stopAll()
    } else {
      if (beatRef.current >= activeEndBeat - 0.1 || beatRef.current < activeStartBeat) {
        beatRef.current = activeStartBeat
        setCurrentBeat(activeStartBeat)
        firedNotesRef.current.clear()
        setMatchedNoteIds(new Set())
        statsRef.current = { correct: 0, wrong: 0 }
      }
      lastMetronomeBeatRef.current = Math.floor(beatRef.current) - 1
      lastFrameTimeRef.current = performance.now()
      setIsPlaying(true)
    }
  }, [mode, isPlaying, currentBeat, activeStartBeat, activeEndBeat, snapToFirstWaitStep])

  // Continuous playback loop for Listen & Play-Along modes
  useEffect(() => {
    if (!isPlaying || mode === 'wait') {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      return
    }

    lastFrameTimeRef.current = performance.now()
    const beatsPerSec = (song.bpm * speedRatio) / 60

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000)
      lastFrameTimeRef.current = now
      const prevBeat = beatRef.current
      const nextBeat = prevBeat + dt * beatsPerSec

      // Metronome click on each integer beat
      if (metronomeOn) {
        const beatInt = Math.floor(nextBeat)
        if (beatInt > lastMetronomeBeatRef.current && beatInt >= activeStartBeat && beatInt < activeEndBeat) {
          lastMetronomeBeatRef.current = beatInt
          pianoAudio.playMetronomeClick(beatInt % beatsPerMeasure === 0)
        }
      }

      // Trigger notes crossing the playhead
      for (const n of song.notes) {
        if (n.startBeat < activeStartBeat || n.startBeat >= activeEndBeat) continue
        if (
          n.startBeat >= prevBeat - 0.001 &&
          n.startBeat <= nextBeat &&
          !firedNotesRef.current.has(n.id)
        ) {
          firedNotesRef.current.add(n.id)
          const shouldAutoPlay =
            mode === 'listen' ||
            (mode === 'playalong' && handFilter !== 'both' && n.hand !== handFilter)
          if (shouldAutoPlay) {
            const durSec = Math.max(0.25, (n.duration / beatsPerSec) * 0.94)
            const vel = n.hand === 'right' ? 0.78 : 0.56
            pianoAudio.noteOn(n.midi, vel, durSec)
          }
        }
      }

      if (nextBeat >= activeEndBeat) {
        if (loopEnabled) {
          beatRef.current = activeStartBeat
          setCurrentBeat(activeStartBeat)
          firedNotesRef.current.clear()
          lastMetronomeBeatRef.current = Math.floor(activeStartBeat) - 1
          if (mode === 'playalong') setMatchedNoteIds(new Set())
        } else {
          beatRef.current = activeEndBeat
          setCurrentBeat(activeEndBeat)
          setIsPlaying(false)
          if (mode === 'playalong') {
            const targetCount = song.notes.filter(
              (n) =>
                n.startBeat >= activeStartBeat &&
                n.startBeat < activeEndBeat &&
                (handFilter === 'both' || n.hand === handFilter)
            ).length
            const correct = statsRef.current.correct
            const wrong = statsRef.current.wrong
            const acc =
              targetCount > 0
                ? Math.min(100, Math.round((correct / Math.max(targetCount, correct + wrong)) * 100))
                : 100
            setCompletionBanner({ accuracy: acc, correct, wrong })
            onRecordSongSession(song.id, acc)
          }
          return
        }
      } else {
        beatRef.current = nextBeat
        setCurrentBeat(nextBeat)
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [
    isPlaying,
    mode,
    song,
    speedRatio,
    metronomeOn,
    handFilter,
    activeStartBeat,
    activeEndBeat,
    beatsPerMeasure,
    loopEnabled,
    onRecordSongSession,
  ])

  // Flash wrong key softly
  const flashWrongKey = useCallback((midi: number) => {
    setWrongMidis((prev) => new Set(prev).add(midi))
    window.setTimeout(() => {
      setWrongMidis((prev) => {
        const next = new Set(prev)
        next.delete(midi)
        return next
      })
    }, 320)
  }, [])

  // Evaluate incoming note hit (from mouse, laptop keyboard, or USB-MIDI)
  const evaluateUserHit = useCallback(
    (midi: number) => {
      if (mode === 'wait') {
        if (!currentWaitStep) return
        // Auto-activate wait mode on first correct/attempted press!
        if (!isPlaying) setIsPlaying(true)

        const unmatchedTargets = currentWaitStep.userNotes.filter(
          (n) => !matchedNoteIds.has(n.id)
        )
        const hitNote = unmatchedTargets.find((n) => n.midi === midi)

        if (hitNote) {
          statsRef.current.correct += 1
          const nextMatched = new Set(matchedNoteIds)
          nextMatched.add(hitNote.id)

          // If single-hand mode, gently trigger backing notes on first hit of this beat
          if (
            handFilter !== 'both' &&
            currentWaitStep.backingNotes.length > 0 &&
            unmatchedTargets.length === currentWaitStep.userNotes.length
          ) {
            currentWaitStep.backingNotes.forEach((bn) => {
              pianoAudio.noteOn(bn.midi, 0.54, 0.9)
            })
          }

          const allHitForStep = currentWaitStep.userNotes.every((n) =>
            nextMatched.has(n.id)
          )

          if (allHitForStep) {
            // Advance to next wait step
            const nextIdx = currentWaitStepIdx + 1
            if (nextIdx >= waitSteps.length) {
              if (loopEnabled) {
                setMatchedNoteIds(new Set())
                const firstBeat = waitSteps[0].beat
                beatRef.current = firstBeat
                setCurrentBeat(firstBeat)
              } else {
                setMatchedNoteIds(nextMatched)
                setIsPlaying(false)
                const totalAttempts =
                  statsRef.current.correct + statsRef.current.wrong
                const acc =
                  totalAttempts > 0
                    ? Math.round((statsRef.current.correct / totalAttempts) * 100)
                    : 100
                setCompletionBanner({
                  accuracy: acc,
                  correct: statsRef.current.correct,
                  wrong: statsRef.current.wrong,
                })
                onRecordSongSession(song.id, acc)
              }
            } else {
              setMatchedNoteIds(nextMatched)
              const nextBeat = waitSteps[nextIdx].beat
              beatRef.current = nextBeat
              setCurrentBeat(nextBeat)
            }
          } else {
            setMatchedNoteIds(nextMatched)
          }
        } else {
          // Ignore repeat presses of notes already matched at this beat
          const alreadyHitThisBeat = currentWaitStep.userNotes.some(
            (n) => n.midi === midi && matchedNoteIds.has(n.id)
          )
          if (!alreadyHitThisBeat) {
            statsRef.current.wrong += 1
            flashWrongKey(midi)
          }
        }
      } else if (mode === 'playalong' && isPlaying) {
        const beat = beatRef.current
        const candidate = song.notes.find(
          (n) =>
            n.midi === midi &&
            (handFilter === 'both' || n.hand === handFilter) &&
            !matchedNoteIds.has(n.id) &&
            Math.abs(n.startBeat - beat) <= 0.5
        )
        if (candidate) {
          statsRef.current.correct += 1
          setMatchedNoteIds((prev) => new Set(prev).add(candidate.id))
        } else {
          statsRef.current.wrong += 1
          flashWrongKey(midi)
        }
      }
    },
    [
      mode,
      currentWaitStep,
      currentWaitStepIdx,
      waitSteps,
      isPlaying,
      matchedNoteIds,
      handFilter,
      loopEnabled,
      song.id,
      song.notes,
      onRecordSongSession,
      flashWrongKey,
    ]
  )

  const evaluateRef = useRef(evaluateUserHit)
  evaluateRef.current = evaluateUserHit

  // Subscribe to USB-MIDI note events (Audio is already played globally in App.tsx)
  useEffect(() => {
    return midiManager.subscribe({
      onNoteOn: (midi) => {
        setPressedMidis((prev) => new Set(prev).add(midi))
        evaluateRef.current(midi)
      },
      onNoteOff: (midi) => {
        setPressedMidis((prev) => {
          const next = new Set(prev)
          next.delete(midi)
          return next
        })
      },
    })
  }, [])

  // Laptop QWERTY keyboard playing + transport shortcuts
  useEffect(() => {
    const downKeys = new Set<string>()
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (e.code === 'Space') {
        e.preventDefault()
        togglePlay()
        return
      }
      if (e.key === 'Shift') {
        pianoAudio.setSustain(true)
        return
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        const target = Math.max(activeStartBeat, Math.floor(beatRef.current / beatsPerMeasure - 1) * beatsPerMeasure)
        beatRef.current = target
        setCurrentBeat(target)
        firedNotesRef.current.clear()
        return
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        const target = Math.min(activeEndBeat - 1, (Math.floor(beatRef.current / beatsPerMeasure) + 1) * beatsPerMeasure)
        beatRef.current = target
        setCurrentBeat(target)
        firedNotesRef.current.clear()
        return
      }

      const lower = e.key.toLowerCase()
      if (lower in LAPTOP_KEY_OFFSETS && !downKeys.has(lower)) {
        e.preventDefault()
        downKeys.add(lower)
        const midi = laptopBaseMidi + LAPTOP_KEY_OFFSETS[lower]
        pianoAudio.noteOn(midi, 0.78)
        setPressedMidis((prev) => new Set(prev).add(midi))
        evaluateRef.current(midi)
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        pianoAudio.setSustain(false)
        return
      }
      const lower = e.key.toLowerCase()
      if (lower in LAPTOP_KEY_OFFSETS) {
        downKeys.delete(lower)
        const midi = laptopBaseMidi + LAPTOP_KEY_OFFSETS[lower]
        pianoAudio.noteOff(midi)
        setPressedMidis((prev) => {
          const next = new Set(prev)
          next.delete(midi)
          return next
        })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [togglePlay, activeStartBeat, activeEndBeat, beatsPerMeasure, laptopBaseMidi])

  // Compute currently active notes on staff & keyboard target hints
  const { activeNoteIds, targetHints } = useMemo(() => {
    const activeIds = new Set<string>()
    const hints: TargetKeyHint[] = []

    if (mode === 'wait' && currentWaitStep) {
      for (const n of currentWaitStep.allAtBeat) {
        activeIds.add(n.id)
      }
      // Show keyboard hints unless in pure mode (in pure mode, keep keyboard clean!)
      if (guideLevel !== 'pure') {
        for (const n of currentWaitStep.userNotes) {
          hints.push({
            midi: n.midi,
            hand: n.hand,
            finger: n.finger,
            matched: matchedNoteIds.has(n.id),
          })
        }
      }
    } else {
      for (const n of song.notes) {
        if (currentBeat >= n.startBeat - 0.05 && currentBeat < n.startBeat + Math.min(n.duration, 0.85)) {
          activeIds.add(n.id)
          if (guideLevel !== 'pure' && (handFilter === 'both' || n.hand === handFilter)) {
            hints.push({
              midi: n.midi,
              hand: n.hand,
              finger: n.finger,
              matched: matchedNoteIds.has(n.id),
            })
          }
        }
      }
    }
    return { activeNoteIds: activeIds, targetHints: hints }
  }, [mode, currentWaitStep, song.notes, currentBeat, guideLevel, matchedNoteIds, handFilter])

  const handleVirtualKeyDown = (midi: number) => {
    pianoAudio.noteOn(midi, 0.8)
    setPressedMidis((prev) => new Set(prev).add(midi))
    evaluateUserHit(midi)
  }

  const handleVirtualKeyUp = (midi: number) => {
    pianoAudio.noteOff(midi)
    setPressedMidis((prev) => {
      const next = new Set(prev)
      next.delete(midi)
      return next
    })
  }

  const handleSeekBeat = (beat: number) => {
    pianoAudio.stopAll()
    firedNotesRef.current.clear()
    setMatchedNoteIds(new Set())
    setCompletionBanner(null)
    if (mode === 'wait' && waitSteps.length > 0) {
      const nextStep = waitSteps.find((s) => s.beat >= beat - 0.01) || waitSteps[waitSteps.length - 1]
      beatRef.current = nextStep.beat
      setCurrentBeat(nextStep.beat)
    } else {
      beatRef.current = beat
      setCurrentBeat(beat)
    }
  }

  const currentMeasureDisplay = Math.min(
    song.totalMeasures,
    Math.floor(currentBeat / beatsPerMeasure) + 1
  )

  return (
    <div className="space-y-4">
      {/* Top Song Header & Quick Switcher */}
      <div className="card-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <select
            aria-label="切换练习曲目"
            value={song.id}
            onChange={(e) => onSelectSong(e.target.value)}
            className="text-sm sm:text-base font-bold rounded-xl px-3 py-2 border cursor-pointer max-w-full"
            style={{
              backgroundColor: 'var(--bg-surface-soft)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {REPERTOIRE.map((s) => (
              <option key={s.id} value={s.id}>
                Lv.{s.level} · {s.title}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span
              className="px-2 py-0.5 rounded-md font-semibold"
              style={{ backgroundColor: 'var(--accent-rh-soft)', color: 'var(--accent-rh)' }}
            >
              {song.keySignature}
            </span>
            <span
              className="px-2 py-0.5 rounded-md font-semibold"
              style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
            >
              {song.timeSignature[0]}/{song.timeSignature[1]} 拍 · 原速 {song.bpm} BPM
            </span>
            <span
              className="px-2 py-0.5 rounded-md font-mono font-semibold"
              style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
            >
              第 {currentMeasureDisplay} / {song.totalMeasures} 小节
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTips((t) => !t)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              borderColor: showTips ? 'var(--accent-lh)' : 'var(--border-subtle)',
              backgroundColor: showTips ? 'var(--accent-lh-soft)' : 'var(--bg-surface-soft)',
              color: showTips ? 'var(--accent-lh)' : 'var(--text-secondary)',
            }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            曲目攻略
            {showTips ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onToggleStandMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
            style={{
              borderColor: standMode ? 'var(--accent-rh)' : 'var(--border-subtle)',
              backgroundColor: standMode ? 'var(--accent-rh-soft)' : 'var(--bg-surface-soft)',
              color: standMode ? 'var(--accent-rh)' : 'var(--text-secondary)',
            }}
            title="谱架专注模式：收起导航栏，放大乐谱与琴键"
          >
            {standMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            {standMode ? '退出谱架模式' : '谱架专注模式'}
          </button>
        </div>
      </div>

      {/* Collapsible Song Practice Guide */}
      {showTips && (
        <div
          className="card-surface rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm"
          style={{ backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="space-y-1.5">
            <div className="font-bold">曲目简介</div>
            <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {song.description}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {song.skills.map((sk) => (
                <span
                  key={sk}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium"
                  style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
                >
                  #{sk}
                </span>
              ))}
            </div>
          </div>
          <div className="md:col-span-2 space-y-1.5">
            <div className="font-bold">分步练琴建议</div>
            <ul className="space-y-1.5 list-disc pl-4" style={{ color: 'var(--text-secondary)' }}>
              {song.practiceTips.map((tip, i) => (
                <li key={i} className="leading-relaxed">
                  {tip}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Scientific Practice Toolbar */}
      <div className="card-surface rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Transport + Mode */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white shadow-xs cursor-pointer"
              style={{ backgroundColor: isPlaying ? 'var(--accent-lh)' : 'var(--accent-rh)' }}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {mode === 'wait'
                ? isPlaying
                  ? '等待跟弹中'
                  : '开始等待跟弹'
                : isPlaying
                  ? '暂停'
                  : '播放'}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="p-2 rounded-xl border cursor-pointer"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface-soft)' }}
              title="回到起点重来"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <div
              className="inline-flex rounded-xl p-1 border"
              style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
            >
              {(
                [
                  { id: 'wait', label: '等待跟弹' },
                  { id: 'listen', label: '示范播放' },
                  { id: 'playalong', label: '节拍跟弹' },
                ] as { id: PracticeMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false)
                    pianoAudio.stopAll()
                    setMode(m.id)
                    setCompletionBanner(null)
                    setMatchedNoteIds(new Set())
                    if (m.id === 'wait') snapToFirstWaitStep()
                  }}
                  className="px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                  style={{
                    backgroundColor: mode === m.id ? 'var(--bg-surface)' : 'transparent',
                    color: mode === m.id ? 'var(--accent-rh)' : 'var(--text-secondary)',
                    boxShadow: mode === m.id ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Tier Staff Guide Wheels */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>
              五线谱辅助轮:
            </span>
            {GUIDE_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                title={g.desc}
                onClick={() => onGuideLevelChange(g.id)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-all"
                style={{
                  borderColor: guideLevel === g.id ? 'var(--accent-rh)' : 'var(--border-subtle)',
                  backgroundColor: guideLevel === g.id ? 'var(--accent-rh-soft)' : 'transparent',
                  color: guideLevel === g.id ? 'var(--accent-rh)' : 'var(--text-secondary)',
                }}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {/* Second Row: Hands, Speed, A-B Loop, Metronome */}
        <div
          className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {/* Hand filter */}
          <div className="flex items-center gap-1.5">
            <span style={{ color: 'var(--text-muted)' }}>分手练习:</span>
            {(
              [
                { id: 'both', label: '双手' },
                { id: 'right', label: '仅右手' },
                { id: 'left', label: '仅左手' },
              ] as { id: HandFilter; label: string }[]
            ).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => {
                  setHandFilter(h.id)
                  setMatchedNoteIds(new Set())
                }}
                className="px-2.5 py-1 rounded-lg font-semibold border cursor-pointer"
                style={{
                  borderColor:
                    handFilter === h.id
                      ? h.id === 'left'
                        ? 'var(--accent-lh)'
                        : 'var(--accent-rh)'
                      : 'var(--border-subtle)',
                  backgroundColor:
                    handFilter === h.id
                      ? h.id === 'left'
                        ? 'var(--accent-lh-soft)'
                        : 'var(--accent-rh-soft)'
                      : 'transparent',
                  color:
                    handFilter === h.id
                      ? h.id === 'left'
                        ? 'var(--accent-lh)'
                        : 'var(--accent-rh)'
                      : 'var(--text-secondary)',
                }}
              >
                {h.label}
              </button>
            ))}
          </div>

          {/* Speed Slider */}
          <div className="flex items-center gap-2">
            <span style={{ color: 'var(--text-muted)' }}>速度:</span>
            {[0.5, 0.75, 1.0].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSpeedRatio(r)}
                className="px-2 py-0.5 rounded-md font-mono font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    Math.abs(speedRatio - r) < 0.02
                      ? 'var(--accent-rh-soft)'
                      : 'var(--bg-surface-soft)',
                  color:
                    Math.abs(speedRatio - r) < 0.02
                      ? 'var(--accent-rh)'
                      : 'var(--text-secondary)',
                }}
              >
                {Math.round(r * 100)}%
              </button>
            ))}
            <input
              type="range"
              min={0.4}
              max={1.2}
              step={0.05}
              value={speedRatio}
              onChange={(e) => setSpeedRatio(Number(e.target.value))}
              className="w-20 accent-indigo-600 cursor-pointer"
            />
            <span className="font-mono font-bold w-14">
              {Math.round(song.bpm * speedRatio)} BPM
            </span>
          </div>

          {/* A-B Loop & Metronome */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLoopEnabled((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border cursor-pointer"
              style={{
                borderColor: loopEnabled ? 'var(--accent-rh)' : 'var(--border-subtle)',
                backgroundColor: loopEnabled ? 'var(--accent-rh-soft)' : 'transparent',
                color: loopEnabled ? 'var(--accent-rh)' : 'var(--text-secondary)',
              }}
            >
              <Repeat className="w-3.5 h-3.5" />
              A-B 循环
            </button>

            {loopEnabled && (
              <div className="inline-flex items-center gap-1 font-mono">
                <select
                  aria-label="循环起始小节"
                  value={loopStart}
                  onChange={(e) => setLoopStart(Number(e.target.value))}
                  className="px-1.5 py-0.5 rounded border text-xs"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
                >
                  {Array.from({ length: song.totalMeasures }).map((_, i) => (
                    <option key={i} value={i + 1}>
                      第{i + 1}小节
                    </option>
                  ))}
                </select>
                <span>→</span>
                <select
                  aria-label="循环结束小节"
                  value={loopEnd}
                  onChange={(e) => setLoopEnd(Number(e.target.value))}
                  className="px-1.5 py-0.5 rounded border text-xs"
                  style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
                >
                  {Array.from({ length: song.totalMeasures }).map((_, i) => (
                    <option key={i} value={i + 1} disabled={i + 1 < loopStart}>
                      第{i + 1}小节
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMetronomeOn((m) => !m)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold border cursor-pointer"
              style={{
                borderColor: metronomeOn ? 'var(--accent-ok)' : 'var(--border-subtle)',
                backgroundColor: metronomeOn ? 'var(--accent-ok-soft)' : 'transparent',
                color: metronomeOn ? 'var(--accent-ok)' : 'var(--text-muted)',
              }}
            >
              {metronomeOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              节拍器
            </button>
          </div>
        </div>
      </div>

      {/* Completion Banner */}
      {completionBanner && (
        <div
          className="rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--accent-ok-soft)',
            borderColor: 'var(--accent-ok)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5" style={{ color: 'var(--accent-ok)' }} />
            <div>
              <div className="text-sm font-bold" style={{ color: 'var(--accent-ok)' }}>
                本遍练习完成！准确率 {completionBanner.accuracy}%
              </div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                命中 {completionBanner.correct} 音 · 误触 {completionBanner.wrong} 次
                {completionBanner.accuracy >= 90 && guideLevel !== 'pure'
                  ? ' —— 已经很顺了，试试把五线谱辅助轮往下一档脱拐吧！'
                  : ' —— 试试对卡壳段落开启 A-B 循环再磨一遍。'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRestart}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-ok)' }}
          >
            再来一遍
          </button>
        </div>
      )}

      {/* Wait Mode Current Target Status Strip */}
      {mode === 'wait' && currentWaitStep && !completionBanner && (
        <div
          className="rounded-xl px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold" style={{ color: 'var(--accent-rh)' }}>
              等待按键 ({currentWaitStepIdx + 1}/{waitSteps.length})：
            </span>
            {currentWaitStep.userNotes.map((n) => {
              const p = getPitchInfo(n.midi, n.accidentalPref)
              const hit = matchedNoteIds.has(n.id)
              return (
                <span
                  key={n.id}
                  className="px-2 py-0.5 rounded-md font-semibold"
                  style={{
                    backgroundColor: hit
                      ? 'var(--accent-ok-soft)'
                      : n.hand === 'right'
                        ? 'var(--accent-rh-soft)'
                        : 'var(--accent-lh-soft)',
                    color: hit
                      ? 'var(--accent-ok)'
                      : n.hand === 'right'
                        ? 'var(--accent-rh)'
                        : 'var(--accent-lh)',
                  }}
                >
                  {n.hand === 'right' ? '右手' : '左手'}{' '}
                  {guideLevel === 'pure' ? '看五线谱' : `${p.displayName} (${p.solfege})`}
                  {n.finger && guideLevel !== 'pure' ? ` · ${n.finger}指` : ''}
                  {hit ? ' ✓' : ''}
                </span>
              )
            })}
          </div>
          <span style={{ color: 'var(--text-muted)' }}>
            {midiConnectedCount > 0
              ? '已直连电钢：请直接弹琴'
              : '支持点按下方琴键，或用电脑键盘（Z-M 左手 / Q-P 右手）'}
          </span>
        </div>
      )}

      {/* Grand Staff Interactive Score */}
      <GrandStaff
        notes={song.notes}
        timeSignature={song.timeSignature}
        keySigSharps={song.keySigSharps}
        totalMeasures={song.totalMeasures}
        currentBeat={currentBeat}
        activeNoteIds={activeNoteIds}
        matchedNoteIds={matchedNoteIds}
        guideLevel={guideLevel}
        handFilter={handFilter}
        loopRange={loopEnabled ? [loopStart, loopEnd] : null}
        onSeekBeat={handleSeekBeat}
        onNoteClick={(n) => {
          pianoAudio.noteOn(n.midi, 0.78, 0.9)
          handleSeekBeat(n.startBeat)
        }}
        showSolfege={showSolfege}
      />

      {/* Interactive Virtual Piano Keyboard */}
      <div className="card-surface rounded-2xl p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--accent-rh)' }}>
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-rh)' }} />
              右手高音谱
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: 'var(--accent-lh)' }}>
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--accent-lh)' }} />
              左手低音谱
            </span>
            <span className="hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
              点击乐谱任意位置可跳转进度
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSolfege((v) => !v)}
              className="px-2 py-1 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {showSolfege ? '唱名 Do/Re' : '音名 C/D'}
            </button>
            <button
              type="button"
              onClick={() => setShowLaptopLabels((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              {showLaptopLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              电脑键位
            </button>
          </div>
        </div>

        <PianoKeyboard
          startMidi={kbStart}
          endMidi={kbEnd}
          pressedMidis={pressedMidis}
          targetHints={targetHints}
          wrongMidis={wrongMidis}
          showNoteNames={guideLevel === 'full' ? 'all' : 'c-only'}
          showSolfege={showSolfege}
          showLaptopKeys={showLaptopLabels}
          laptopBaseMidi={laptopBaseMidi}
          onKeyDown={handleVirtualKeyDown}
          onKeyUp={handleVirtualKeyUp}
        />
      </div>
    </div>
  )
}
