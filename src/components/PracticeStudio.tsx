import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Keyboard,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import type {
  GuideLevel,
  HandFilter,
  NoteEvent,
  PracticeMode,
  PracticePreset,
  PracticeSession,
  Song,
} from '../types/music'
import { REPERTOIRE } from '../data/repertoire'
import { getLaptopKeyForMidi, getPitchInfo, isBlackKey, isLandmarkMidi } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'
import { availableHands, settingsFor, type PracticeSettings, type Review } from '../lib/practice'
import { GrandStaff } from './GrandStaff'
import { PianoKeyboard } from './PianoKeyboard'
import { usePracticePlayer } from './usePracticePlayer'
import './studio.css'

interface Props {
  song: Song
  onSelectSong: (songId: string) => void
  guideLevel: GuideLevel
  onGuideLevelChange: (level: GuideLevel) => void
  standMode: boolean
  onToggleStandMode: () => void
  onRecordSongSession: (session: PracticeSession, manualSeconds: number) => void
  readTimer: () => number
  midiConnectedCount: number
  preset?: PracticePreset
  onOpenTransfer?: () => void
  blocked?: boolean
}

const modes: Record<PracticeMode, string> = { wait: '等待跟弹', playalong: '节拍跟弹', listen: '示范播放' }
const hands: Record<HandFilter, string> = { both: '双手', right: '仅右手', left: '仅左手' }
const guides: Record<GuideLevel, string> = { full: '全提示', landmark: '地标', pure: '纯谱' }

function Segment<T extends string>({
  label,
  options,
  value,
  change,
}: {
  label: string
  options: Record<T, string>
  value: T
  change: (newValue: T) => void
}) {
  return (
    <div className="ps-segment" role="group" aria-label={label}>
      {(Object.keys(options) as T[]).map((id, index) => (
        <button
          type="button"
          key={id}
          aria-label={options[id]}
          aria-pressed={value === id}
          onClick={() => {
            if (id !== value) change(id)
          }}
        >
          {options === guides && (
            <span className="ps-index" aria-hidden>
              0{index + 1}
            </span>
          )}
          {options[id]}
        </button>
      ))}
    </div>
  )
}

function keyRange(notes: NoteEvent[]) {
  if (!notes.length) return [60, 72]
  const pitches = notes.map((n) => n.midi)
  const low = Math.min(...pitches)
  const high = Math.max(...pitches)
  // Use a stable octave for the five-finger exercises, even on a phone.
  if (low >= 60 && high <= 72) return [60, 72]
  const first = isBlackKey(low) ? low - 1 : low
  const last = Math.max(first + 12, high)
  return [first, isBlackKey(last) ? last + 1 : last]
}

function Target({ note, guide, done }: { note: NoteEvent; guide: GuideLevel; done: boolean }) {
  const pitch = getPitchInfo(note.midi, note.accidentalPref)
  const key = getLaptopKeyForMidi(note.midi)
  const visible =
    guide === 'full' || (guide === 'landmark' && isLandmarkMidi(note.midi, note.clef).isLandmark)
  if (!visible) return null
  return (
    <span className={'ps-note ' + (note.hand === 'left' ? 'ps-left' : '')}>
      {done ? <Check size={15} /> : key && <kbd>{key}</kbd>}
      <b>{pitch.displayName}</b>
      {guide === 'full' && (
        <>
          <span>{pitch.solfege}</span>
          {note.finger && <small>{note.finger} 指</small>}
        </>
      )}
    </span>
  )
}

function Feedback({
  review,
  fullLength,
  song,
  apply,
  replay,
  transfer,
}: {
  review: Review
  fullLength: number
  song: Song
  apply: (patch: Partial<PracticeSettings>) => void
  replay: () => void
  transfer?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const card = ref.current
    if (
      card &&
      (card.getBoundingClientRect().top < 100 || card.getBoundingClientRect().bottom > window.innerHeight)
    ) {
      card.scrollIntoView({ block: 'center' })
    }
  }, [])
  const { session: s, onTime, bars } = review
  const { weakMeasure: weak } = s
  const played = s.correct + s.wrong > 0
  const short = s.target < fullLength || s.fromSeek
  const retry = (measure: number) =>
    apply({
      start: Math.max(1, measure - 1),
      end: measure,
      loop: false,
      speed: Math.min(s.speed, 0.6),
    })
  const retryText = (m: number) =>
    (s.mode === 'wait' ? '再认一遍' : '慢练') + '第 ' + (m > 1 ? m - 1 + '–' : '') + m + ' 小节'
  const full = () =>
    apply({
      start: 1,
      end: song.totalMeasures,
      loop: false,
      hand: availableHands(song, 1, song.totalMeasures).length > 1 ? 'both' : s.hand,
    })
  return (
    <div className="ps-review" ref={ref} role="status">
      <div className="ps-review-body">
        <div>
          <div className="ps-review-title">
            {played ? (
              <>
                准确率 <strong>{s.accuracy}%</strong>
                {s.mastered
                  ? '已达到整曲熟练标准'
                  : (s.fullSong ? '全曲' : short ? '片段' : hands[s.hand]) + '练习完成'}
              </>
            ) : (
              '没有检测到按键，本次未计入记录'
            )}
          </div>
          <p>
            {hands[s.hand]} · {guides[s.guide]} · 命中 {s.correct}/{s.target} 音 · 误触 {s.wrong} 次
            {short && (
              <>
                {' '}
                · 选段覆盖 {s.target}/{fullLength} 音
              </>
            )}
            {s.mode === 'playalong' && (
              <>
                {' '}
                · 漏音 {s.missed} 个 · 准拍 {onTime}/{s.target} 音
              </>
            )}
          </p>
          {played && weak && (
            <p className="ps-weak">
              第 {weak} 小节{s.weakReason}。
              {s.mode === 'wait' ? '先看清音的位置再落键。' : '放慢速度，跟着预备拍再试一次。'}
            </p>
          )}
          {played && !weak && (
            <p>
              {short
                ? '这段很顺，试着把前后乐句连起来。'
                : s.mode === 'wait'
                  ? '音已认准，下一遍加入节拍。'
                  : s.guide !== 'pure'
                    ? '这一遍很稳，试着减少提示。'
                    : '保持这个速度与节奏。'}
            </p>
          )}
        </div>
        <div className="ps-review-buttons">
          {weak && played && (
            <button className="ps-primary" onClick={() => retry(weak)}>
              {retryText(weak)}
            </button>
          )}
          {(!s.fullSong || short) && (
            <button className={weak && played ? 'ps-light' : 'ps-primary'} onClick={full}>
              继续全曲 <ArrowRight size={15} />
            </button>
          )}
          {s.fullSong && played && !weak && (s.mode === 'wait' || s.guide !== 'pure') && (
            <button
              className="ps-primary"
              onClick={() =>
                apply(
                  s.mode === 'wait'
                    ? { mode: 'playalong' }
                    : { guide: s.guide === 'full' ? 'landmark' : 'pure' }
                )
              }
            >
              {s.mode === 'wait' ? '试试节拍跟弹' : '减少提示'} <ArrowRight size={15} />
            </button>
          )}
          {transfer && played && (
            <button className="ps-light" onClick={transfer}>
              八音视奏
            </button>
          )}
          <button className="ps-light" onClick={replay}>
            <RotateCcw size={14} />
            再来一遍
          </button>
        </div>
      </div>
      {played && bars.length > 1 && (
        <div className="ps-bars">
          {bars.map((b) => (
            <button
              key={b.measure}
              title={retryText(b.measure)}
              data-trouble={!!(b.missed || b.wrong || b.early || b.late || b.longestMs > 3000)}
              onClick={() => retry(b.measure)}
            >
              {b.measure}
            </button>
          ))}
          <span>选小节重练</span>
        </div>
      )}
    </div>
  )
}

export function PracticeStudio(props: Props) {
  return <Studio key={props.song.id} {...props} />
}

function Studio({
  song,
  onSelectSong,
  guideLevel,
  onGuideLevelChange,
  standMode,
  onToggleStandMode,
  onRecordSongSession,
  readTimer,
  midiConnectedCount,
  preset,
  onOpenTransfer,
  blocked,
}: Props) {
  const [settings, setSettings] = useState(() => settingsFor(song, guideLevel, preset))
  const [drawer, setDrawer] = useState<'tips' | 'controls' | null>(null)
  const [labels, setLabels] = useState(true)
  const [solfege, setSolfege] = useState(true)
  const [expanded, setExpanded] = useState(() => window.matchMedia('(min-width: 800px)').matches)
  useEffect(() => {
    const viewport = window.matchMedia('(min-width: 800px)')
    const update = () => setExpanded(viewport.matches)
    viewport.addEventListener('change', update)
    return () => viewport.removeEventListener('change', update)
  }, [])
  const player = usePracticePlayer(song, settings, onRecordSongSession, readTimer, blocked)
  const { state, plan } = player
  const { guide, mode, hand, start, end, speed, loop } = settings
  const wait = mode === 'wait'
  const listen = mode === 'listen'
  const playing = state.phase === 'playing'
  const done = state.phase === 'finished'
  const paused = state.phase === 'paused'
  const take = state.take
  const beat = state.beat
  const measure = Math.min(end, Math.floor(beat / plan.meter) + 1)
  const limited = start !== 1 || end !== song.totalMeasures
  const seeked = take.plan.start !== plan.start
  const highlight = !done && !state.countIn
  const step = wait && highlight ? take.currentStep : null
  const choices = useMemo(() => availableHands(song, start, end), [song, start, end])
  const region = useMemo(
    () => keyRange(expanded ? song.notes : listen ? plan.backing : plan.targets),
    [plan, song, listen, expanded]
  )
  const sounding =
    !highlight || wait || !playing
      ? []
      : song.notes.filter((n) => n.startBeat <= beat && n.startBeat + n.duration > beat)
  const activeNotes = step ? [...step.chord, ...step.backing] : sounding
  const prompts = step?.chord ?? sounding.filter((n) => listen || hand === 'both' || n.hand === hand)
  const hints = prompts
    .filter((n) => guide === 'full' || (guide === 'landmark' && isLandmarkMidi(n.midi, n.clef).isLandmark))
    .map((n) => ({
      midi: n.midi,
      hand: n.hand,
      finger: guide === 'full' ? n.finger : undefined,
      matched: take.matched.has(n.id),
    }))
  const percent = done
    ? 100
    : wait
      ? (100 * take.matched.size) / Math.max(1, take.plan.targets.length)
      : (100 * (beat - take.plan.start)) / Math.max(0.5, plan.end - take.plan.start)
  const title = song.title.split(' · ')[0]
  const phrase = limited ? '第 ' + (start === end ? start : start + '–' + end) + ' 小节' : '全曲'
  const options = Array.from({ length: song.totalMeasures }, (_, i) => i + 1)
  const apply = (patch: Partial<PracticeSettings>) => {
    const next = { ...settings, ...patch }
    const allowed = availableHands(song, next.start, next.end)
    if (allowed.length === 1) next.hand = allowed[0]
    if (patch.guide) onGuideLevelChange(patch.guide)
    setSettings(next)
  }
  const retry = () => {
    player.reset()
    if (!wait) player.play()
  }
  const togglePanel = (name: NonNullable<typeof drawer>) => setDrawer((d) => (d === name ? null : name))
  const toggleRange = () => {
    apply({ loop: !loop })
    if (!loop) setDrawer('controls')
  }
  const status = done
    ? listen
      ? '示范结束'
      : '本遍完成'
    : paused
      ? '已暂停'
      : state.countIn
        ? '预备拍'
        : wait
          ? '等待按键'
          : playing
            ? modes[mode]
            : listen
              ? '听一遍旋律'
              : plan.meter + ' 拍预备后开始'
  const mainText = playing ? '暂停' : paused ? '继续' : done ? '重来' : listen ? '播放' : '开始'

  return (
    <section className={'ps-studio' + (standMode ? ' ps-stand' : '')} aria-label="跟弹工作台">
      <header className="ps-studio-heading">
        <div className="ps-song">
          <label className="ps-song-choice">
            <span className="font-serif-editorial">{title}</span>
            <ChevronDown size={16} />
            <select
              aria-label="切换练习曲目"
              value={song.id}
              onChange={(e) => {
                e.target.blur()
                onSelectSong(e.target.value)
              }}
            >
              {REPERTOIRE.map((s) => (
                <option key={s.id} value={s.id}>
                  Lv.{s.level} · {s.title}
                </option>
              ))}
            </select>
          </label>
          <div className="ps-meta">
            <span>{song.keySignature}</span>
            <span>{song.timeSignature.join('/')} 拍</span>
            <span>{song.bpm} BPM</span>
            <span>{song.totalMeasures} 小节</span>
          </div>
        </div>
        <div className="ps-tools">
          <button className="ps-quiet" onClick={() => togglePanel('tips')} aria-expanded={drawer === 'tips'}>
            <BookOpen size={16} />
            <span>练习建议</span>
          </button>
          <button className="ps-quiet" onClick={onToggleStandMode}>
            {standMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            <span>{standMode ? '退出谱架' : '谱架模式'}</span>
          </button>
        </div>
      </header>

      {drawer === 'tips' && (
        <aside className="ps-tips card-surface">
          <div>
            <b>{song.title}</b>
            <p>{song.description}</p>
          </div>
          <ol>
            {song.practiceTips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ol>
          <button className="ps-quiet" aria-label="收起练习建议" onClick={() => setDrawer(null)}>
            <X size={16} />
          </button>
        </aside>
      )}

      <div className="ps-work card-surface">
        <div className="ps-toolbar">
          <div className="ps-play">
            <button
              className="ps-primary"
              disabled={player.noTargets}
              onClick={player.toggle}
              aria-label={mainText + modes[mode]}
              title="空格键控制播放和暂停"
            >
              {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
              {mainText}
            </button>
            <button
              className="ps-quiet"
              aria-label="回到起点重来"
              title="回到起点重来"
              onClick={() => player.reset()}
            >
              <RotateCcw size={16} />
            </button>
          </div>
          <Segment options={modes} value={mode} label="练习模式" change={(mode) => apply({ mode })} />
          <div className="ps-guide">
            <Segment options={guides} value={guide} label="五线谱提示" change={(guide) => apply({ guide })} />
          </div>
          <div className="ps-setup">
            {!listen && (
              <select
                aria-label="分手练习"
                value={hand}
                disabled={choices.length <= 1}
                onChange={(e) => {
                  apply({ hand: e.target.value as HandFilter })
                  e.target.blur()
                }}
              >
                {(['both', 'right', 'left'] as const).map((h) => (
                  <option
                    key={h}
                    disabled={h === 'both' ? choices.length < 2 : !choices.includes(h)}
                    value={h}
                  >
                    {hands[h]}
                  </option>
                ))}
              </select>
            )}
            <button
              className="ps-quiet"
              aria-label="A-B 循环"
              aria-pressed={loop}
              onClick={toggleRange}
              title="A-B 循环"
            >
              <Repeat size={17} />
            </button>
            <button
              className="ps-quiet"
              aria-label="练习设置"
              aria-expanded={drawer === 'controls'}
              onClick={() => togglePanel('controls')}
            >
              <SlidersHorizontal size={16} />
              <span>{wait ? '设置' : Math.round(speed * 100) + '%'}</span>
            </button>
          </div>
        </div>

        {drawer === 'controls' && (
          <div className="ps-settings">
            <div>
              <strong>练习范围</strong>
              <select
                aria-label="起始小节"
                value={start}
                onChange={(e) => {
                  apply({ start: +e.target.value, end: Math.max(end, +e.target.value) })
                  e.target.blur()
                }}
              >
                {options.map((n) => (
                  <option key={n} value={n}>
                    第 {n} 小节
                  </option>
                ))}
              </select>
              至
              <select
                aria-label="结束小节"
                value={end}
                onChange={(e) => {
                  apply({ end: +e.target.value })
                  e.target.blur()
                }}
              >
                {options.map((n) => (
                  <option key={n} value={n} disabled={n < start}>
                    第 {n} 小节
                  </option>
                ))}
              </select>
              <button className="ps-light" aria-pressed={loop} onClick={() => apply({ loop: !loop })}>
                <Repeat size={13} />
                循环
              </button>
            </div>
            {!wait && (
              <div>
                <strong>速度</strong>
                <input
                  aria-label="速度"
                  type="range"
                  min={0.4}
                  max={1.2}
                  step={0.05}
                  value={speed}
                  onChange={(e) => apply({ speed: +e.target.value })}
                  onPointerUp={(e) => e.currentTarget.blur()}
                />
                <b>{Math.round(song.bpm * speed)} BPM</b>
                <button className="ps-light" aria-pressed={state.click} onClick={player.toggleClick}>
                  {state.click ? <Volume2 size={14} /> : <VolumeX size={14} />}节拍器
                </button>
              </div>
            )}
            <p>
              {wait
                ? '按对再前进，单手练习时补上同步落键的伴奏音。'
                : listen
                  ? '播放选段内所有声部。'
                  : '预备拍后跟弹，单手练习时自动补齐另一声部。'}
              改变练习条件会从选段起点重来。
            </p>
          </div>
        )}

        {done && state.review && (
          <Feedback
            review={state.review}
            fullLength={song.notes.filter((n) => hand === 'both' || n.hand === hand).length}
            song={song}
            apply={apply}
            replay={retry}
            transfer={song.id === 'ode-to-joy' ? onOpenTransfer : undefined}
          />
        )}
        <div className="ps-sheet">
          <div className="ps-position">
            <div>
              <strong>第 {measure} 小节</strong>
              <span>
                {phrase}
                {loop && ' · 循环 ' + (state.rounds + 1)}
              </span>
              {seeked && <span>跳段练习</span>}
              {(limited || loop || seeked) && (
                <button onClick={() => apply({ start: 1, end: song.totalMeasures, loop: false })}>
                  恢复全曲
                </button>
              )}
            </div>
            <div className="ps-instructions">
              {state.review && loop
                ? '上遍准确率 ' + state.review.session.accuracy + '%'
                : '点谱面跳转 · ← → 切换小节'}
            </div>
          </div>
          <GrandStaff
            notes={song.notes}
            timeSignature={song.timeSignature}
            keySigSharps={song.keySigSharps}
            totalMeasures={song.totalMeasures}
            currentBeat={beat}
            activeNoteIds={new Set(activeNotes.map((n) => n.id))}
            matchedNoteIds={new Set(take.matched)}
            guideLevel={guide}
            handFilter={listen ? 'both' : hand}
            loopRange={loop || limited ? [start, end] : null}
            onSeekBeat={player.seek}
            onNoteClick={(note) => {
              player.seek(note.startBeat)
              pianoAudio.noteOn(note.midi, 0.75, 0.8)
            }}
            showSolfege={solfege}
          />
          <div className="ps-progress">
            <span style={{ width: percent + '%' }} />
          </div>
        </div>

        <div className="ps-status">
          <div className="ps-current">
            <b className="ps-caption">{status}</b>
            {state.countIn > 0 && !paused && <strong className="ps-count">{state.countIn}</strong>}
            {step && (
              <>
                <span className="ps-count-step">
                  {take.index + 1} / {take.plan.steps.length}
                </span>
                {step.chord.map((n) => (
                  <Target key={n.id} note={n} guide={guide} done={take.matched.has(n.id)} />
                ))}
                {hints.length < step.chord.length && <b>看谱找音</b>}
              </>
            )}
            {playing && !wait && !state.countIn && <span>{Math.round(song.bpm * speed)} BPM</span>}
            {!done && state.wrong.size > 0 && <b className="ps-error">再试一次</b>}
            {player.noTargets && <b>选段内没有目标音，请调整范围</b>}
            {done && listen && (
              <button className="ps-light" onClick={() => apply({ mode: 'wait' })}>
                自己试弹
              </button>
            )}
          </div>
          <div className="ps-key-tools">
            {guide === 'full' && (
              <button onClick={() => setSolfege((v) => !v)}>{solfege ? '唱名' : '音名'}</button>
            )}
            <button aria-pressed={labels} onClick={() => setLabels((v) => !v)}>
              <Keyboard size={15} />
              键位
            </button>
            <button aria-pressed={expanded} onClick={() => setExpanded((v) => !v)}>
              {expanded ? '收起音域' : '扩展音域'}
            </button>
          </div>
        </div>
        <div
          className="ps-keys"
          style={!expanded && region[1] - region[0] <= 12 ? { maxWidth: 660, margin: 'auto' } : undefined}
        >
          <PianoKeyboard
            startMidi={expanded ? Math.min(48, song.keyboardRange[0]) : region[0]}
            endMidi={expanded ? Math.max(76, song.keyboardRange[1]) : region[1]}
            pressedMidis={new Set(state.pressed)}
            wrongMidis={new Set(state.wrong)}
            targetHints={hints}
            showNoteNames={guide === 'full' ? 'all' : guide === 'landmark' ? 'c-only' : 'none'}
            showSolfege={solfege}
            showLaptopKeys={labels}
            onKeyDown={player.noteDown}
            onKeyUp={player.noteUp}
          />
        </div>
      </div>
      <footer className="ps-caption-row">
        <span>
          {midiConnectedCount ? '已连接 MIDI 电钢琴' : '点按琴键或使用电脑键盘'}
          <span className="ps-desktop"> · Shift 延音 · 空格播放或暂停</span>
        </span>
        <span>
          {guide === 'landmark'
            ? '只显示地标音，试着从相邻的线和间找音。'
            : mode === 'wait'
              ? '认准音再前进，速度由你决定。'
              : mode === 'listen'
                ? '听一听乐句的节奏和两只手的配合。'
                : '整曲熟练条件为纯谱、至少 75% 速度、准确率 90% 和准拍率 80%。'}
        </span>
      </footer>
    </section>
  )
}
