import React, { useEffect, useRef, useState } from 'react'
import { Pause, Play, X } from 'lucide-react'
import { pianoAudio } from '../lib/pianoAudio'

interface MetronomePopoverProps {
  onClose: () => void
}

export const MetronomePopover: React.FC<MetronomePopoverProps> = ({ onClose }) => {
  const [bpm, setBpm] = useState(80)
  const [beatsPerBar, setBeatsPerBar] = useState(4)
  const [running, setRunning] = useState(false)
  const [activeBeat, setActiveBeat] = useState(-1)
  const beatRef = useRef(0)
  const tapTimesRef = useRef<number[]>([])

  useEffect(() => {
    if (!running) return
    beatRef.current = 0
    const tick = () => {
      const current = beatRef.current % beatsPerBar
      setActiveBeat(current)
      pianoAudio.playMetronomeClick(current === 0)
      beatRef.current += 1
    }
    const first = window.setTimeout(tick, 0)
    const intervalMs = (60 / bpm) * 1000
    const id = window.setInterval(tick, intervalMs)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [running, bpm, beatsPerBar])

  const handleTapTempo = () => {
    const now = performance.now()
    const recent = tapTimesRef.current.filter((t) => now - t < 2500)
    recent.push(now)
    tapTimesRef.current = recent.slice(-5)
    if (recent.length >= 2) {
      const diffs = []
      for (let i = 1; i < recent.length; i++) diffs.push(recent[i] - recent[i - 1])
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length
      const nextBpm = Math.round(60000 / avg)
      setBpm(Math.max(40, Math.min(180, nextBpm)))
    }
  }

  return (
    <div className="fixed top-16 right-4 z-40 w-72 card-surface rounded-2xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold">独立节拍器</span>
        <button
          type="button"
          aria-label="关闭节拍器"
          onClick={() => {
            setRunning(false)
            onClose()
          }}
          className="p-1 rounded-lg hover:opacity-75 cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Beat indicator dots */}
      <div className="flex items-center justify-center gap-3 py-1">
        {Array.from({ length: beatsPerBar }).map((_, i) => {
          const isLit = running && activeBeat === i
          const isAccent = i === 0
          return (
            <div
              key={i}
              className="w-4 h-4 rounded-full transition-transform duration-75"
              style={{
                backgroundColor: isLit
                  ? isAccent
                    ? 'var(--accent-lh)'
                    : 'var(--accent-rh)'
                  : 'var(--border-strong)',
                transform: isLit ? 'scale(1.3)' : 'scale(1)',
              }}
            />
          )
        })}
      </div>

      {/* BPM control */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            速度
          </span>
          <span className="text-2xl font-bold font-mono">
            {bpm}{' '}
            <span className="text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
              BPM
            </span>
          </span>
        </div>
        <input
          type="range"
          min={40}
          max={180}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          className="w-full accent-indigo-600 cursor-pointer"
        />
      </div>

      {/* Time signature */}
      <div className="flex items-center justify-between gap-1.5">
        {[2, 3, 4, 6].map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBeatsPerBar(b)}
            className="flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
            style={{
              borderColor: beatsPerBar === b ? 'var(--accent-rh)' : 'var(--border-subtle)',
              backgroundColor: beatsPerBar === b ? 'var(--accent-rh-soft)' : 'transparent',
              color: beatsPerBar === b ? 'var(--accent-rh)' : 'var(--text-secondary)',
            }}
          >
            {b}/4
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="flex-1 py-2 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
          style={{ backgroundColor: running ? 'var(--accent-lh)' : 'var(--accent-rh)' }}
        >
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {running ? '停止' : '开始打拍'}
        </button>
        <button
          type="button"
          onClick={handleTapTempo}
          className="px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer"
          style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface-soft)' }}
        >
          测速 Tap
        </button>
      </div>
    </div>
  )
}
