import { useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  CirclePlay,
  Download,
  Flame,
  Headphones,
  ListMusic,
  Music2,
  Pause,
  Piano,
  Play,
  Plus,
  RotateCcw,
  Square,
  Timer,
  Upload,
  Waves,
} from 'lucide-react'
import type { DrillTab, PracticePreset, UserProgress } from '../types/music'
import { getTodayKey } from '../lib/musicTheory'
import { exportBackup } from '../lib/backup'
import type { Status } from '../lib/cloudProgress'
import { ALL_LESSONS, CURRICULUM } from '../data/curriculum'
import { REPERTOIRE } from '../data/repertoire'
import { blankDay, getStreakDays, parseProgress, recentDays } from '../lib/storage'
import { clock, makePlan, rate, retryPreset, titleOf } from '../lib/plan'
import { ConcertArt } from './ConcertArt'
import { ProgressReview } from './ProgressReview'
import { usePreview } from './usePreview'
import './dashboard.css'

interface Props {
  progress: UserProgress
  cloudStatus?: Status
  running: boolean
  elapsed: number
  toggleTimer: () => void
  addMinutes: () => void
  onGoal: (n: UserProgress['goal']) => void
  onOpenSong: (id: string, preset?: PracticePreset) => void
  onOpenLesson: (id: string | null, assessment?: boolean) => void
  onOpenDrill: (id: DrillTab) => void
  onLibrary: () => void
  onRestore: (p: UserProgress) => string | undefined
  onReset: () => void
}

function Records({ progress: p, onReset, onRestore, cloudStatus }: Props) {
  const file = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState('')
  async function restore(f: File) {
    try {
      if (f.size > 3_000_000) throw new Error()
      const data = parseProgress(await f.text())
      if (
        window.confirm(
          '备份中有 ' +
            data.completedLessonIds.length +
            ' 节已完成课程。' +
            (cloudStatus
              ? '合并到当前账号？同一天练习时长取较大值，合并后会同步到其他设备。'
              : '用这份备份替换当前记录？')
        )
      ) {
        const error = onRestore(data)
        setNotice(error ?? (cloudStatus ? '已合并备份' : '已恢复学习记录'))
      }
    } catch {
      setNotice('文件无效，请选择拾键导出的 JSON 备份。原记录未改动。')
    }
  }
  return (
    <footer className="ks-records">
      <span role="status">
        {cloudStatus
          ? [notice, '云端进度 · ' + cloudStatus].filter(Boolean).join('　')
          : notice || '学习记录仅保存在此浏览器，换设备前请导出备份。'}
      </span>
      <button onClick={() => exportBackup(p)}>
        <Download size={14} />
        导出备份
      </button>
      <input
        ref={file}
        type="file"
        hidden
        accept="application/json,.json"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void restore(f)
          e.target.value = ''
        }}
      />
      <button
        disabled={!!cloudStatus && cloudStatus !== '已同步'}
        title={cloudStatus && cloudStatus !== '已同步' ? '请等当前记录完成同步，再合并备份' : undefined}
        onClick={() => file.current?.click()}
      >
        <Upload size={14} />
        {cloudStatus ? '合并备份' : '恢复备份'}
      </button>
      {!cloudStatus && (
        <button
          onClick={() => {
            if (window.confirm('清空本浏览器中的学习记录？请先导出备份。')) {
              onReset()
              setNotice('已重置进度')
            }
          }}
        >
          <RotateCcw size={13} />
          重置
        </button>
      )}
    </footer>
  )
}

function Goal({ progress: p, elapsed, running, toggleTimer, addMinutes, onGoal }: Props) {
  const days = recentDays(p, 7),
    seconds = days[6].seconds
  const pct = Math.min(100, (seconds * 100) / (p.goal * 60))
  const streak = getStreakDays(p)
  return (
    <section className="ks-card ks-goal">
      <div className="line-title">
        <h2>今日目标</h2>
        <div className="pick-min" aria-label="每日分钟数">
          {([5, 15, 30] as const).map((n) => (
            <button key={n} aria-pressed={n === p.goal} onClick={() => onGoal(n)}>
              {n} 分
            </button>
          ))}
        </div>
      </div>
      <div className="goal-value">
        <strong>{seconds > 0 ? clock(seconds) : 0}</strong>
        <span>/ {p.goal} 分钟</span>
        <span className="streak">
          <Flame size={16} />
          连续 {streak} 天
        </span>
      </div>
      <div className="ks-meter" role="progressbar" aria-label="今日目标进度" aria-valuenow={Math.round(pct)}>
        <span style={{ width: pct + '%' }} />
      </div>
      <div className="ks-week">
        {days.map(({ day, key, seconds: s }, i) => (
          <div key={key} title={key + ' · ' + clock(s)} className={i === 6 ? 'today' : ''}>
            <b>{i === 6 ? '今' : '日一二三四五六'[day.getDay()]}</b>
            <span className={s >= 60 * p.goal ? 'done' : s ? 'partial' : ''}>
              {s >= 60 * p.goal ? <Check size={14} /> : day.getDate()}
            </span>
          </div>
        ))}
      </div>
      <div className="timer-actions">
        <button onClick={toggleTimer} title="手动计时期间，演奏时间不会重复累加">
          {running ? <Pause size={16} /> : <Timer size={16} />}
          {running ? '暂停' : elapsed ? '继续计时' : '开始计时'}
          {elapsed > 0 ? ' ' + clock(elapsed) : ''}
        </button>
        <button onClick={addMinutes} title="记录 5 分钟线下练习">
          <Plus size={15} />5 分钟
        </button>
      </div>
    </section>
  )
}

export function DashboardView(props: Props) {
  const { progress: p, onOpenSong, onOpenDrill, onOpenLesson } = props
  const { playing, toggle } = usePreview()
  const {
    song,
    weak,
    lesson,
    review,
    minutes,
    drill,
    warmup,
    detail,
    preset,
    beginner,
    challenge,
    mastered,
  } = makePlan(p)
  const [d] = useState(() => new Date())
  const day = p.dailyChecklistByDate[getTodayKey()] ?? blankDay
  const stage = CURRICULUM.find((s) => s.id === lesson?.stageId)
  const prompt = beginner
    ? '右手五指，试弹开头的 8 个音。'
    : weak.length
      ? '第 ' + weak[0].weakMeasure + ' 小节 · ' + (weak[0].weakReason || '复习这一段')
      : challenge
        ? '试试跟着节拍弹完整首，逐步减少提示。'
        : song.subtitle
  const task = beginner
    ? '试弹前两小节'
    : weak.length
      ? '复习薄弱小节'
      : challenge
        ? '开始节拍练习'
        : '继续练习'
  const start = () => onOpenSong(song.id, preset)
  const first = titleOf(song.id)
  const sight = p.sightReadingStats
  const latest = p.transfers[0]
  const next = p.history[0]
  const steps = [
    { label: warmup, info: detail, icon: Waves, action: () => onOpenDrill(drill), checked: day.drill },
    {
      label: first + ' · ' + (beginner ? '右手旋律' : task),
      info: beginner ? '在键盘上按 E E R T，或直接点亮起的琴键' : prompt,
      icon: Piano,
      action: start,
      checked: day.song,
    },
    {
      label: review ? '复测 · ' + lesson?.title : lesson?.title || '自由复习',
      info: review
        ? review.reason
        : lesson
          ? '第 ' + (ALL_LESSONS.indexOf(lesson) + 1) + ' 课 · ' + stage?.title
          : '回顾五个阶段的练习要点',
      icon: BookOpen,
      action: () => onOpenLesson(lesson?.id || null, !!review),
      checked: day.lesson,
    },
  ]
  return (
    <div className="ks-home">
      <div className="home-heading">
        <h1>今日练琴</h1>
        <span>
          <CalendarDays size={15} />
          {d.getMonth() + 1} 月 {d.getDate()} 日　星期{'日一二三四五六'[d.getDay()]}
        </span>
      </div>
      <div className="home-grid">
        <section className="ks-hero">
          <ConcertArt />
          <div className="hero-copy">
            <div className="hero-lead">
              <Music2 size={16} />
              {beginner ? '第一首练习曲' : weak.length ? '重点复习' : '继续上次练习'}
            </div>
            <h2>{first}</h2>
            <div className="hero-meta">
              {song.keySignature}
              <i />
              {song.timeSignature.join('/')} 拍<i />
              {song.bpm} BPM
            </div>
            <p>{prompt}</p>
            <div className="hero-actions">
              <button onClick={start}>
                <Play size={15} fill="currentColor" />
                {task}
              </button>
              <button
                aria-label={playing ? '停止试听' : '试听乐句'}
                onClick={() => toggle(song, preset.start, preset.end)}
              >
                {playing ? <Square size={15} fill="currentColor" /> : <Headphones size={17} />}
                {playing ? '停止' : '试听'}
              </button>
            </div>
          </div>
        </section>
        <Goal {...props} />
        <section className="ks-card ks-route">
          <div className="line-title">
            <h2>练习计划</h2>
            <span>{steps.filter((s) => s.checked).length} / 3 项已练习</span>
          </div>
          <div className="ks-steps">
            {steps.map(({ label, info, icon: Icon, action, checked }, i) => (
              <button key={i} onClick={action} className={'ks-step step-' + i}>
                <span className="step-icon">{checked ? <Check size={20} /> : <Icon size={21} />}</span>
                <span>
                  <strong>{label}</strong>
                  <small>{info}</small>
                </span>
                <em>{minutes[i]} 分钟</em>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        </section>
        <section className="ks-card ks-insight">
          <div className="line-title">
            <h2>{weak.length ? '薄弱小节' : '学习进度'}</h2>
            <button onClick={() => onOpenLesson(null)}>
              课程路线 <ArrowUpRight size={14} />
            </button>
          </div>
          {weak.length > 0 ? (
            <div className="ks-weak">
              {weak.slice(0, 3).map((w, i) => (
                <button key={i} onClick={() => onOpenSong(w.songId, retryPreset(w))}>
                  <span>
                    <strong>
                      {titleOf(w.songId)} · 第 {w.weakMeasure} 小节
                    </strong>
                    <small>{w.weakReason}</small>
                  </span>
                  <CirclePlay size={19} />
                </button>
              ))}
            </div>
          ) : (
            <div className="ks-journey">
              <div className="ks-track-label">
                <span>已完成课程</span>
                <strong>
                  {p.completedLessonIds.length} / {ALL_LESSONS.length} 课
                </strong>
              </div>
              <div className="ks-segments">
                {ALL_LESSONS.map((l) => (
                  <i className={p.completedLessonIds.includes(l.id) ? 'filled' : ''} key={l.id} />
                ))}
              </div>
              <p>{stage ? stage.title : '已完成全部课程'}</p>
              <div className="ks-summary">
                <span>
                  识谱正确率<b>{rate(sight.correct, sight.total)}</b>
                </span>
                <span>
                  视奏首击<b>{latest ? latest.correct + '/' + latest.total : '—'}</b>
                </span>
                <span>
                  熟练曲目
                  <b>
                    {mastered}/{REPERTOIRE.length}
                  </b>
                </span>
              </div>
            </div>
          )}
          <button className="ks-linkline" onClick={() => onOpenDrill('transfer')}>
            <ListMusic size={17} />
            挑战一条陌生乐句
            <ArrowRight size={15} />
          </button>
        </section>
      </div>
      <ProgressReview progress={p} onOpenLesson={(id) => onOpenLesson(id, true)} onOpenDrill={onOpenDrill} />
      {next && (
        <section className="ks-card recent-list">
          <div className="line-title">
            <h2>练习回顾</h2>
            <button onClick={props.onLibrary}>
              前往曲库 <ArrowRight size={15} />
            </button>
          </div>
          {p.history.slice(0, 4).map((item, i) => (
            <button
              key={i}
              onClick={() =>
                onOpenSong(
                  item.songId,
                  item.weakMeasure
                    ? retryPreset(item)
                    : { mode: item.mode, guide: item.guide, hand: item.hand, speed: item.speed }
                )
              }
            >
              <span>
                {titleOf(item.songId)}
                <small>
                  {item.fullSong
                    ? '整曲'
                    : item.hand === 'both'
                      ? '片段'
                      : item.hand === 'left'
                        ? '左手'
                        : '右手'}{' '}
                  · {item.mode === 'wait' ? '等待跟弹' : '节拍 ' + Math.round(item.speed * 100) + '%'} ·{' '}
                  {item.guide === 'pure' ? '纯谱' : item.guide === 'landmark' ? '地标' : '全提示'}
                </small>
              </span>
              <span>
                {item.correct}/{item.target} 音 · {item.accuracy}%
              </span>
              <time>{new Date(item.at).toLocaleDateString('zh-CN')}</time>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      )}
      <Records {...props} />
    </div>
  )
}
