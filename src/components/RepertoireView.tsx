import React, { useMemo, useState } from 'react'
import { CheckCircle2, Music, Play, Star } from 'lucide-react'
import { REPERTOIRE } from '../data/repertoire'
import type { Song, UserProgress } from '../types/music'

interface RepertoireViewProps {
  progress: UserProgress
  onOpenSong: (songId: string) => void
  onToggleFavorite: (songId: string) => void
}

const CATEGORY_LABELS: Record<Song['category'], { label: string; color: string; bg: string }> = {
  pop: { label: '流行抒情', color: 'var(--accent-rh)', bg: 'var(--accent-rh-soft)' },
  cinematic: { label: '影视/动漫风', color: 'var(--accent-lh)', bg: 'var(--accent-lh-soft)' },
  classical: { label: '古典启蒙', color: 'var(--accent-ok)', bg: 'var(--accent-ok-soft)' },
}

export const RepertoireView: React.FC<RepertoireViewProps> = ({
  progress,
  onOpenSong,
  onToggleFavorite,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | Song['category'] | 'fav'>('all')
  const [levelFilter, setLevelFilter] = useState<'all' | 1 | 2 | 3>('all')

  const filtered = useMemo(() => {
    return REPERTOIRE.filter((s) => {
      if (catFilter === 'fav' && !progress.favoriteSongIds.includes(s.id)) return false
      if (catFilter !== 'all' && catFilter !== 'fav' && s.category !== catFilter) return false
      if (levelFilter !== 'all' && s.level !== levelFilter) return false
      return true
    })
  }, [catFilter, levelFilter, progress.favoriteSongIds])

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <div className="card-surface rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold font-serif-editorial">分级交互曲库</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            按你的偏好配比：70% 流行抒情与影视纯音 + 30% 经典好听古典启蒙，全部自带分步拆解与等待跟弹
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(
            [
              { id: 'all', label: '全部曲目' },
              { id: 'pop', label: '流行抒情' },
              { id: 'cinematic', label: '影视/动漫' },
              { id: 'classical', label: '古典启蒙' },
              { id: 'fav', label: '★ 我的收藏' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className="px-3 py-1.5 rounded-xl font-semibold border cursor-pointer"
              style={{
                borderColor: catFilter === c.id ? 'var(--accent-rh)' : 'var(--border-subtle)',
                backgroundColor: catFilter === c.id ? 'var(--accent-rh-soft)' : 'transparent',
                color: catFilter === c.id ? 'var(--accent-rh)' : 'var(--text-secondary)',
              }}
            >
              {c.label}
            </button>
          ))}

          <div className="h-5 w-px mx-1 hidden sm:block" style={{ backgroundColor: 'var(--border-subtle)' }} />

          {(['all', 1, 2, 3] as const).map((lv) => (
            <button
              key={String(lv)}
              type="button"
              onClick={() => setLevelFilter(lv)}
              className="px-2.5 py-1.5 rounded-xl font-semibold border cursor-pointer"
              style={{
                borderColor: levelFilter === lv ? 'var(--accent-lh)' : 'var(--border-subtle)',
                backgroundColor: levelFilter === lv ? 'var(--accent-lh-soft)' : 'transparent',
                color: levelFilter === lv ? 'var(--accent-lh)' : 'var(--text-secondary)',
              }}
            >
              {lv === 'all' ? '全难度' : `Lv.${lv}`}
            </button>
          ))}
        </div>
      </div>

      {/* Song Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((song) => {
          const cat = CATEGORY_LABELS[song.category]
          const stat = progress.songStats[song.id]
          const isFav = progress.favoriteSongIds.includes(song.id)
          const isActive = progress.activeSongId === song.id

          return (
            <div
              key={song.id}
              className="card-surface rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
              style={{
                borderColor: isActive ? 'var(--accent-rh)' : 'var(--border-subtle)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                      style={{ backgroundColor: cat.bg, color: cat.color }}
                    >
                      {cat.label}
                    </span>
                    <span
                      className="text-[11px] font-bold px-2 py-0.5 rounded-md"
                      style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
                    >
                      Lv.{song.level}
                    </span>
                    <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      {song.keySignature} · {song.timeSignature[0]}/{song.timeSignature[1]} · {song.bpm} BPM
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="收藏曲目"
                    onClick={() => onToggleFavorite(song.id)}
                    className="p-1.5 rounded-lg cursor-pointer"
                    style={{ color: isFav ? '#e59f1f' : 'var(--text-muted)' }}
                  >
                    <Star className="w-4 h-4" fill={isFav ? '#e59f1f' : 'none'} />
                  </button>
                </div>

                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    {song.title}
                    {stat?.mastered && (
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-ok)' }} />
                    )}
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {song.subtitle}
                  </p>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {song.description}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {song.skills.map((sk) => (
                    <span
                      key={sk}
                      className="text-[11px] px-2 py-0.5 rounded-md"
                      style={{ backgroundColor: 'var(--bg-surface-soft)', color: 'var(--text-secondary)' }}
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {stat ? (
                    <span>
                      最佳准确率 <strong style={{ color: 'var(--accent-ok)' }}>{stat.bestAccuracy}%</strong> · 已练 {stat.sessions} 次
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Music className="w-3.5 h-3.5" /> 尚未开始练习
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenSong(song.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--accent-rh)' }}
                >
                  <Play className="w-3.5 h-3.5" />
                  进入工作台练琴
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {filtered.length === 0 && (
        <div className="card-surface rounded-2xl p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          当前筛选条件下没有曲目，切换筛选条件看看全部内置曲库吧。
        </div>
      )}
    </div>
  )
}
