import React, { useLayoutEffect, useRef } from 'react'
import { Cable, CheckCircle2, Info, Piano, RefreshCw, Volume2, X } from 'lucide-react'
import type { MidiDeviceInfo, MidiSupportStatus } from '../lib/midiManager'
import type { TonePreset, AudioPreferences } from '../types/music'
import { ToneControls } from './ToneControls'
import { getLaptopKeyForMidi, getPitchInfo, isBlackKey } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'

interface MidiModalProps {
  open: boolean
  onClose: () => void
  midiStatus: MidiSupportStatus
  midiDevices: MidiDeviceInfo[]
  lastMidiNote: { midi: number; velocity: number } | null
  onRetryMidi: () => void
  tonePreset: TonePreset
  audio: AudioPreferences
  onAudioChange: (audio: AudioPreferences) => void
  onTonePresetChange: (preset: TonePreset) => void
}

const TONE_OPTIONS: { id: TonePreset; name: string; desc: string }[] = [
  { id: 'grand', name: '原声三角琴', desc: '立体声实录，温暖柔和' },
  { id: 'bright', name: '明亮三角琴', desc: '同一台琴，更亮的起音' },
  { id: 'ep', name: '复古电钢 EP', desc: '音色柔和，余韵较长' },
]

const keyRows = [
  [60, 71],
  [72, 81],
  [48, 59],
  [40, 47],
] as const

export const MidiModal: React.FC<MidiModalProps> = ({
  open,
  onClose,
  midiStatus,
  midiDevices,
  lastMidiNote,
  onRetryMidi,
  tonePreset,
  audio,
  onAudioChange,
  onTonePresetChange,
}) => {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (!open || !dialog.current) return
    const el = dialog.current
    el.showModal()
    return () => {
      el.close()
      pianoAudio.stopAll()
    }
  }, [open])
  if (!open) return null

  return (
    <dialog
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="piano-devices-title"
      className="m-auto rounded-2xl bg-transparent w-[min(34rem,94vw)] backdrop:bg-black/45 backdrop:backdrop-blur-xs"
      style={{ color: 'var(--text-primary)' }}
      onCancel={onClose}
      onClick={onClose}
    >
      <div
        className="card-surface w-full rounded-2xl p-4 sm:p-6 space-y-5 max-h-[90dvh] overflow-y-auto overscroll-contain"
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
              <h3 id="piano-devices-title" className="text-base font-bold">
                音色与输入设备
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                选择音色试听，或查看下方的电脑键位
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭设备设置"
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
                  aria-pressed={active}
                  onClick={() => {
                    onTonePresetChange(t.id)
                    pianoAudio.setPreset(t.id)
                    void pianoAudio.audition('chord')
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

        <ToneControls preset={tonePreset} audio={audio} onChange={onAudioChange} />
        {/* Web MIDI Status */}
        <div
          className="rounded-xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--bg-surface-soft)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Piano className="w-4 h-4" />
              <span>USB-MIDI 电钢琴</span>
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
                {midiStatus === 'ready' ? '连接设备' : '重新扫描'}
              </button>
            )}
          </div>

          {midiStatus === 'unsupported' ? (
            <div className="text-xs leading-relaxed space-y-1.5" style={{ color: 'var(--text-secondary)' }}>
              <p className="font-semibold" style={{ color: 'var(--accent-lh)' }}>
                当前浏览器无法使用 Web MIDI
              </p>
              <p>
                可以继续用屏幕琴键或电脑键盘练习。需要连接电钢琴时，请尝试在电脑上用 Chrome 或 Edge 打开。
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
                <div
                  className="flex items-center justify-between text-xs pt-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span>
                    最近一次按键
                    <strong className="ml-1" style={{ color: 'var(--text-primary)' }}>
                      {getPitchInfo(lastMidiNote.midi).displayName} ({getPitchInfo(lastMidiNote.midi).solfege}
                      )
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
                    ? '浏览器支持 Web MIDI 直连。接好电钢琴后点击「连接设备」即可开启实时判音。'
                    : '浏览器已开启 Web MIDI 支持，但暂未检测到接入的电钢琴。'}
              </p>
              <p>
                用支持数据传输的线缆连接琴上的 USB TO HOST 接口和电脑，打开电钢琴电源。接口类型和 MIDI
                模式请以琴的说明书为准。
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
            <span>电脑键位对照</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Q 对应中央 C，Z 低一个八度，I 高一个八度。练曲时按住 Shift 模拟延音踏板，按空格播放或暂停。
          </p>
          {keyRows.map(([from, to]) => (
            <div key={from} className="grid grid-cols-6 sm:grid-cols-12 gap-1">
              {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((midi) => (
                <div
                  key={midi}
                  className="text-center rounded-md py-1"
                  style={{
                    background: isBlackKey(midi)
                      ? '#263531'
                      : midi === 60
                        ? '#12644e'
                        : 'var(--bg-surface-soft)',
                    color: isBlackKey(midi) || midi === 60 ? '#fff' : 'var(--text-primary)',
                  }}
                >
                  <kbd className="block text-sm font-semibold">{getLaptopKeyForMidi(midi)}</kbd>
                  <span className="block text-[10px] leading-tight opacity-80">
                    {getPitchInfo(midi).displayName}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </dialog>
  )
}
