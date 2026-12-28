import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, RefreshCw, RotateCcw, Volume2 } from 'lucide-react'
import { makePhrase, countCorrect } from '../lib/learningExercises'
import { getPitchInfo } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'
import { GrandStaff } from './GrandStaff'
import { PianoKeyboard } from './PianoKeyboard'
import { useDemoQueue, useLearningKeys } from './useLearningKeys'

type TransferProps = {
  onRecord: (correct: number, total: number) => void
  onReview: () => void
}

export function TransferTrainer({ onRecord, onReview }: TransferProps) {
  const [notes, setNotes] = useState(() => makePhrase())
  const [answers, setAnswers] = useState<number[]>([])
  const answersRef = useRef<number[]>([])
  const [review, setReview] = useState(false)
  const { schedule, stop } = useDemoQueue()
  const [demo, setDemo] = useState(-1)
  const done = answers.length === notes.length
  const correct = countCorrect(notes, answers)

  const keys = useLearningKeys((midi) => {
    const prior = answersRef.current
    if (prior.length === notes.length) return
    const next = [...prior, midi]
    answersRef.current = next
    setAnswers(next)
    if (next.length === notes.length && !review) {
      onRecord(countCorrect(notes, next), notes.length)
    }
  })
  const begin = (repeat: boolean) => {
    stop()
    setDemo(-1)
    if (!repeat) setNotes(makePhrase(notes))
    answersRef.current = []
    setAnswers([])
    setReview(repeat)
  }
  const play = () => {
    stop()
    pianoAudio.ensureContext()
    notes.forEach((note, i) =>
      schedule(() => {
        pianoAudio.noteOn(note.midi, 0.75, 0.44)
        setDemo(i)
      }, 540 * i)
    )
    schedule(() => setDemo(-1), notes.length * 540)
  }
  const active = demo >= 0 ? demo : answers.length
  const staff = useRef<HTMLDivElement>(null)
  const secondBar = active >= 4 && active < 8
  useLayoutEffect(() => {
    const el = staff.current
    if (!el) return
    const follow = () => {
      el.scrollLeft = secondBar ? el.scrollWidth - el.clientWidth : 0
    }
    follow()
    const observer = new ResizeObserver(follow)
    observer.observe(el)
    return () => observer.disconnect()
  }, [secondBar])

  return (
    <section className="transfer-trainer card-surface rounded-2xl p-4 sm:p-7 space-y-5">
      <div className="flex items-center gap-4 justify-between">
        <h3 className="font-serif-editorial text-xl font-bold">{review ? '原句复习' : '试读两小节'}</h3>
        <span className="text-sm font-mono" aria-live="polite">
          {done ? (review ? '复习正确 ' : '首击正确 ') + correct : '已弹 ' + answers.length} / 8
        </span>
      </div>
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
        {done
          ? correct === 8
            ? '八个音全部正确。换一段旋律，看看能否保持。'
            : '下方列出了弹错的音。听示范后，按原来的顺序再练一次。'
          : '按谱弹八个音，每次落键前进一音。不限时，弹完再核对。'}
        {review && ' 复习成绩不计入首读记录。'}
      </p>
      <div ref={staff} className="learning-score transfer-staff max-w-[740px] mx-auto">
        <GrandStaff
          compact
          singleClef="treble"
          notes={notes}
          totalMeasures={2}
          guideLevel="pure"
          activeNoteIds={new Set(notes[active] ? [notes[active].id] : [])}
          matchedNoteIds={new Set(notes.filter((n, i) => done && answers[i] === n.midi).map((n) => n.id))}
        />
      </div>
      <div className="grid grid-cols-8 gap-1.5 max-w-lg mx-auto" aria-hidden="true">
        {notes.map((n, i) => (
          <div
            key={n.id}
            className="text-center rounded py-1 text-xs font-medium"
            style={{
              background:
                i < answers.length
                  ? done && answers[i] !== n.midi
                    ? 'var(--accent-err-soft)'
                    : 'var(--accent-rh-soft)'
                  : 'var(--bg-surface-soft)',
              color: done && answers[i] !== n.midi ? 'var(--accent-err)' : 'var(--text-secondary)',
              outline: active === i ? '1px solid var(--accent-rh)' : undefined,
            }}
          >
            {done ? getPitchInfo(n.midi).name : i + 1}
          </div>
        ))}
      </div>
      {done ? (
        <div className="space-y-3">
          {notes.map(
            (n, i) =>
              answers[i] !== n.midi && (
                <button
                  key={n.id}
                  type="button"
                  className="inline-flex gap-2 items-center text-xs mr-2 mb-2 p-2 rounded-lg bg-[var(--accent-err-soft)]"
                  onClick={() => pianoAudio.noteOn(n.midi, 0.75, 0.7)}
                >
                  <Volume2 size={14} />第 {i + 1} 音，弹了 {getPitchInfo(answers[i]).displayName}，应为{' '}
                  {getPitchInfo(n.midi).displayName}
                </button>
              )
          )}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button className="learn-button" onClick={play}>
              <Volume2 size={16} />
              听示范
            </button>
            <button className="learn-button" onClick={() => begin(true)}>
              <RotateCcw size={16} />
              重练本句
            </button>
            {correct < 7 && (
              <button className="learn-button" onClick={onReview}>
                复习单音
              </button>
            )}
            <button className="learn-button learn-primary" onClick={() => begin(false)}>
              换一段新谱
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="max-w-md mx-auto space-y-3">
          <PianoKeyboard startMidi={60} endMidi={67} showNoteNames="none" showLaptopKeys {...keys} />
          <div className="text-xs text-center text-[var(--text-secondary)]">
            点按琴键、按 Q W E R T 或使用 MIDI 电钢琴
          </div>
          <div className="flex justify-center">
            <button className="learn-button" type="button" onClick={() => begin(false)}>
              <RefreshCw size={14} />
              {answers.length ? '放弃本轮，换一段' : '换一段新谱'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
