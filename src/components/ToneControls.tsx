import { useSyncExternalStore } from 'react'
import { Headphones, Square } from 'lucide-react'
import type { AudioPreferences, TonePreset } from '../types/music'
import { pianoAudio } from '../lib/pianoAudio'
import { grandBank } from '../lib/grandBank'
import './tone.css'

const touches = { soft: '轻柔', balanced: '自然', firm: '有力' }
const demos = [
  ['touch', '同音渐强'],
  ['pedal', '断奏与延音'],
  ['phrase', '旋律与伴奏'],
] as const

export function ToneControls({
  audio,
  onChange,
  preset,
}: {
  audio: AudioPreferences
  onChange: (audio: AudioPreferences) => void
  preset: TonePreset
}) {
  useSyncExternalStore(grandBank.subscribe, grandBank.snapshot)
  const status = grandBank.status()
  function set(part: Partial<AudioPreferences>) {
    const next = { ...audio, ...part }
    pianoAudio.configure(next)
    onChange(next)
  }
  return (
    <section className="tone-settings" aria-label="钢琴声音设置">
      <div className="tone-play">
        <strong>
          <Headphones size={16} />
          听听区别
        </strong>
        <button type="button" onClick={() => pianoAudio.stopAll()}>
          <Square size={11} fill="currentColor" />
          停止试听
        </button>
      </div>
      <div className="tone-options">
        {demos.map(([id, label]) => (
          <button type="button" key={id} onClick={() => void pianoAudio.audition(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="tone-ranges">
        {(
          [
            ['volume', '音量'],
            ['room', '空间感'],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input
              type="range"
              aria-label={label}
              min={0}
              max={100}
              value={audio[k]}
              onChange={(e) => set({ [k]: Number(e.target.value) })}
            />
            <output>{audio[k]}%</output>
          </label>
        ))}
      </div>
      <div className="tone-play">
        <strong>触键力度</strong>
        {preset !== 'ep' && (
          <label>
            <input
              type="checkbox"
              checked={audio.keyNoise}
              onChange={(e) => set({ keyNoise: e.target.checked })}
            />
            离键声
          </label>
        )}
      </div>
      <div className="tone-options">
        {(Object.keys(touches) as AudioPreferences['touch'][]).map((touch) => (
          <button
            key={touch}
            type="button"
            aria-pressed={audio.touch === touch}
            onClick={() => {
              set({ touch })
              void pianoAudio.audition('chord')
            }}
          >
            {touches[touch]}
          </button>
        ))}
      </div>
      <p>电脑键盘与屏幕琴键按所选力度发声。连接 MIDI 后，按实际力度调整轻重响应。</p>
      {preset !== 'ep' && (
        <>
          <p role="status">
            {status === 'ready'
              ? '中央音区已就绪，其他音区按需载入。'
              : status === 'partial'
                ? '部分录音载入失败，暂用临近录音或合成音。'
                : status === 'loading'
                  ? '正在准备三角琴录音，载入时可先用合成音。'
                  : '试听或弹奏时按需载入录音。'}
          </p>
          <details>
            <summary>录音来源与许可</summary>
            <p>
              <a
                href="https://github.com/sfzinstruments/SalamanderGrandPiano"
                target="_blank"
                rel="noreferrer"
              >
                Salamander Grand Piano v3
              </a>{' '}
              · Alexander Holm ·{' '}
              <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
                CC BY 3.0
              </a>
            </p>
            <p>拾键选取三个力度层与离键录音，剪辑、均衡音量、淡出并转为 MP3。相邻琴键由录音变调得到。</p>
          </details>
        </>
      )}
    </section>
  )
}
