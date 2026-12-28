import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { ALL_LESSONS, CURRICULUM } from '../data/curriculum'
import type { DrillTab, LessonBlock } from '../types/music'
import { pianoAudio } from '../lib/pianoAudio'
import { GrandStaff } from './GrandStaff'
import { PianoKeyboard } from './PianoKeyboard'

interface RoadmapViewProps {
  completedLessonIds: string[]
  selectedLessonId: string | null
  onSelectLesson: (lessonId: string | null) => void
  onToggleLessonComplete: (lessonId: string) => void
  onOpenSong: (songId: string) => void
  onOpenDrill: (drill: DrillTab) => void
}

const HandFingerDiagram: React.FC<{ caption: string }> = ({ caption }) => {
  const fingerLabels = [
    { x: 35, y: 84, n: 5, name: '小指' },
    { x: 64, y: 44, n: 4, name: '无名' },
    { x: 96, y: 30, n: 3, name: '中指' },
    { x: 128, y: 42, n: 2, name: '食指' },
    { x: 162, y: 92, n: 1, name: '拇指' },
  ]
  const rightFingers = [
    { x: 248, y: 92, n: 1, name: '拇指' },
    { x: 282, y: 42, n: 2, name: '食指' },
    { x: 314, y: 30, n: 3, name: '中指' },
    { x: 346, y: 44, n: 4, name: '无名' },
    { x: 375, y: 84, n: 5, name: '小指' },
  ]
  return (
    <div
      className="rounded-2xl p-5 border flex flex-col items-center gap-3"
      style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
    >
      <svg viewBox="0 0 410 156" className="w-full max-w-md h-auto">
        <path
          d="M 48 142 C 42 108, 45 86, 62 76 L 136 76 C 154 84, 152 118, 144 142 Z"
          fill="var(--accent-lh-soft)"
          stroke="var(--accent-lh)"
          strokeWidth={2}
        />
        <text x={96} y={122} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--accent-lh)">
          左手 (LH)
        </text>
        {fingerLabels.map((f) => (
          <g key={`lh-${f.n}`}>
            <line x1={f.x} y1={f.y + 14} x2={96 + (f.x - 96) * 0.5} y2={88} stroke="var(--accent-lh)" strokeWidth={8} strokeLinecap="round" opacity={0.28} />
            <circle cx={f.x} cy={f.y} r={14} fill="var(--accent-lh)" />
            <text x={f.x} y={f.y + 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff">
              {f.n}
            </text>
            <text x={f.x} y={f.y - 18} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">
              {f.name}
            </text>
          </g>
        ))}

        <line x1={205} y1={24} x2={205} y2={140} stroke="var(--border-strong)" strokeDasharray="4 4" />

        <path
          d="M 266 142 C 258 118, 256 84, 274 76 L 348 76 C 365 86, 368 108, 362 142 Z"
          fill="var(--accent-rh-soft)"
          stroke="var(--accent-rh)"
          strokeWidth={2}
        />
        <text x={314} y={122} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--accent-rh)">
          右手 (RH)
        </text>
        {rightFingers.map((f) => (
          <g key={`rh-${f.n}`}>
            <line x1={f.x} y1={f.y + 14} x2={314 + (f.x - 314) * 0.5} y2={88} stroke="var(--accent-rh)" strokeWidth={8} strokeLinecap="round" opacity={0.28} />
            <circle cx={f.x} cy={f.y} r={14} fill="var(--accent-rh)" />
            <text x={f.x} y={f.y + 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill="#fff">
              {f.n}
            </text>
            <text x={f.x} y={f.y - 18} textAnchor="middle" fontSize={10} fill="var(--text-secondary)">
              {f.name}
            </text>
          </g>
        ))}
      </svg>
      <p className="text-xs text-center" style={{ color: 'var(--text-secondary)' }}>
        {caption}
      </p>
    </div>
  )
}

const LessonBlockRenderer: React.FC<{ block: LessonBlock }> = ({ block }) => {
  const [pressedMidis, setPressedMidis] = useState<Set<number>>(new Set())
  const [foundMidis, setFoundMidis] = useState<Set<number>>(new Set())
  const [playingProgIdx, setPlayingProgIdx] = useState<number | null>(null)
  const [activeChordHighlight, setActiveChordHighlight] = useState<number[]>([])

  if (block.type === 'text') {
    return (
      <div className="space-y-2.5">
        {block.heading && <h4 className="text-base font-bold">{block.heading}</h4>}
        {block.paragraphs.map((p, i) => (
          <p
            key={i}
            className="text-sm leading-relaxed whitespace-pre-line"
            style={{ color: 'var(--text-secondary)' }}
          >
            {p}
          </p>
        ))}
      </div>
    )
  }

  if (block.type === 'checklist') {
    return (
      <div
        className="rounded-2xl p-4 sm:p-5 border space-y-3"
        style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <h4 className="text-sm font-bold">{block.title}</h4>
        <div className="space-y-2.5">
          {block.items.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3 p-3 rounded-xl border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <span
                className="mt-0.5 w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 text-white"
                style={{ backgroundColor: 'var(--accent-rh)' }}
              >
                {idx + 1}
              </span>
              <div className="space-y-0.5">
                <div className="text-sm font-semibold">{item.title}</div>
                <div className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (block.type === 'hand-diagram') {
    return <HandFingerDiagram caption={block.caption} />
  }

  if (block.type === 'keyboard-demo') {
    const isQuiz = Boolean(block.targetMidis && block.targetMidis.length > 0)
    const allFound = isQuiz && block.targetMidis!.every((m) => foundMidis.has(m))

    const handleDown = (midi: number) => {
      pianoAudio.noteOn(midi, 0.78)
      setPressedMidis((prev) => new Set(prev).add(midi))
      if (isQuiz && block.targetMidis!.includes(midi)) {
        setFoundMidis((prev) => new Set(prev).add(midi))
      }
    }
    const handleUp = (midi: number) => {
      pianoAudio.noteOff(midi)
      setPressedMidis((prev) => {
        const next = new Set(prev)
        next.delete(midi)
        return next
      })
    }

    return (
      <div
        className="rounded-2xl p-4 sm:p-5 border space-y-3"
        style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold">{block.title}</h4>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {block.description}
            </p>
          </div>
          {isQuiz && (
            <div
              className="px-3 py-1 rounded-full text-xs font-semibold"
              style={{
                backgroundColor: allFound ? 'var(--accent-ok-soft)' : 'var(--accent-rh-soft)',
                color: allFound ? 'var(--accent-ok)' : 'var(--accent-rh)',
              }}
            >
              {allFound
                ? '全部找齐了！太棒了'
                : `已找到 ${foundMidis.size} / ${block.targetMidis!.length}`}
            </div>
          )}
        </div>

        <PianoKeyboard
          startMidi={block.range[0]}
          endMidi={block.range[1]}
          pressedMidis={pressedMidis}
          highlightMidis={isQuiz ? Array.from(foundMidis) : block.highlightMidis}
          targetHints={
            isQuiz
              ? Array.from(foundMidis).map((m) => ({
                  midi: m,
                  hand: 'right',
                  matched: true,
                }))
              : []
          }
          showNoteNames={isQuiz ? 'none' : 'all'}
          showSolfege={!isQuiz}
          showLaptopKeys={false}
          compact
          onKeyDown={handleDown}
          onKeyUp={handleUp}
        />
      </div>
    )
  }

  if (block.type === 'staff-demo') {
    const staffNotes = block.notes.map((n, i) => ({
      id: `demo-${i}`,
      midi: n.midi,
      startBeat: i * 1.5,
      duration: 1,
      hand: n.clef === 'treble' ? ('right' as const) : ('left' as const),
      clef: n.clef,
    }))
    return (
      <div
        className="rounded-2xl p-4 sm:p-5 border space-y-3"
        style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h4 className="text-sm font-bold">{block.title}</h4>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {block.description}
          </p>
        </div>
        <GrandStaff
          notes={staffNotes}
          totalMeasures={2}
          guideLevel="full"
          singleClef={block.clef === 'grand' ? undefined : block.clef}
          compact
          onNoteClick={(n) => pianoAudio.noteOn(n.midi, 0.8, 1.1)}
        />
        <div className="flex flex-wrap gap-2">
          {block.notes.map((n, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => pianoAudio.noteOn(n.midi, 0.8, 1.0)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
              style={{
                borderColor: n.isLandmark ? 'var(--accent-lh)' : 'var(--border-subtle)',
                backgroundColor: n.isLandmark ? 'var(--accent-lh-soft)' : 'var(--bg-surface)',
                color: n.isLandmark ? 'var(--accent-lh)' : 'var(--text-primary)',
              }}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {n.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (block.type === 'chord-compare') {
    return (
      <div
        className="rounded-2xl p-4 sm:p-5 border space-y-3.5"
        style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h4 className="text-sm font-bold">{block.title}</h4>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {block.description}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {block.items.map((item) => {
            const allMidis = item.bassMidi ? [item.bassMidi, ...item.midis] : item.midis
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => {
                  setActiveChordHighlight(allMidis)
                  pianoAudio.playChord(allMidis, 38, 1.35, 0.72)
                }}
                className="text-left p-3.5 rounded-xl border transition-all hover:-translate-y-0.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold" style={{ color: 'var(--accent-rh)' }}>
                    {item.name}
                  </span>
                  <span className="text-xs font-medium inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                    <Volume2 className="w-3.5 h-3.5" /> 试听
                  </span>
                </div>
                <div className="text-xs font-semibold mt-1">{item.label}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {item.mood}
                </div>
              </button>
            )
          })}
        </div>
        <PianoKeyboard
          startMidi={41}
          endMidi={72}
          highlightMidis={activeChordHighlight}
          showNoteNames="all"
          showLaptopKeys={false}
          compact
          onKeyDown={(m) => pianoAudio.noteOn(m, 0.76, 0.9)}
        />
      </div>
    )
  }

  if (block.type === 'progression-demo') {
    const playSequence = () => {
      block.chords.forEach((c, idx) => {
        window.setTimeout(() => {
          setPlayingProgIdx(idx)
          const midis = [...c.leftMidis, ...c.rightMidis]
          setActiveChordHighlight(midis)
          pianoAudio.playChord(midis, 32, 1.25, 0.72)
        }, idx * 1150)
      })
      window.setTimeout(() => setPlayingProgIdx(null), block.chords.length * 1150 + 200)
    }

    return (
      <div
        className="rounded-2xl p-4 sm:p-5 border space-y-3.5"
        style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold">{block.title}</h4>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {block.description}
            </p>
          </div>
          <button
            type="button"
            onClick={playSequence}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-rh)' }}
          >
            <Play className="w-3.5 h-3.5" />
            自动连播走向
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {block.chords.map((c, idx) => {
            const active = playingProgIdx === idx
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setPlayingProgIdx(idx)
                  const midis = [...c.leftMidis, ...c.rightMidis]
                  setActiveChordHighlight(midis)
                  pianoAudio.playChord(midis, 30, 1.2, 0.72)
                }}
                className="p-3 rounded-xl border text-center transition-all cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-lh)' : 'var(--border-subtle)',
                  backgroundColor: active ? 'var(--accent-lh-soft)' : 'var(--bg-surface)',
                }}
              >
                <div className="text-lg font-bold">{c.symbol}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {c.roman}
                </div>
              </button>
            )
          })}
        </div>

        <PianoKeyboard
          startMidi={41}
          endMidi={72}
          highlightMidis={activeChordHighlight}
          showNoteNames="c-only"
          showLaptopKeys={false}
          compact
          onKeyDown={(m) => pianoAudio.noteOn(m, 0.75, 0.9)}
        />
      </div>
    )
  }

  const bg =
    block.variant === 'pop'
      ? 'var(--accent-lh-soft)'
      : block.variant === 'warning'
        ? 'var(--accent-err-soft)'
        : 'var(--accent-rh-soft)'
  const fg =
    block.variant === 'pop'
      ? 'var(--accent-lh)'
      : block.variant === 'warning'
        ? 'var(--accent-err)'
        : 'var(--accent-rh)'

  return (
    <div className="rounded-xl p-4 border-l-4 space-y-1" style={{ backgroundColor: bg, borderLeftColor: fg }}>
      <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: fg }}>
        <Sparkles className="w-3.5 h-3.5" />
        {block.title}
      </div>
      <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
        {block.content}
      </p>
    </div>
  )
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  completedLessonIds,
  selectedLessonId,
  onSelectLesson,
  onToggleLessonComplete,
  onOpenSong,
  onOpenDrill,
}) => {
  const activeLessonId = selectedLessonId

  const openLesson = (lessonId: string) => {
    onSelectLesson(lessonId)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const backToMap = () => {
    onSelectLesson(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const nextUnfinishedLesson =
    ALL_LESSONS.find((l) => !completedLessonIds.includes(l.id)) || ALL_LESSONS[0]
  const totalPct = Math.round((completedLessonIds.length / Math.max(1, ALL_LESSONS.length)) * 100)

  /* ==================== FOCUSED LESSON READER VIEW ==================== */
  if (activeLessonId) {
    const currentLesson =
      ALL_LESSONS.find((l) => l.id === activeLessonId) || ALL_LESSONS[0]
    const currentStage = CURRICULUM.find((s) => s.id === currentLesson.stageId)!
    const isCompleted = completedLessonIds.includes(currentLesson.id)
    const currentIdx = ALL_LESSONS.findIndex((l) => l.id === currentLesson.id)
    const prevLesson = currentIdx > 0 ? ALL_LESSONS[currentIdx - 1] : null
    const nextLesson = currentIdx < ALL_LESSONS.length - 1 ? ALL_LESSONS[currentIdx + 1] : null

    return (
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Sticky Top Lesson Navigation Bar */}
        <div className="card-surface rounded-2xl p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={backToMap}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface-soft)',
              color: 'var(--text-primary)',
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            返回学习路线
          </button>

          {/* Quick Jump Dropdown to any Lesson */}
          <div className="flex items-center gap-1.5 min-w-0">
            <select
              aria-label="快速切换课程"
              value={currentLesson.id}
              onChange={(e) => openLesson(e.target.value)}
              className="text-xs sm:text-sm font-semibold rounded-xl px-3 py-1.5 border cursor-pointer max-w-[230px] sm:max-w-xs truncate"
              style={{
                backgroundColor: 'var(--bg-surface-soft)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {CURRICULUM.map((stage) => (
                <optgroup key={stage.id} label={`${stage.code} · ${stage.title}`}>
                  {stage.lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {completedLessonIds.includes(l.id) ? '✓ ' : ''}
                      {l.order}. {l.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              disabled={!prevLesson}
              onClick={() => prevLesson && openLesson(prevLesson.id)}
              className="p-1.5 rounded-xl border disabled:opacity-35 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-soft)' }}
              title="上一课"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!nextLesson}
              onClick={() => nextLesson && openLesson(nextLesson.id)}
              className="p-1.5 rounded-xl border disabled:opacity-35 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-soft)' }}
              title="下一课"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Interactive Lesson Card */}
        <div className="card-surface rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="space-y-3 border-b pb-5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className="px-2.5 py-0.5 rounded-full font-bold text-white"
                style={{ backgroundColor: currentStage.accent }}
              >
                {currentStage.code} · {currentStage.title}
              </span>
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                <Clock className="w-3.5 h-3.5" /> 预计 {currentLesson.durationMin} 分钟
              </span>
              {isCompleted && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold"
                  style={{ backgroundColor: 'var(--accent-ok-soft)', color: 'var(--accent-ok)' }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> 已掌握
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-bold font-serif-editorial">
              {currentLesson.title}
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {currentLesson.summary}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {currentLesson.goals.map((g, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface-soft)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <BookOpen className="w-3 h-3" style={{ color: 'var(--accent-rh)' }} />
                  {g}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            {currentLesson.blocks.map((block, idx) => (
              <LessonBlockRenderer key={`${currentLesson.id}-${idx}`} block={block} />
            ))}
          </div>

          {/* Bottom Lesson Actions */}
          <div
            className="pt-5 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => onToggleLessonComplete(currentLesson.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer"
              style={{
                borderColor: isCompleted ? 'var(--accent-ok)' : 'var(--border-strong)',
                backgroundColor: isCompleted ? 'var(--accent-ok-soft)' : 'var(--bg-surface-soft)',
                color: isCompleted ? 'var(--accent-ok)' : 'var(--text-primary)',
              }}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isCompleted ? '已完成本课（点击可取消）' : '学完了！标记本课完成'}
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {currentLesson.practiceLink && (
                <button
                  type="button"
                  onClick={() => {
                    if (currentLesson.practiceLink!.type === 'song') {
                      onOpenSong(currentLesson.practiceLink!.songId)
                    } else {
                      onOpenDrill(currentLesson.practiceLink!.drill)
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-lh)' }}
                >
                  <Play className="w-4 h-4" />
                  {currentLesson.practiceLink.label}
                </button>
              )}

              {nextLesson && (
                <button
                  type="button"
                  onClick={() => openLesson(nextLesson.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-rh)' }}
                >
                  下一课
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* ==================== ROADMAP OVERVIEW MAP VIEW ==================== */
  return (
    <div className="space-y-6">
      {/* Top Overview Banner */}
      <div className="card-surface rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-lg sm:text-xl font-bold font-serif-editorial">
            零基础 → 独立弹琴 · 五阶段学习路线图
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            点击下方任意一节微课即可进入互动课堂；每课约 10 分钟，学完直接衔接对应曲目或专项训练。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="text-right">
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              总体进度 {completedLessonIds.length} / {ALL_LESSONS.length} 课
            </div>
            <div
              className="w-36 h-2 rounded-full mt-1.5 overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface-soft)' }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${Math.max(4, totalPct)}%`, backgroundColor: 'var(--accent-rh)' }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => openLesson(nextUnfinishedLesson.id)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--accent-rh)' }}
          >
            {completedLessonIds.length === 0 ? '从第 1 课开始' : '继续下一课'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Visual Stage Cards with 2-Column Lesson Grids */}
      <div className="space-y-5">
        {CURRICULUM.map((stage) => {
          const doneCount = stage.lessons.filter((l) =>
            completedLessonIds.includes(l.id)
          ).length
          const isStageDone = doneCount === stage.lessons.length

          return (
            <section key={stage.id} className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-xs font-bold px-2.5 py-0.5 rounded-full text-white"
                      style={{ backgroundColor: stage.accent }}
                    >
                      {stage.code}
                    </span>
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                      建议周期：{stage.timeframe}
                    </span>
                    {isStageDone && (
                      <span
                        className="text-xs font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--accent-ok-soft)', color: 'var(--accent-ok)' }}
                      >
                        本阶段已通关 ✓
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-bold font-serif-editorial">
                    {stage.title}
                  </h3>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                    阶段目标：{stage.outcome}
                  </p>
                </div>

                <div
                  className="text-xs font-mono font-bold px-3 py-1 rounded-full"
                  style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
                >
                  {doneCount} / {stage.lessons.length} 课
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {stage.lessons.map((lesson) => {
                  const done = completedLessonIds.includes(lesson.id)
                  const isRecommendedNext = lesson.id === nextUnfinishedLesson.id

                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => openLesson(lesson.id)}
                      className="group text-left p-4 rounded-xl border transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-3 cursor-pointer"
                      style={{
                        borderColor: isRecommendedNext
                          ? 'var(--accent-rh)'
                          : done
                            ? 'var(--accent-ok)'
                            : 'var(--border-subtle)',
                        backgroundColor: isRecommendedNext
                          ? 'var(--accent-rh-soft)'
                          : 'var(--bg-surface-soft)',
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold text-white mt-0.5"
                          style={{
                            backgroundColor: done
                              ? 'var(--accent-ok)'
                              : isRecommendedNext
                                ? 'var(--accent-rh)'
                                : stage.accent,
                          }}
                        >
                          {done ? <Check className="w-4 h-4" /> : lesson.order}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold leading-snug">
                              {lesson.title}
                            </span>
                          </div>
                          <p
                            className="text-xs leading-relaxed line-clamp-2"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {lesson.summary}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pl-10 text-xs">
                        <span className="inline-flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                          <Clock className="w-3.5 h-3.5" />
                          约 {lesson.durationMin} 分钟
                        </span>
                        <span
                          className="inline-flex items-center gap-1 font-bold transition-transform group-hover:translate-x-0.5"
                          style={{
                            color: done ? 'var(--accent-ok)' : 'var(--accent-rh)',
                          }}
                        >
                          {done ? '进入复习' : isRecommendedNext ? '推荐开始' : '进入学习'}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
