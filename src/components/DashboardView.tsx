import React, { useMemo } from 'react'
import {
  ArrowRight,
  BookOpen,
  Cable,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import { ALL_LESSONS, CURRICULUM } from '../data/curriculum'
import { REPERTOIRE, getSongById } from '../data/repertoire'
import type { DrillTab, UserProgress } from '../types/music'
import { getTodayKey } from '../lib/musicTheory'
import { getStreakDays, getTodayChecklist } from '../lib/storage'

interface DashboardViewProps {
  progress: UserProgress
  timerRunning: boolean
  timerSeconds: number
  onToggleTimer: () => void
  onAddManualMinutes: (mins: number) => void
  onOpenLesson: (lessonId: string) => void
  onOpenSong: (songId: string) => void
  onOpenDrill: (drill: DrillTab) => void
  onOpenMidiModal: () => void
  onDismissIntroBanner: () => void
  onExportProgress: () => void
  onResetProgress: () => void
  midiConnectedCount: number
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  progress,
  timerRunning,
  timerSeconds,
  onToggleTimer,
  onAddManualMinutes,
  onOpenLesson,
  onOpenSong,
  onOpenDrill,
  onOpenMidiModal,
  onDismissIntroBanner,
  onExportProgress,
  onResetProgress,
  midiConnectedCount,
}) => {
  const todayKey = getTodayKey()
  const todayMinutes = progress.dailyMinutesByDate[todayKey] || 0
  const streakDays = getStreakDays(progress.dailyMinutesByDate)
  const checklist = getTodayChecklist(progress)

  const nextLesson = useMemo(() => {
    return (
      ALL_LESSONS.find((l) => !progress.completedLessonIds.includes(l.id)) ||
      ALL_LESSONS[ALL_LESSONS.length - 1]
    )
  }, [progress.completedLessonIds])

  const nextLessonStage = CURRICULUM.find((s) => s.id === nextLesson.stageId)!
  const activeSong = getSongById(progress.activeSongId)

  // Compute 5-dimension skill metrics transparently
  const lessonPct = Math.round(
    (progress.completedLessonIds.length / Math.max(1, ALL_LESSONS.length)) * 100
  )
  const sightPct =
    progress.sightReadingStats.total > 0
      ? Math.round(
          (progress.sightReadingStats.correct / progress.sightReadingStats.total) * 100
        )
      : 0
  const rhythmVals = Object.values(progress.rhythmBestScores)
  const rhythmPct =
    rhythmVals.length > 0
      ? Math.round(rhythmVals.reduce((a, b) => a + b, 0) / rhythmVals.length)
      : 0
  const masteredSongsCount = Object.values(progress.songStats).filter((s) => s.mastered).length
  const songPct = Math.round((masteredSongsCount / REPERTOIRE.length) * 100)
  const chordPct =
    progress.chordQuizStats.total > 0
      ? Math.round((progress.chordQuizStats.correct / progress.chordQuizStats.total) * 100)
      : 0

  const skills = [
    { label: '系统微课与手型理论', value: lessonPct, detail: `${progress.completedLessonIds.length}/${ALL_LESSONS.length} 课`, color: 'var(--accent-rh)' },
    { label: '五线谱识谱准确率', value: sightPct, detail: progress.sightReadingStats.total > 0 ? `已刷 ${progress.sightReadingStats.total} 题` : '待开启', color: 'var(--accent-ok)' },
    { label: '节奏稳拍能力', value: rhythmPct, detail: rhythmVals.length > 0 ? `已测 ${rhythmVals.length}/4 关` : '待开启', color: 'var(--accent-lh)' },
    { label: '曲目掌握进度', value: songPct, detail: `熟练 ${masteredSongsCount}/${REPERTOIRE.length} 首`, color: '#7c3aed' },
    { label: '流行和弦听音辨色', value: chordPct, detail: progress.chordQuizStats.total > 0 ? `已练 ${progress.chordQuizStats.total} 题` : '待开启', color: '#0f766e' },
  ]

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  return (
    <div className="space-y-6">
      {/* Warm Beginner Welcome Banner */}
      {!progress.hideIntroBanner && (
        <div
          className="card-surface rounded-2xl p-5 sm:p-6 relative overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, var(--accent-rh-soft) 0%, var(--bg-surface) 58%, var(--accent-lh-soft) 100%)',
          }}
        >
          <button
            type="button"
            aria-label="关闭欢迎提示"
            onClick={onDismissIntroBanner}
            className="absolute top-4 right-4 p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>

          <div className="max-w-3xl space-y-2.5 pr-6">
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent-rh)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              专为「纯零基础 · 认真学五线谱 · 偏爱流行」定制
            </div>
            <h1 className="text-xl sm:text-2xl font-bold font-serif-editorial">
              哪怕电钢琴还没到货，今天就能弹下你的第一段旋律
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              不用死背枯燥口诀：先花 5 分钟按「Stage 0」认清 88 键和指法，用笔记本键盘（<code className="font-mono font-semibold">Q–P</code> 右手 / <code className="font-mono font-semibold">Z–M</code> 左手）就能直接开启五线谱跟弹。等你的电钢琴买回来，插一根 USB 线即可无缝升级为实时判音陪练。
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenLesson('s0-l1')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--accent-rh)' }}
              >
                从第 1 课开始（Stage 0）
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenSong('ode-to-joy')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border cursor-pointer"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <Play className="w-4 h-4" style={{ color: 'var(--accent-lh)' }} />
                直接试弹《欢乐颂》
              </button>
              <button
                type="button"
                onClick={onOpenMidiModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Cable className="w-3.5 h-3.5" />
                {midiConnectedCount > 0 ? '电钢琴已连接' : '查看电钢 MIDI / 键盘映射'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Metrics + Practice Timer Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Daily Timer */}
        <div className="md:col-span-5 card-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Clock className="w-4 h-4" style={{ color: 'var(--accent-rh)' }} />
              今日练琴计时器
            </div>
            <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              目标 20 分钟/天
            </span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-3xl font-bold font-mono tracking-tight">
                {formatTimer(timerSeconds)}
              </div>
              <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                今日累计已练 <strong style={{ color: 'var(--accent-rh)' }}>{todayMinutes}</strong> 分钟
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTimer}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: timerRunning ? 'var(--accent-lh)' : 'var(--accent-rh)' }}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {timerRunning ? '暂停计时' : '开始练琴'}
              </button>
              <button
                type="button"
                onClick={() => onAddManualMinutes(5)}
                className="px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-soft)' }}
                title="线下在琴上练了 5 分钟？手动记一笔"
              >
                +5分
              </button>
            </div>
          </div>
        </div>

        {/* Quick Stats Cards */}
        <div className="md:col-span-7 grid grid-cols-3 gap-3 sm:gap-4">
          <div className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              <Flame className="w-4 h-4" style={{ color: 'var(--accent-lh)' }} />
              连续练琴
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono">
                {streakDays}
                <span className="text-xs font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
                  天
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                每天 15 分钟胜过周末突击
              </p>
            </div>
          </div>

          <div className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-rh)' }} />
              路线进度
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono">
                {progress.completedLessonIds.length}
                <span className="text-xs font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
                  / {ALL_LESSONS.length} 课
                </span>
              </div>
              <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                当前：{nextLessonStage.code}
              </p>
            </div>
          </div>

          <div className="card-surface rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              <Music className="w-4 h-4" style={{ color: 'var(--accent-ok)' }} />
              识谱最佳连击
            </div>
            <div>
              <div className="text-2xl sm:text-3xl font-bold font-mono">
                {progress.sightReadingStats.bestStreak}
                <span className="text-xs font-normal ml-1" style={{ color: 'var(--text-muted)' }}>
                  连对
                </span>
              </div>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                准确率 {sightPct}%
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Today's 25-Minute Structured Practice Plan */}
      <div className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold font-serif-editorial flex items-center gap-2">
              <Target className="w-4 h-4" style={{ color: 'var(--accent-rh)' }} />
              今日推荐 25 分钟科学练习单
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              治好“打开琴盖不知道练啥”——按这 3 步顺序练完，识谱、手型和曲目同步推进
            </p>
          </div>
          <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
            今日已完成 {[checklist.drill, checklist.lesson, checklist.song].filter(Boolean).length} / 3 项
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Task 1: Sight-reading warmup */}
          <div
            className="rounded-2xl p-4 border flex flex-col justify-between gap-3"
            style={{
              backgroundColor: checklist.drill ? 'var(--accent-ok-soft)' : 'var(--bg-surface-soft)',
              borderColor: checklist.drill ? 'var(--accent-ok)' : 'var(--border-subtle)',
            }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: checklist.drill ? 'var(--accent-ok)' : 'var(--accent-rh)' }}>
                  Step 1 · 5 分钟热身
                </span>
                {checklist.drill && <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-ok)' }} />}
              </div>
              <div className="text-sm font-bold">五线谱识谱闪电战</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                用“地标识谱法”刷 10–15 道音符反应题，唤醒大脑对高/低音谱号的条件反射。
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenDrill('sight')}
              className="w-full py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              去刷识谱题 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Task 2: Next Lesson */}
          <div
            className="rounded-2xl p-4 border flex flex-col justify-between gap-3"
            style={{
              backgroundColor: checklist.lesson ? 'var(--accent-ok-soft)' : 'var(--bg-surface-soft)',
              borderColor: checklist.lesson ? 'var(--accent-ok)' : 'var(--border-subtle)',
            }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: checklist.lesson ? 'var(--accent-ok)' : 'var(--accent-lh)' }}>
                  Step 2 · 10 分钟主线课
                </span>
                {checklist.lesson && <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-ok)' }} />}
              </div>
              <div className="text-sm font-bold truncate">
                {nextLessonStage.code}：{nextLesson.title}
              </div>
              <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                {nextLesson.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenLesson(nextLesson.id)}
              className="w-full py-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
            >
              继续本节微课 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Task 3: Active Song */}
          <div
            className="rounded-2xl p-4 border flex flex-col justify-between gap-3"
            style={{
              backgroundColor: checklist.song ? 'var(--accent-ok-soft)' : 'var(--bg-surface-soft)',
              borderColor: checklist.song ? 'var(--accent-ok)' : 'var(--border-subtle)',
            }}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: checklist.song ? 'var(--accent-ok)' : 'var(--accent-ok)' }}>
                  Step 3 · 10 分钟曲目实弹
                </span>
                {checklist.song && <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-ok)' }} />}
              </div>
              <div className="text-sm font-bold truncate">{activeSong.title}</div>
              <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                {activeSong.subtitle} · 推荐用“等待跟弹 + 75% 速度”先打通难点小节。
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenSong(activeSong.id)}
              className="w-full py-2 rounded-xl text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--accent-rh)' }}
            >
              <Play className="w-3.5 h-3.5" /> 进入工作台跟弹
            </button>
          </div>
        </div>
      </div>

      {/* 5-Dimension Growth Overview + Stage Quick Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 card-surface rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold">五维钢琴能力成长</h3>
          <div className="space-y-3.5">
            {skills.map((s) => (
              <div key={s.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{s.label}</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {s.detail} · <strong style={{ color: 'var(--text-primary)' }}>{s.value}%</strong>
                  </span>
                </div>
                <div
                  className="h-2 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-surface-soft)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(4, s.value)}%`, backgroundColor: s.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 card-surface rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold">五阶段自学总览</h3>
            <button
              type="button"
              onClick={() => onOpenLesson(nextLesson.id)}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--accent-rh)' }}
            >
              查看完整路线 →
            </button>
          </div>

          <div className="space-y-2">
            {CURRICULUM.map((stage) => {
              const done = stage.lessons.filter((l) =>
                progress.completedLessonIds.includes(l.id)
              ).length
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => onOpenLesson(stage.lessons[0].id)}
                  className="w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-all hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface-soft)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: stage.accent }}
                      >
                        {stage.code}
                      </span>
                      <span className="text-xs sm:text-sm font-bold truncate">{stage.title}</span>
                    </div>
                    <p className="text-[11px] mt-1 truncate" style={{ color: 'var(--text-muted)' }}>
                      {stage.outcome}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold shrink-0" style={{ color: 'var(--text-secondary)' }}>
                    {done}/{stage.lessons.length}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Footer Data Safety Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>学习进度自动保存在本机浏览器中，无需注册账号。</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExportProgress}
            className="inline-flex items-center gap-1 hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> 导出学习记录备份
          </button>
          <button
            type="button"
            onClick={onResetProgress}
            className="inline-flex items-center gap-1 hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> 重置进度
          </button>
        </div>
      </div>
    </div>
  )
}
