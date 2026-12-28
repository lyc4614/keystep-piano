import React from 'react'
import { Cable, CheckCircle2, Info, Piano, RefreshCw, Volume2, X } from 'lucide-react'
import type { MidiDeviceInfo, MidiSupportStatus } from '../lib/midiManager'
import type { TonePreset } from '../types/music'
import { getPitchInfo } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'

interface MidiModalProps {
  open: boolean
  onClose: () => void
  midiStatus: MidiSupportStatus
  midiDevices: MidiDeviceInfo[]
  lastMidiNote: { midi: number; velocity: number } | null
  onRetryMidi: () => void
  tonePreset: TonePreset
  onTonePresetChange: (preset: TonePreset) => void
}

const TONE_OPTIONS: { id: TonePreset; name: string; desc: string }[] = [
  { id: 'grand', name: '温润三角琴', desc: '均衡自然，古典与流行通吃' },
  { id: 'bright', name: '清亮流行琴', desc: '雅马哈风格颗粒感，旋律通透' },
  { id: 'ep', name: '复古电钢 EP', desc: '温柔 Rhodes 质感，深夜练流行绝配' },
]

export const MidiModal: React.FC<MidiModalProps> = ({
  open,
  onClose,
  midiStatus,
  midiDevices,
  lastMidiNote,
  onRetryMidi,
  tonePreset,
  onTonePresetChange,
}) => {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="card-surface w-full max-w-lg rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-rh-soft)', color: 'var(--accent-rh)' }}
            >
              <Cable className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">钢琴设备、音色与 MIDI 连接</h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                支持笔记本键盘即刻体验，也支持 USB 直连电钢琴实时判音
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tone Preset Selector */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Volume2 className="w-4 h-4" style={{ color: 'var(--accent-rh)' }} />
            <span>网站内置钢琴音色</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TONE_OPTIONS.map((t) => {
              const active = tonePreset === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onTonePresetChange(t.id)
                    pianoAudio.setPreset(t.id)
                    pianoAudio.playChord([60, 64, 67, 72], 55, 1.0, 0.72)
                  }}
                  className="text-left p-3 rounded-xl border transition-all cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--accent-rh)' : 'var(--border-subtle)',
                    backgroundColor: active ? 'var(--accent-rh-soft)' : 'var(--bg-surface-soft)',
                  }}
                >
                  <div className="text-sm font-semibold">{t.name}</div>
                  <div className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                    {t.desc}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Web MIDI Status */}
        <div
          className="rounded-xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Piano className="w-4 h-4" />
              <span>USB-MIDI 电钢琴状态</span>
            </div>
            {midiStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={onRetryMidi}
                className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer"
                style={{
                  borderColor: midiStatus === 'ready' ? 'var(--accent-rh)' : 'var(--border-strong)',
                  backgroundColor: midiStatus === 'ready' ? 'var(--accent-rh)' : 'var(--bg-surface)',
                  color: midiStatus === 'ready' ? '#fff' : 'var(--text-primary)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {midiStatus === 'ready' ? '连接 USB 电钢琴' : '重新扫描'}
              </button>
            )}
          </div>

          {midiStatus === 'unsupported' ? (
            <div className="text-xs leading-relaxed space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
              <p className="font-semibold" style={{ color: 'var(--accent-lh)' }}>
                当前浏览器不支持网页直连 Web MIDI（如 iPad / Safari）
              </p>
              <p>
                你依然可以流畅使用虚拟键盘、触控跟弹、看谱和全部课程！如果需要插电钢 USB 实时判音，建议在笔记本电脑上使用 Chrome 或 Edge 浏览器打开本网站。
              </p>
            </div>
          ) : midiDevices.length > 0 ? (
            <div className="space-y-2">
              {midiDevices.map((dev) => (
                <div
                  key={dev.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--accent-ok-soft)',
                    borderColor: 'var(--accent-ok)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--accent-ok)' }} />
                    <span className="text-sm font-semibold">{dev.name}</span>
                  </div>
                  <span className="text-xs font-medium" style={{ color: 'var(--accent-ok)' }}>
                    已就绪
                  </span>
                </div>
              ))}

              {lastMidiNote && (
                <div className="flex items-center justify-between text-xs pt-1" style={{ color: 'var(--text-secondary)' }}>
                  <span>
                    实时监测按键：
                    <strong className="ml-1" style={{ color: 'var(--text-primary)' }}>
                      {getPitchInfo(lastMidiNote.midi).displayName} ({getPitchInfo(lastMidiNote.midi).solfege})
                    </strong>
                  </span>
                  <span>力度 {Math.round(lastMidiNote.velocity * 100)}%</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs leading-relaxed space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
              <p>
                {midiStatus === 'denied'
                  ? '浏览器未授予 MIDI 访问权限（可在地址栏左侧权限图标里重新允许）。'
                  : midiStatus === 'ready'
                    ? '浏览器支持 Web MIDI 直连。接好电钢琴后点击右上角「连接 USB 电钢琴」即可开启实时判音。'
                    : '浏览器已开启 Web MIDI 支持，但暂未检测到接入的电钢琴。'}
              </p>
              <p>
                <strong>接线方法：</strong>用一根十几元的 <strong>USB-B（打印方口）转 USB-A / Type-C 线</strong>，把电钢琴背后的 USB TO HOST 接口直连到电脑，打开电钢电源即会自动识别（支持 Yamaha / Roland / Kawai / Casio 全系，同时支持延音踏板）。
              </p>
            </div>
          )}
        </div>

        {/* Laptop Keyboard Map Cheat Sheet */}
        <div
          className="rounded-xl p-4 border space-y-2"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <Info className="w-4 h-4" style={{ color: 'var(--accent-rh)' }} />
            <span>还没买琴？用笔记本电脑键盘直接双手弹！</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--accent-rh-soft)' }}>
              <div className="font-semibold mb-1" style={{ color: 'var(--accent-rh)' }}>
                右手高音区（中央 C4 起）
              </div>
              <p>白键：<code className="font-mono font-bold">Q W E R T Y U I O P</code></p>
              <p>黑键：<code className="font-mono font-bold">2 3 5 6 7 9 0</code></p>
            </div>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'var(--accent-lh-soft)' }}>
              <div className="font-semibold mb-1" style={{ color: 'var(--accent-lh)' }}>
                左手低音区（C3 – B3）
              </div>
              <p>白键：<code className="font-mono font-bold">Z X C V B N M</code></p>
              <p>黑键：<code className="font-mono font-bold">S D G H J</code></p>
            </div>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            按住 <code className="font-mono">Shift</code> 可模拟踩下延音踏板；在工作台内按 <code className="font-mono">Space</code> 播放/暂停。
          </p>
        </div>
      </div>
    </div>
  )
}
