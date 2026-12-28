import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Ear, Lightbulb, Music2, RotateCcw, Volume2 } from 'lucide-react'
import {
  assessGroup,
  assessTaps,
  buildChallenge,
  correction,
  HALF_BEAT_MS,
  lessonSkills,
  qualifies,
  SLOT_LABELS,
  type Check,
  type Challenge,
  type Listening,
  type Pattern,
  type Playing,
  type Sound,
  type Strike,
} from '../data/lessonChallenges'
import { pianoAudio } from '../lib/pianoAudio'
import type { Lesson, LessonAttempt } from '../types/music'
import { GrandStaff } from './GrandStaff'
import { LessonKeyboard } from './PianoKeyboard'
import { useDemoQueue, useLearningKeys } from './useLearningKeys'
import './lessonLab.css'

interface QuestionProps<T> {
  activity: T
  assisted: boolean
  finish: (results: Check[]) => void
}

// Keep the reference notes on one audio timeline, even if the UI is busy.
async function performExample(events: Sound[]) {
  const started = await pianoAudio.preview(
    events.map((e) => ({ midi: e.midi, velocity: e.velocity, at: e.at / 1000, duration: e.seconds }))
  )
  return started ? Math.max(...events.map((e) => e.at + e.seconds * 1000)) + 20 : 0
}

function Perform({ activity, assisted, finish }: QuestionProps<Playing>) {
  const cursor = useRef({ checks: [] as Check[], keys: [] as Strike[] })
  const [index, setIndex] = useState(0)
  const [count, setCount] = useState(0)
  const keys = useLearningKeys((midi) => {
    const { checks, keys } = cursor.current
    const expected = activity.groups[checks.length]
    if (!expected) return
    keys.push({ midi, ms: performance.now() })
    if (keys.length < expected.length) {
      setCount(keys.length)
      return
    }
    checks.push(assessGroup(expected, keys, checks.length))
    cursor.current.keys = []
    if (checks.length === activity.groups.length) finish(checks)
    else {
      setCount(0)
      setIndex(checks.length)
    }
  })
  const { groups, symbols, ranges } = activity
  const current = groups[index]
  const beat = current[0].startBeat
  const measure = Math.floor(beat / 4)
  const measures = 1 + Math.floor(groups.at(-1)![0].startBeat / 4)
  const score = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = score.current
    if (!el) return
    const follow = () => {
      el.scrollLeft = measure ? el.scrollWidth - el.clientWidth : 0
    }
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(el)
    return () => observer.disconnect()
  }, [measure])
  return (
    <>
      <div className="lab-caption">
        <strong>{symbols ? '按顺序弹奏' : '第 ' + (measure + 1) + ' / ' + measures + ' 小节'}</strong>
        <span role="status">
          第 {index + 1} / {groups.length} 组 ·{' '}
          {current.length === 2 ? (count ? '还差一个音' : '两键同时弹') : '单音'}
        </span>
      </div>
      {symbols ? (
        <div className="lab-prompt">
          {symbols.map((s, i) => (
            <span key={i} aria-current={i === index ? 'step' : undefined} data-past={i < index}>
              {s}
            </span>
          ))}
        </div>
      ) : (
        <div className="lab-staff" data-bars={measures} ref={score}>
          <GrandStaff
            compact
            singleClef={activity.clef}
            notes={activity.notes}
            totalMeasures={measures}
            keySigSharps={activity.signature}
            currentBeat={beat}
            activeNoteIds={new Set(current.map((n) => n.id))}
            guideLevel={assisted ? 'full' : 'pure'}
            showSolfege={false}
          />
        </div>
      )}
      <div className={ranges.length > 1 ? 'lab-duet' : 'lab-solo'}>
        {ranges.map(([start, end], i) => (
          <div key={start}>
            {ranges.length > 1 && <small>{i ? '右手 · 高音区' : '左手 · 低音区'}</small>}
            <LessonKeyboard
              compact
              startMidi={start}
              endMidi={end}
              showNoteNames={assisted ? 'all' : 'none'}
              targetHints={assisted ? current.map((n) => ({ midi: n.midi, hand: n.hand })) : []}
              {...keys}
            />
          </div>
        ))}
      </div>
      <p className="lab-sub">可用电脑键盘、屏幕琴键或 MIDI。按一次记一次，全部弹完再对答案。</p>
    </>
  )
}

function Listen({ activity, assisted, finish }: QuestionProps<Listening>) {
  const [checks, setChecks] = useState<Check[]>([])
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done' | 'unsupported'>('idle')
  const { schedule, stop } = useDemoQueue()
  const question = activity.questions[checks.length]
  useEffect(() => {
    const blur = () => {
      stop()
      pianoAudio.stopAll()
      setPhase((s) => (s === 'playing' ? 'idle' : s))
    }
    window.addEventListener('blur', blur)
    return () => window.removeEventListener('blur', blur)
  }, [stop])
  async function play() {
    stop()
    if (!pianoAudio.ensureContext()) {
      setPhase('unsupported')
      return
    }
    setPhase('playing')
    const duration = await performExample(question.events)
    if (!duration) {
      setPhase('idle')
      return
    }
    schedule(() => setPhase('done'), duration)
  }
  function choose(answer: number) {
    if (phase !== 'done') return
    const next = [
      ...checks,
      {
        label: '第 ' + (checks.length + 1) + ' 题',
        correct: answer === question.answer,
        detail: activity.choices[question.answer] + '。' + question.reason,
      },
    ]
    if (next.length === activity.questions.length) finish(next)
    else {
      setPhase('idle')
      setChecks(next)
    }
  }
  return (
    <div className="lab-audio">
      <div className="lab-caption">
        <strong>
          第 {checks.length + 1} / {activity.questions.length} 题
        </strong>
        <span>听完再作答</span>
      </div>
      <button className="lab-listen" onClick={play} disabled={phase === 'playing'}>
        <Volume2 size={24} />
        {phase === 'playing' ? '正在播放' : phase === 'done' ? '再听一次' : '播放本题'}
      </button>
      {phase === 'unsupported' && <p role="alert">此浏览器无法播放声音，请换用支持 Web Audio 的浏览器。</p>}
      <div className="lab-choices">
        {activity.choices.map((label, i) => (
          <button key={label} className="learn-button" disabled={phase !== 'done'} onClick={() => choose(i)}>
            {label}
          </button>
        ))}
      </div>
      {assisted && phase === 'done' && (
        <p>
          参考答案 · {activity.choices[question.answer]}。{question.reason}
        </p>
      )}
    </div>
  )
}

function Pulse({ activity, assisted, finish }: QuestionProps<Pattern>) {
  // An aid may be requested while the count-in or the timed bar is running.
  const live = useRef({ assisted, finish })
  useLayoutEffect(() => {
    live.current = { assisted, finish }
  }, [assisted, finish])
  const [slot, setSlot] = useState<number | null>(null)
  const [hits, setHits] = useState(0)
  const [interrupted, setInterrupted] = useState(false)
  const { schedule, stop } = useDemoQueue()
  const run = useRef<{ start: number; times: number[] } | null>(null)
  function tap() {
    const active = run.current
    if (!active) return
    const ms = performance.now() - active.start
    if (ms < -HALF_BEAT_MS / 2 || ms >= HALF_BEAT_MS * 8) return
    active.times.push(ms)
    setHits(active.times.length)
  }
  useLearningKeys(tap)
  useEffect(() => {
    const abort = () => {
      if (!run.current) return
      run.current = null
      stop()
      setSlot(null)
      setInterrupted(true)
    }
    const space = (e: KeyboardEvent) => {
      if (!run.current || e.code !== 'Space' || e.repeat || document.querySelector('dialog[open]')) return
      e.preventDefault()
      tap()
    }
    window.addEventListener('blur', abort)
    window.addEventListener('keydown', space)
    return () => {
      window.removeEventListener('blur', abort)
      window.removeEventListener('keydown', space)
    }
  }, [stop])
  const start = () => {
    if (run.current) return
    stop()
    pianoAudio.ensureContext()
    setHits(0)
    setInterrupted(false)
    run.current = { start: performance.now() + 8 * HALF_BEAT_MS, times: [] }
    for (let i = -8; i < 8; i++) {
      schedule(
        () => {
          setSlot(i)
          if (i % 2 === 0) pianoAudio.playMetronomeClick(i % 8 === 0)
          if (i >= 0 && live.current.assisted && activity.slots.includes(i)) pianoAudio.noteOn(64, 0.55, 0.12)
        },
        (i + 8) * HALF_BEAT_MS
      )
    }
    schedule(() => {
      if (!run.current) return
      const { times } = run.current
      run.current = null
      if (!times.length) {
        setInterrupted(true)
        setSlot(null)
        return
      }
      live.current.finish(assessTaps(activity.slots, times))
    }, 16 * HALF_BEAT_MS)
  }
  return (
    <>
      <div className="lab-caption">
        <strong>
          {slot === null ? '每分钟 75 拍' : slot < 0 ? '预备 · ' + Math.ceil(-slot / 2) : '现在拍'}
        </strong>
        <span>
          已拍 {hits} 下 · 目标 {activity.slots.length} 下
        </span>
      </div>
      <div className="lab-grid">
        {SLOT_LABELS.map((label, i) => (
          <span key={i} aria-current={slot === i ? 'step' : undefined}>
            {label}
            <b>{activity.slots.includes(i) ? '●' : '○'}</b>
          </span>
        ))}
      </div>
      {slot === null ? (
        <button className="learn-button learn-primary" onClick={start}>
          开始四拍预备
        </button>
      ) : (
        <button
          className="lab-tap"
          onPointerDown={(e) => {
            e.preventDefault()
            tap()
          }}
          onClick={(e) => {
            if (!e.detail) tap()
          }}
        >
          点这里拍 · 也可按空格
        </button>
      )}
      <p className="lab-sub">
        {interrupted ? '练习中断或没有检测到拍点，本次未记录。' : '也可以用电脑琴键或 MIDI 敲同一个音。'}
        {assisted && ' 提示音会在每个目标处响起。'}
      </p>
    </>
  )
}

function ReviewMisses({ activity, results }: { activity: Challenge; results: Check[] }) {
  const { schedule, stop } = useDemoQueue()
  const [playing, setPlaying] = useState<number>()
  const [unsupported, setUnsupported] = useState(false)
  const first = results.findIndex((c) => !c.correct)
  async function review(index: number) {
    stop()
    pianoAudio.stopAll()
    if (index === playing) {
      setPlaying(undefined)
      return
    }
    if (!pianoAudio.ensureContext()) {
      setUnsupported(true)
      return
    }
    setPlaying(index)
    const { events } = correction(activity, index)
    const duration = await performExample(events)
    if (!duration) {
      setPlaying((current) => (current === index ? undefined : current))
      return
    }
    if (activity.type === 'rhythm') {
      for (let i = 0; i < 4; i++) schedule(() => pianoAudio.playMetronomeClick(i === 0), i * 2 * HALF_BEAT_MS)
    }
    schedule(() => setPlaying(undefined), duration)
  }
  return (
    <>
      <ul>
        {results.map((e, i) =>
          e.correct ? null : (
            <li key={i}>
              <span>
                <b>{e.label}</b> {e.detail}
              </span>
              {(activity.type !== 'rhythm' || i === first) && (
                <button className="learn-button" onClick={() => review(i)}>
                  <Volume2 size={15} />
                  {playing === i ? '停止试听' : correction(activity, i).label}
                </button>
              )}
            </li>
          )
        )}
      </ul>
      {unsupported && <p>浏览器无法播放示范，可以回到本课查看练法。</p>}
    </>
  )
}

interface Props {
  lesson: Lesson
  variant: number
  onAttempt: (result: LessonAttempt) => void
  onClose: () => void
  onContinue: () => void
  nextTitle?: string
}
export function LessonLab({ lesson, variant, onAttempt, onClose, onContinue, nextTitle }: Props) {
  const [activity, setActivity] = useState(() => buildChallenge(lesson.id, variant))
  const serial = useRef(variant)
  const [assisted, setAssisted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [results, setResults] = useState<Check[]>()
  const completed = useRef(false)
  const skill = lessonSkills[lesson.id]
  useEffect(() => () => pianoAudio.stopAll(), [])
  function finish(checks: Check[]) {
    if (completed.current) return
    completed.current = true
    setResults(checks)
    onAttempt({
      lessonId: lesson.id,
      variant: serial.current,
      at: new Date().toISOString(),
      correct: checks.filter((c) => c.correct).length,
      total: checks.length,
      passed: qualifies(checks),
      assisted,
    })
  }
  function retry(guided: boolean) {
    pianoAudio.stopAll()
    if (!guided) setActivity(buildChallenge(lesson.id, ++serial.current, activity))
    setAssisted(guided)
    setResults(undefined)
    setAttempt((n) => n + 1)
    completed.current = false
    window.scrollTo({ top: 0 })
  }
  const errors = results?.filter((c) => !c.correct) ?? []
  const passed = results && !assisted && qualifies(results)
  return (
    <article className="lesson-lab">
      <nav className="lab-caption">
        <button className="learn-button" onClick={onClose}>
          <ArrowLeft size={16} />
          返回本课
        </button>
        <span>{lesson.title}</span>
      </nav>
      <section className="card-surface">
        <div className="lab-eyebrow">
          {activity.type === 'listen' ? <Ear size={16} /> : <Music2 size={16} />}
          {skill.kind} · {assisted ? '带提示练习' : '独立小测'}
        </div>
        <h2>{skill.title}</h2>
        {results ? (
          <div role="status" className="lab-result">
            <div className="lab-caption">
              <strong>{passed ? '独立过关' : assisted ? '提示练习已完成' : '再巩固一下'}</strong>
              <strong>
                答对 {results.length - errors.length} / {results.length}
              </strong>
            </div>
            {errors.length > 0 && <ReviewMisses activity={activity} results={results} />}
            <p>
              {passed
                ? skill.away
                : errors.length
                  ? skill.repair
                  : '刚才有提示陪练。换一组题，在没有提示时试一遍。'}
            </p>
            <div className="lab-actions">
              {!passed && (
                <button className="learn-button" onClick={() => retry(true)}>
                  <Lightbulb size={16} />
                  带提示重练原题
                </button>
              )}
              <button
                className={'learn-button ' + (passed ? '' : 'learn-primary')}
                onClick={() => retry(false)}
              >
                <RotateCcw size={15} />
                独立再测
              </button>
              {passed && (
                <button className="learn-button learn-primary" onClick={onContinue}>
                  {nextTitle ? '下一课 · ' + nextTitle : '返回学习路线'}
                  <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <p>{skill.task}</p>
            <div key={attempt} className="lab-exercise">
              {activity.type === 'play' ? (
                <Perform activity={activity} assisted={assisted} finish={finish} />
              ) : activity.type === 'listen' ? (
                <Listen activity={activity} assisted={assisted} finish={finish} />
              ) : (
                <Pulse activity={activity} assisted={assisted} finish={finish} />
              )}
            </div>
            {assisted ? (
              <div className="lab-support">{skill.hint} 本轮仅作练习。</div>
            ) : (
              <div className="lab-caption">
                <span>独立全对即可过关。看提示后本轮只记练习。</span>
                <button className="learn-button" onClick={() => setAssisted(true)}>
                  <Lightbulb size={16} />
                  看提示
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </article>
  )
}
