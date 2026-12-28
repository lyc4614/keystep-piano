import { useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react'
import type { DrillTab, UserProgress } from '../types/music'
import { rate, titleOf } from '../lib/plan'
import { periodReview, reviewIntervals, type ReviewState } from '../lib/retention'
import './progress-review.css'

interface Props {
  progress: UserProgress
  onOpenLesson: (id: string) => void
  onOpenDrill: (id: DrillTab) => void
}
const labels: Record<ReviewState, string> = {
  read: '自评完成',
  retry: '待重练',
  supported: '提示通过',
  independent: '独立过关',
  retained: '隔天保持',
}
function duration(seconds: number) {
  if (!seconds) return '未计时'
  const minutes = Math.floor(seconds / 60)
  return (minutes ? minutes + ' 分' : '') + (seconds % 60 ? ' ' + (seconds % 60) + ' 秒' : '')
}
function when(n: number) {
  if (n < 0) return '已过 ' + -n + ' 天'
  if (n === 0) return '今天复测'
  return n === 1 ? '明天复测' : n + ' 天后复测'
}

type Summary = ReturnType<typeof periodReview>['current']
function Metrics({
  span,
  current,
  previous,
  withSong,
}: {
  span: number
  current: Summary
  previous: Summary
  withSong: boolean
}) {
  const periods = [current, previous]
  const rows: [string, (period: Summary) => string][] = [
    ['练习天数', (p) => (p.days ? p.days + ' 天' : '—')],
    ['已计时', (p) => (p.seconds ? duration(p.seconds) : '—')],
    ['隔天独立通过', (p) => (p.recalls ? p.retained + ' / ' + p.recalls + ' 次' : '—')],
    ['新谱首读', (p) => (p.phrases ? rate(p.sight, 8 * p.phrases) + ' · ' + p.phrases + ' 句' : '—')],
  ]
  if (withSong)
    rows.push(
      ['整曲准确率', (p) => (p.takes ? rate(p.hits, p.attempts) + ' · ' + p.takes + ' 遍' : '—')],
      ['整曲准拍率', (p) => rate(p.onTime, p.timedTargets)]
    )
  return (
    <table className="pr-table" aria-label="两段等长周期的学习记录">
      <thead>
        <tr>
          <th scope="col">项目</th>
          <th scope="col">近 {span} 天</th>
          <th scope="col">前 {span} 天</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, show]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            {periods.map((p, i) => (
              <td key={i}>{show(p)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ProgressReview({ progress, onOpenLesson, onOpenDrill }: Props) {
  const [span, setSpan] = useState<7 | 28>(7)
  const { lessons, song, current, previous } = periodReview(progress, span)
  const next = lessons[0]
  const due = lessons.filter((l) => l.untilDue != null && l.untilDue <= 0)
  const timely = next?.untilDue
  const held = lessons.filter((l) => l.state === 'retained').length
  const independent = lessons.filter((l) => l.state === 'independent').length + held
  const exercise: DrillTab =
    current.timedTargets &&
    current.hits >= current.attempts * 0.9 &&
    current.onTime < current.timedTargets * 0.8
      ? 'rhythm'
      : current.phrases && current.sight < current.phrases * 6
        ? 'sight'
        : 'transfer'
  const task = {
    rhythm: ['音基本弹对了。先拍稳节奏，再合上旋律。', '跟拍练节奏'],
    sight: ['首读平均每句弹对不到 6 个音。先复习单音，再试一条新谱。', '复习单音'],
    transfer: [
      current.phrases ? '再读一条没练过的旋律，检查能否稳定认音。' : '试读一条陌生乐句，留下一次首读成绩。',
      '试读一条新谱',
    ],
  }[exercise]
  const hands = { right: '右手', left: '左手', both: '双手' }
  const guide = { full: '全提示', landmark: '地标', pure: '纯谱' }
  const maxSeconds = Math.max(...current.chart.map((d) => d.seconds), 60)
  // Keep a first visit focused on the introductory phrase and the lesson plan.
  if (
    !next &&
    !current.days &&
    !previous.days &&
    !progress.history.length &&
    !progress.transfers.length &&
    !Object.keys(progress.dailyChecklistByDate).length &&
    !Object.keys(progress.dailySeconds).length &&
    !Object.keys(progress.dailyMinutesByDate).length
  )
    return null
  return (
    <section className="ks-card pr-review" aria-label="学习变化与隔天复习">
      <div className="line-title">
        <h2>学习变化</h2>
        <div className="pick-min" role="group" aria-label="统计周期">
          {([7, 28] as const).map((n) => (
            <button type="button" key={n} aria-pressed={n === span} onClick={() => setSpan(n)}>
              近 {n} 天
            </button>
          ))}
        </div>
      </div>
      <div className="pr-overview">
        <div className="pr-calendar">
          <div className="pr-days">
            <strong>练习 {current.days} 天</strong>
            <span>{duration(current.seconds)}</span>
          </div>
          <div
            className="pr-bars"
            role="img"
            aria-label={
              '从左到右为近 ' + span + ' 天的练习时长，共练习 ' + current.days + ' 天，圆点表示未计时'
            }
          >
            {current.chart.map(({ key, seconds, active }) => (
              <span key={key} title={key + ' · ' + (active ? duration(seconds) : '无记录')}>
                <i
                  className={seconds ? 'active' : active ? 'untimed' : ''}
                  style={seconds ? { height: (100 * seconds) / maxSeconds + '%' } : undefined}
                />
              </span>
            ))}
          </div>
          <div className="pr-range">
            <span>{current.chart[0].key.slice(5).replace('-', ' 月 ')} 日</span>
            {current.chart.some((d) => d.active && !d.seconds) && <span>圆点为未计时练习</span>}
            <span>今天</span>
          </div>
        </div>
        <div className="pr-focus">
          <div>
            <strong>
              {due.length
                ? '今日待复测 ' + due.length + ' 课'
                : next && timely != null
                  ? when(timely)
                  : next
                    ? '试一次课后挑战'
                    : '隔天还能独立完成吗？'}
            </strong>
            <span>{next ? next.title : '完成一次课后挑战，明天再来试一遍。'}</span>
            {next && (
              <small>
                {labels[next.state]}
                {next.latest ? ' · 最近一次 ' + next.latest.correct + '/' + next.latest.total : ''}
              </small>
            )}
          </div>
          {next && (
            <button className="pr-action" type="button" onClick={() => onOpenLesson(next.lessonId)}>
              {due.length
                ? '去复测'
                : next.state === 'read'
                  ? '去挑战'
                  : next.state === 'retry'
                    ? '再练一次'
                    : '再测一次'}{' '}
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
      <details className="pr-more">
        <summary>
          <span>
            {next ? '独立过关 ' + independent + ' 课，含隔天保持 ' + held + ' 课' : '查看首读与整曲表现'}
          </span>
          <span>
            周期对比 <ChevronDown size={15} />
          </span>
        </summary>
        <div className="pr-body">
          <div>
            <Metrics current={current} previous={previous} span={span} withSong={!!song} />
            {song ? (
              <p>
                《{titleOf(song.songId)}》 · {hands[song.hand]} · {guide[song.guide]} ·{' '}
                {Math.round(song.speed * 100)}% 速度。只取相同条件下每天首次整曲跟拍。
              </p>
            ) : (
              <p>完整跟拍一首曲子，便可在这里查看整曲准确率与准拍率。</p>
            )}
            <p>新谱首读只统计八音视奏的新乐句。以上按已保存的记录计算，横线表示没有对应数据。</p>
            <p className="pr-tip">{task[0]}</p>
            <button type="button" className="pr-action" onClick={() => onOpenDrill(exercise)}>
              {task[1]} <ArrowRight size={15} />
            </button>
          </div>
          <div>
            <h3>课后复测</h3>
            <p>
              独立过关后，依次间隔 {reviewIntervals.join('、')}{' '}
              天复测。到期后当天第一次就独立通过，才算隔天保持。看过提示或答错，明天再试。
            </p>
            {lessons.length > 0 && (
              <p>每课显示当前状态。提前重测或当天重练可以独立过关，不能提前延长复测间隔。</p>
            )}
            <div className="pr-queue">
              {lessons.map((lesson) => (
                <button key={lesson.lessonId} type="button" onClick={() => onOpenLesson(lesson.lessonId)}>
                  <span>{lesson.title}</span>
                  <span className={lesson.untilDue != null && lesson.untilDue <= 0 ? 'due' : ''}>
                    {labels[lesson.state]}
                    <small>{lesson.untilDue == null ? '尚未挑战' : when(lesson.untilDue)}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </details>
    </section>
  )
}
