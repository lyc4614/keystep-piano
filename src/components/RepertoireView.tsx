import { useState } from 'react'
import { ArrowRight, CheckCircle2, Heart, Play, Search, Square } from 'lucide-react'
import { REPERTOIRE } from '../data/repertoire'
import { titleOf, retryPreset, weakSpots } from '../lib/plan'
import { getLaptopKeyForMidi } from '../lib/musicTheory'
import type { PracticePreset, Song, UserProgress } from '../types/music'
import { usePreview } from './usePreview'
import { ConcertArt } from './ConcertArt'
import './library.css'

interface Props {
  progress: UserProgress
  onOpenSong: (id: string, preset?: PracticePreset) => void
  onToggleFavorite: (id: string) => void
}

const categories = { all: '全部曲目', pop: '流行', classical: '古典', cinematic: '影视风格', fav: '我的收藏' }
type Filter = keyof typeof categories

function stages(song: Song): { label: string; preset: PracticePreset }[] {
  const twoHands = song.notes.some((n) => n.hand === 'left')
  return [
    {
      label: twoHands ? '右手旋律' : '前两小节',
      preset: { mode: 'wait', guide: 'full', hand: 'right', end: twoHands ? song.totalMeasures : 2 },
    },
    ...(twoHands
      ? [{ label: '左手伴奏', preset: { mode: 'wait', hand: 'left', guide: 'full' } as const }]
      : []),
    { label: twoHands ? '双手合练' : '地标识谱', preset: { mode: 'wait', hand: 'both', guide: 'landmark' } },
    { label: '节拍挑战', preset: { mode: 'playalong', speed: 0.75, guide: 'pure' } },
  ]
}

export function RepertoireView({ progress: p, onOpenSong, onToggleFavorite }: Props) {
  const [category, setCategory] = useState<Filter>('all')
  const [level, setLevel] = useState(0)
  const [term, setTerm] = useState('')
  const { playing, toggle } = usePreview()
  const weak = weakSpots(p.history)
  const songs = REPERTOIRE.filter(
    (s) =>
      (category === 'all' ||
        (category === 'fav' ? p.favoriteSongIds.includes(s.id) : category === s.category)) &&
      (!level || level === s.level) &&
      [s.title, s.subtitle, ...s.skills, s.keySignature]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase())
  )
  return (
    <section className="ks-library">
      <div className="library-head">
        <h1>分级曲库</h1>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="搜索曲名或技巧"
            placeholder="搜索曲名、调性或技巧"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
      </div>
      <div className="library-filters">
        <div role="group" aria-label="曲目风格">
          {(Object.keys(categories) as Filter[]).map((key) => (
            <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>
              {categories[key]}
            </button>
          ))}
        </div>
        <select aria-label="选择难度" value={level} onChange={(e) => setLevel(Number(e.target.value))}>
          <option value="0">全部难度</option>
          <option value="1">一级 · 入门</option>
          <option value="2">二级 · 合手</option>
          <option value="3">三级 · 进阶</option>
        </select>
      </div>
      <div className="library-grid">
        {songs.map((song) => {
          const { id } = song
          const stat = p.songStats[id],
            spot = weak.find((s) => s.songId === id)
          const favorite = p.favoriteSongIds.includes(id)
          const title = titleOf(id)
          const playable = song.notes.every((n) => getLaptopKeyForMidi(n.midi))
          const listening = playing === id
          return (
            <article key={id} className="card-surface album">
              <div className="album-main">
                <button
                  className="album-play"
                  aria-label={(listening ? '停止试听' : '试听') + title}
                  onClick={() => toggle(song, 1, Math.min(song.totalMeasures, 4))}
                >
                  <ConcertArt cover index={REPERTOIRE.indexOf(song)} />
                  <span>
                    {listening ? (
                      <Square size={13} fill="currentColor" />
                    ) : (
                      <Play size={13} fill="currentColor" />
                    )}
                  </span>
                </button>
                <div>
                  <p>
                    Lv.{song.level} · {categories[song.category]}　{song.keySignature}　{song.bpm} BPM
                  </p>
                  <h2>
                    {title}
                    {stat?.mastered && <CheckCircle2 size={17} aria-label="已熟练" />}
                  </h2>
                  <small>{song.skills.slice(0, 2).join(' · ')}</small>
                </div>
                <button
                  className="album-fav"
                  aria-pressed={favorite}
                  aria-label={(favorite ? '取消收藏' : '收藏') + title}
                  onClick={() => onToggleFavorite(id)}
                >
                  <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="album-sections">
                {stages(song).map((stage) => (
                  <button key={stage.label} onClick={() => onOpenSong(id, stage.preset)}>
                    {stage.label}
                  </button>
                ))}
              </div>
              <div className="album-foot">
                {spot ? (
                  <button onClick={() => onOpenSong(id, retryPreset(spot))}>
                    复习第 {spot.weakMeasure} 小节
                  </button>
                ) : (
                  <span>
                    {stat
                      ? '已练 ' +
                        stat.sessions +
                        ' 遍' +
                        (stat.bestFullAccuracy != null
                          ? ' · 整曲节拍最佳 ' + stat.bestFullAccuracy + '%'
                          : stat.legacyBest != null
                            ? ' · 旧版最佳 ' + stat.legacyBest + '%'
                            : '')
                      : song.totalMeasures + ' 小节 · ' + (playable ? '电脑键位齐全' : '部分音需点按琴键')}
                  </span>
                )}
                <button onClick={() => onOpenSong(id, { mode: 'wait', hand: 'both', guide: p.guideLevel })}>
                  练习全曲 <ArrowRight size={15} />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {songs.length === 0 && (
        <div className="empty-shelf">
          <p>
            {category === 'fav' && !p.favoriteSongIds.length
              ? '点曲名右侧的爱心，收藏想练的曲子。'
              : '没有符合这些条件的曲目。'}
          </p>
          <button
            onClick={() => {
              setLevel(0)
              setTerm('')
              setCategory('all')
            }}
          >
            查看全部曲目
          </button>
        </div>
      )}
    </section>
  )
}
