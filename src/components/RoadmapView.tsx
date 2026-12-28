import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Headphones,
  Music2,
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
import type { DrillTab, LessonBlock, LessonAttempt, PracticePreset } from '../types/music'
import { lessonSkills } from '../data/lessonChallenges'
import { LessonLab } from './LessonLab'
import { pianoAudio } from '../lib/pianoAudio'
import { GrandStaff } from './GrandStaff'
import { LessonKeyboard as LessonKeys, PianoKeyboard } from './PianoKeyboard'
import { getPitchInfo } from '../lib/musicTheory'
import { useDemoQueue, useLearningKeys } from './useLearningKeys'
import './learning.css'

interface RoadmapViewProps {
  startInLab?: boolean
  attempts: LessonAttempt[]
  onAttempt: (result: LessonAttempt) => void
  completedLessonIds: string[]
  selectedLessonId: string | null
  onSelectLesson: (lessonId: string | null) => void
  onToggleLessonComplete: (lessonId: string) => void
  onOpenSong: (songId: string, preset?: PracticePreset) => void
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
            <line
              x1={f.x}
              y1={f.y + 14}
              x2={96 + (f.x - 96) * 0.5}
              y2={88}
              stroke="var(--accent-lh)"
              strokeWidth={8}
              strokeLinecap="round"
              opacity={0.28}
            />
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
            <line
              x1={f.x}
              y1={f.y + 14}
              x2={314 + (f.x - 314) * 0.5}
              y2={88}
              stroke="var(--accent-rh)"
              strokeWidth={8}
              strokeLinecap="round"
              opacity={0.28}
            />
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

type KeyboardBlock = Extract<LessonBlock, { type: 'keyboard-demo' }>

function LessonKeyboard({ block }: { block: KeyboardBlock }) {
  const [found, setFound] = useState(new Set<number>())
  const [last, setLast] = useState<number>()
  const [playing, setPlaying] = useState<number>()
  const { schedule, stop } = useDemoQueue()
  const targets = block.targetMidis
  const keys = useLearningKeys((midi) => {
    stop()
    setPlaying(undefined)
    setLast(midi)
    if (targets?.includes(midi)) setFound((prev) => new Set(prev).add(midi))
  })
  const play = () => {
    stop()
    pianoAudio.ensureContext()
    const single = block.highlightMidis.length === 1
    const line = single ? [block.highlightMidis[0], block.highlightMidis[0]] : block.highlightMidis
    line.forEach((note, i) =>
      schedule(() => {
        pianoAudio.noteOn(note, single ? (i === 0 ? 0.28 : 0.9) : 0.7, 0.45)
        setPlaying(note)
      }, i * 580)
    )
    schedule(() => setPlaying(undefined), line.length * 580)
  }
  const finished = targets?.every((midi) => found.has(midi))
  return (
    <section className="lesson-demo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4>{block.title}</h4>
        {targets ? (
          <button
            type="button"
            className="learn-button"
            onClick={() => {
              setFound(new Set())
              setLast(undefined)
            }}
          >
            重新找
          </button>
        ) : (
          <button type="button" className="learn-button" onClick={play}>
            <Volume2 size={16} />
            听示范
          </button>
        )}
      </div>
      <p className="text-sm text-[var(--text-secondary)]">{block.description}</p>
      <div className={block.range[1] - block.range[0] <= 7 ? 'max-w-md mx-auto' : ''}>
        <LessonKeys
          compact
          startMidi={block.range[0]}
          endMidi={block.range[1]}
          highlightMidis={targets ? [...found] : playing !== undefined ? [playing] : block.highlightMidis}
          showNoteNames={targets ? 'none' : 'all'}
          showLaptopKeys
          {...keys}
        />
      </div>
      <div role="status" className="text-sm font-medium text-[var(--accent-rh)]">
        {targets && (
          <span className="mr-3">
            已找到 {found.size} / {targets.length}
          </span>
        )}
        {finished
          ? '三个 C 都找到了，听听从低到高的变化。'
          : last !== undefined && (
              <>
                刚才弹了 {getPitchInfo(last).displayName}
                {!targets &&
                  block.highlightMidis.length === 1 &&
                  (last === block.highlightMidis[0] ? '，找对了。再试着轻一点。' : '，再找找亮起的琴键。')}
                {targets && !targets.includes(last) && '，再找找两颗黑键左边的白键。'}
              </>
            )}
      </div>
    </section>
  )
}

const LessonBlockRenderer: React.FC<{ block: LessonBlock }> = ({ block }) => {
  const { schedule, stop } = useDemoQueue()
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

  if (block.type === 'keyboard-demo') return <LessonKeyboard block={block} />

  if (block.type === 'staff-demo') {
    const staffNotes = block.notes.map((n, i) => ({
      id: `demo-${i}`,
      midi: n.midi,
      startBeat: i,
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
          totalMeasures={1}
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
                  <span
                    className="text-xs font-medium inline-flex items-center gap-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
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
      stop()
      pianoAudio.ensureContext()
      block.chords.forEach((c, idx) => {
        schedule(() => {
          setPlayingProgIdx(idx)
          const midis = [...c.leftMidis, ...c.rightMidis]
          setActiveChordHighlight(midis)
          pianoAudio.playChord(midis, 32, 1.25, 0.72)
        }, idx * 1150)
      })
      schedule(() => setPlayingProgIdx(null), block.chords.length * 1150 + 200)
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
                  stop()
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

const studies: Record<string, PracticePreset> = {
  'ode-to-joy': { hand: 'right', start: 1, end: 2, guide: 'full' },
  'starlight-relay': { hand: 'left', guide: 'landmark' },
  'morning-breeze': { hand: 'right', start: 1, end: 4, guide: 'full' },
  'canon-pop': { hand: 'both', start: 1, end: 2, mode: 'playalong', speed: 0.6 },
  'summer-afternoon': { hand: 'left', start: 1, end: 4 },
  'rain-window': { hand: 'left', start: 1, end: 4 },
  'night-voyage': { hand: 'both', start: 1, end: 3, guide: 'pure' },
  'fur-elise': { hand: 'right', start: 1, end: 3, guide: 'pure' },
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  startInLab,
  attempts,
  onAttempt,
  completedLessonIds,
  selectedLessonId,
  onSelectLesson,
  onToggleLessonComplete,
  onOpenSong,
  onOpenDrill,
}) => {
  const [exam, setExam] = useState<string | null>(startInLab ? selectedLessonId : null)
  const passed = new Set(
    ALL_LESSONS.filter((l) => {
      const latest = attempts.find((a) => a.lessonId === l.id)
      return latest?.passed && !latest.assisted
    }).map((l) => l.id)
  )
  const open = (lessonId: string | null) => {
    setExam(null)
    pianoAudio.stopAll()
    onSelectLesson(lessonId)
    window.scrollTo({ top: 0 })
  }
  const recommended =
    ALL_LESSONS.find((l) => !completedLessonIds.includes(l.id)) ?? ALL_LESSONS.find((l) => !passed.has(l.id))
  const lesson = ALL_LESSONS.find((l) => l.id === selectedLessonId)
  const count = ALL_LESSONS.filter((l) => completedLessonIds.includes(l.id)).length

  if (lesson) {
    const index = ALL_LESSONS.indexOf(lesson)
    const stage = CURRICULUM.find((s) => s.id === lesson.stageId)!
    const done = completedLessonIds.includes(lesson.id)
    const link = lesson.practiceLink
    const next = ALL_LESSONS[index + 1]
    const prev = ALL_LESSONS[index - 1]
    const prior = attempts.filter((a) => a.lessonId === lesson.id)
    const latest = prior[0]
    const skill = lessonSkills[lesson.id]
    const enter = () => {
      pianoAudio.stopAll()
      setExam(lesson.id)
      window.scrollTo({ top: 0 })
    }
    if (exam === lesson.id)
      return (
        <LessonLab
          key={lesson.id}
          lesson={lesson}
          variant={latest?.variant != null ? latest.variant + 1 : prior.filter((a) => !a.assisted).length}
          onAttempt={onAttempt}
          onClose={() => open(lesson.id)}
          nextTitle={next?.title}
          onContinue={() => open(next?.id ?? null)}
        />
      )
    const preset: PracticePreset = {
      hand: 'both',
      guide: 'landmark',
      mode: 'wait',
      speed: 0.75,
      ...(link?.type === 'song' && studies[link.songId]),
    }
    const independent = lesson.id === 's0-l4' || lesson.id === 's1-l1'
    return (
      <article className="lesson-reader max-w-4xl mx-auto space-y-4">
        <nav aria-label="课程导航" className="flex flex-wrap items-center justify-between gap-2">
          <button className="learn-button" onClick={() => open(null)}>
            <ArrowLeft size={16} />
            学习路线
          </button>
          <div className="flex items-center gap-1 min-w-0">
            <select
              aria-label="快速切换课程"
              value={lesson.id}
              onChange={(e) => open(e.target.value)}
              className="learn-button min-w-0 max-w-[210px] sm:max-w-xs truncate"
            >
              {CURRICULUM.map((s) => (
                <optgroup key={s.id} label={s.title}>
                  {s.lessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {completedLessonIds.includes(l.id) && '✓ '}
                      {l.order}. {l.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              className="learn-button"
              aria-label="上一课"
              disabled={!prev}
              onClick={() => open(prev.id)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              className="learn-button"
              aria-label="下一课"
              disabled={!next}
              onClick={() => open(next.id)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </nav>

        <div className="card-surface rounded-2xl p-4 sm:p-8 space-y-6">
          <header className="space-y-3 pb-5 border-b border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--accent-rh)]">
                {stage.title} · 第 {lesson.order} 课
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock size={13} />
                {lesson.durationMin} 分钟
              </span>
              {done && (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 size={14} />
                  已学
                </span>
              )}
              {passed.has(lesson.id) && <span className="lab-eyebrow">独立过关</span>}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-serif-editorial">{lesson.title}</h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{lesson.summary}</p>
            <div className="flex flex-wrap gap-4 text-xs">
              {lesson.goals.map((g) => (
                <span key={g} className="inline-flex items-center gap-1">
                  <BookOpen size={14} className="text-[var(--accent-rh)]" />
                  {g}
                </span>
              ))}
            </div>
            <div className="lab-caption">
              <span>
                {latest
                  ? '上次' +
                    (latest.assisted ? '提示练习' : '独立小测') +
                    ' · ' +
                    latest.correct +
                    ' / ' +
                    latest.total
                  : skill.kind + '小测 · ' + skill.title}
              </span>
              <button className="learn-button" onClick={enter}>
                直接小测 <ArrowRight size={15} />
              </button>
            </div>
          </header>
          {lesson.blocks.map((block, i) => (
            <LessonBlockRenderer key={lesson.id + i} block={block} />
          ))}
          <section className="lab-entry">
            <div>
              <span className="lab-eyebrow">{skill.kind} · 本课小测</span>
              <h3>{skill.title}</h3>
              <p>{latest && (!latest.passed || latest.assisted) ? skill.repair : skill.away}</p>
            </div>
            <button className="learn-button learn-primary" onClick={enter}>
              {passed.has(lesson.id) ? '独立再测' : '开始小测'}
              <ArrowRight size={15} />
            </button>
          </section>
          {link && (
            <section className="lesson-demo">
              <h4>{independent ? '从听到读，试试这一段' : '把这一课用起来'}</h4>
              <div className="flex flex-wrap gap-2">
                {link.type === 'song' ? (
                  <>
                    <button
                      className="learn-button"
                      onClick={() => onOpenSong(link.songId, { ...preset, mode: 'listen', hand: 'both' })}
                    >
                      <Headphones size={16} />
                      听示范
                    </button>
                    <button
                      className="learn-button learn-primary"
                      onClick={() => onOpenSong(link.songId, preset)}
                    >
                      <Music2 size={16} />
                      {link.label}
                    </button>
                    {link.songId === 'morning-breeze' && (
                      <>
                        <button
                          className="learn-button"
                          onClick={() => onOpenSong(link.songId, { ...preset, hand: 'left' })}
                        >
                          换左手
                        </button>
                        <button
                          className="learn-button"
                          onClick={() =>
                            onOpenSong(link.songId, { ...preset, hand: 'both', mode: 'playalong' })
                          }
                        >
                          75% 合手
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <button className="learn-button learn-primary" onClick={() => onOpenDrill(link.drill)}>
                    <Play size={16} />
                    {link.label}
                  </button>
                )}
                {independent && (
                  <button className="learn-button" onClick={() => onOpenDrill('transfer')}>
                    独立试读新谱
                    <ArrowRight size={16} />
                  </button>
                )}
              </div>
            </section>
          )}
          <p className="lab-sub">自行标记只记录学习进度。独立完成小测且全部答对，才会显示独立过关。</p>
          <div className="flex flex-wrap justify-between items-center gap-3 border-t border-[var(--border-subtle)] pt-5">
            <button
              className="learn-button"
              aria-pressed={done}
              onClick={() => onToggleLessonComplete(lesson.id)}
            >
              <CheckCircle2 size={16} />
              {done ? '已学完 · 取消标记' : '标记本课完成'}
            </button>
            <button className="learn-button learn-primary" onClick={() => open(next?.id ?? null)}>
              {next ? '下一课' : '返回学习路线'}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="learning-road">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="space-y-2">
          <h2 className="font-serif-editorial text-3xl font-bold">学习路线</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            已学 {count} / {ALL_LESSONS.length} 课 · 独立过关 {passed.size} 课
          </p>
        </div>
        <button
          className="learn-button learn-primary"
          onClick={() => open(recommended?.id ?? ALL_LESSONS[0].id)}
        >
          {count === 0 ? '从第一课开始' : recommended ? '继续学习' : '从头复习'} <ArrowRight size={16} />
        </button>
      </div>
      {CURRICULUM.map((stage, i) => {
        const completed = stage.lessons.filter((l) => completedLessonIds.includes(l.id)).length
        return (
          <section key={stage.id} className="learning-stage card-surface">
            <header>
              <div className="flex items-center gap-3 text-xs font-medium text-[var(--text-secondary)]">
                <span className="font-mono font-semibold text-[var(--accent-rh)]">阶段 0{i + 1}</span>
                已学 {completed} / {stage.lessons.length} 课
              </div>
              <h3 className="font-serif-editorial text-xl font-bold">{stage.title}</h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{stage.outcome}</p>
            </header>
            <div>
              {stage.lessons.map((l) => {
                const done = completedLessonIds.includes(l.id)
                const active = l === recommended
                const result = attempts.find((a) => a.lessonId === l.id)
                const status = passed.has(l.id)
                  ? '独立过关'
                  : result?.assisted && result.passed
                    ? '提示通过'
                    : result
                      ? '建议巩固'
                      : done
                        ? '已学 · 待测'
                        : ''
                return (
                  <button
                    key={l.id}
                    className="learning-row"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => open(l.id)}
                  >
                    <span className="lesson-index">
                      {done ? <Check size={16} aria-label="已完成" /> : l.order}
                    </span>
                    <span className="font-medium">
                      {l.title}
                      <small className="lab-row">
                        {lessonSkills[l.id].kind} · {lessonSkills[l.id].title}
                      </small>
                    </span>
                    {status && (
                      <span className="lab-badge" data-pass={passed.has(l.id)}>
                        {status}
                      </span>
                    )}
                    {active && (
                      <span className="hidden sm:inline text-xs text-[var(--accent-rh)]">下一课</span>
                    )}
                    <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {l.durationMin} 分钟
                    </span>
                    <ChevronRight size={16} />
                  </button>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
