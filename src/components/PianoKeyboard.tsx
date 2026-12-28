import React, { useMemo, useRef } from 'react'
import { getLaptopKeyForMidi, getPitchInfo, isBlackKey } from '../lib/musicTheory'

export interface TargetKeyHint {
  midi: number
  hand: 'right' | 'left'
  finger?: number
  matched?: boolean
}

interface PianoKeyboardProps {
  startMidi?: number
  endMidi?: number
  pressedMidis?: Set<number>
  targetHints?: TargetKeyHint[]
  highlightMidis?: number[]
  wrongMidis?: Set<number>
  showNoteNames?: 'all' | 'c-only' | 'none'
  showSolfege?: boolean
  showLaptopKeys?: boolean
  laptopBaseMidi?: number
  compact?: boolean
  onKeyDown: (midi: number) => void
  onKeyUp?: (midi: number) => void
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = ({
  startMidi = 48, // C3
  endMidi = 84, // C6
  pressedMidis = new Set(),
  targetHints = [],
  highlightMidis = [],
  wrongMidis = new Set(),
  showNoteNames = 'c-only',
  showSolfege = false,
  showLaptopKeys = true,
  laptopBaseMidi = 48,
  compact = false,
  onKeyDown,
  onKeyUp,
}) => {
  const activePointerMidiRef = useRef<number | null>(null)

  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: { midi: number; index: number }[] = []
    const blacks: { midi: number; whiteIndexBefore: number }[] = []
    let whiteIdx = 0

    for (let m = startMidi; m <= endMidi; m++) {
      if (isBlackKey(m)) {
        blacks.push({ midi: m, whiteIndexBefore: whiteIdx - 1 })
      } else {
        whites.push({ midi: m, index: whiteIdx })
        whiteIdx++
      }
    }
    return { whiteKeys: whites, blackKeys: blacks }
  }, [startMidi, endMidi])

  const targetMap = useMemo(() => {
    const map = new Map<number, TargetKeyHint>()
    for (const h of targetHints) {
      map.set(h.midi, h)
    }
    return map
  }, [targetHints])

  const highlightSet = useMemo(() => new Set(highlightMidis), [highlightMidis])

  const whiteWidthPercent = 100 / Math.max(1, whiteKeys.length)
  const blackWidthPercent = whiteWidthPercent * 0.62
  const heightClass = compact ? 'h-32 sm:h-36' : 'h-40 sm:h-48'

  const triggerDown = (midi: number, e: React.PointerEvent) => {
    e.preventDefault()
    activePointerMidiRef.current = midi
    onKeyDown(midi)
  }

  const triggerUp = (midi: number) => {
    if (activePointerMidiRef.current === midi) {
      activePointerMidiRef.current = null
    }
    onKeyUp?.(midi)
  }

  return (
    <div
      className="w-full overflow-x-auto pb-1 select-none"
      style={{ touchAction: 'none' }}
      onPointerLeave={() => {
        if (activePointerMidiRef.current !== null) {
          onKeyUp?.(activePointerMidiRef.current)
          activePointerMidiRef.current = null
        }
      }}
    >
      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden border shadow-inner`}
        style={{
          minWidth: `${Math.max(320, whiteKeys.length * (compact ? 28 : 34))}px`,
          borderColor: 'var(--border-strong)',
          backgroundColor: '#1b1b1e',
        }}
      >
        {/* White Keys */}
        <div className="flex w-full h-full">
          {whiteKeys.map(({ midi }) => {
            const pitch = getPitchInfo(midi)
            const isPressed = pressedMidis.has(midi)
            const isWrong = wrongMidis.has(midi)
            const target = targetMap.get(midi)
            const isDemoHighlight = highlightSet.has(midi)
            const isMiddleC = midi === 60
            const laptopKey = showLaptopKeys ? getLaptopKeyForMidi(midi, laptopBaseMidi) : undefined

            let bgOverlay: string | undefined
            if (isWrong) {
              bgOverlay = 'rgba(214, 69, 69, 0.28)'
            } else if (target) {
              bgOverlay = target.matched
                ? 'rgba(37, 133, 90, 0.25)'
                : target.hand === 'right'
                  ? 'rgba(54, 82, 217, 0.2)'
                  : 'rgba(200, 116, 36, 0.22)'
            } else if (isDemoHighlight) {
              bgOverlay = 'rgba(54, 82, 217, 0.16)'
            }

            return (
              <button
                key={midi}
                type="button"
                aria-label={pitch.displayName}
                onPointerDown={(e) => triggerDown(midi, e)}
                onPointerUp={() => triggerUp(midi)}
                onPointerLeave={() => {
                  if (activePointerMidiRef.current === midi) triggerUp(midi)
                }}
                className={`relative flex-1 h-full border-r border-stone-300/90 last:border-r-0 flex flex-col justify-end items-center pb-2 transition-transform duration-75 cursor-pointer piano-key-white ${
                  isPressed ? 'piano-key-white-pressed' : ''
                }`}
              >
                {bgOverlay && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: bgOverlay }}
                  />
                )}

                {/* Target Finger Dot */}
                {target && (
                  <span
                    className="relative z-10 mb-1 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shadow-sm pointer-events-none"
                    style={{
                      backgroundColor: target.matched
                        ? 'var(--accent-ok)'
                        : target.hand === 'right'
                          ? 'var(--accent-rh)'
                          : 'var(--accent-lh)',
                    }}
                  >
                    {target.finger ?? (target.hand === 'right' ? '右' : '左')}
                  </span>
                )}

                {/* Demo highlight dot */}
                {!target && isDemoHighlight && (
                  <span
                    className="relative z-10 mb-1.5 w-3 h-3 rounded-full pointer-events-none"
                    style={{ backgroundColor: 'var(--accent-rh)' }}
                  />
                )}

                {/* Laptop shortcut badge */}
                {laptopKey && !compact && (
                  <span className="relative z-10 text-[10px] font-mono text-stone-400 leading-none mb-0.5 pointer-events-none">
                    {laptopKey}
                  </span>
                )}

                {/* Note Label (with unobstructed Middle C badge in lower area below black keys) */}
                {isMiddleC ? (
                  <span
                    className="relative z-10 px-1 py-0.5 rounded text-[9px] leading-none font-bold tracking-tight pointer-events-none whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--accent-lh-soft)',
                      color: 'var(--accent-lh)',
                    }}
                  >
                    {showNoteNames === 'none' ? '●' : '中C'}
                  </span>
                ) : (
                  (showNoteNames === 'all' ||
                    (showNoteNames === 'c-only' && pitch.letter === 'C')) && (
                    <span className="relative z-10 text-[10px] leading-tight font-semibold pointer-events-none text-stone-600">
                      {showSolfege && showNoteNames === 'all' ? pitch.solfege : pitch.displayName}
                    </span>
                  )
                )}
              </button>
            )
          })}
        </div>

        {/* Black Keys Overlay */}
        {blackKeys.map(({ midi, whiteIndexBefore }) => {
          if (whiteIndexBefore < 0) return null
          const pitch = getPitchInfo(midi)
          const isPressed = pressedMidis.has(midi)
          const isWrong = wrongMidis.has(midi)
          const target = targetMap.get(midi)
          const isDemoHighlight = highlightSet.has(midi)
          const laptopKey = showLaptopKeys ? getLaptopKeyForMidi(midi, laptopBaseMidi) : undefined

          const leftPercent = (whiteIndexBefore + 1) * whiteWidthPercent - blackWidthPercent / 2

          return (
            <button
              key={midi}
              type="button"
              aria-label={pitch.displayName}
              onPointerDown={(e) => {
                e.stopPropagation()
                triggerDown(midi, e)
              }}
              onPointerUp={(e) => {
                e.stopPropagation()
                triggerUp(midi)
              }}
              onPointerLeave={() => {
                if (activePointerMidiRef.current === midi) triggerUp(midi)
              }}
              style={{
                left: `${leftPercent}%`,
                width: `${blackWidthPercent}%`,
              }}
              className={`absolute top-0 h-[61%] z-20 rounded-b-lg flex flex-col justify-end items-center pb-1.5 cursor-pointer transition-transform duration-75 piano-key-black ${
                isPressed ? 'piano-key-black-pressed' : ''
              }`}
            >
              {isWrong && (
                <span className="absolute inset-0 rounded-b-lg bg-rose-500/45 pointer-events-none" />
              )}

              {target && (
                <span
                  className="relative z-10 mb-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shadow pointer-events-none"
                  style={{
                    backgroundColor: target.matched
                      ? 'var(--accent-ok)'
                      : target.hand === 'right'
                        ? 'var(--accent-rh)'
                        : 'var(--accent-lh)',
                  }}
                >
                  {target.finger ?? '●'}
                </span>
              )}

              {!target && isDemoHighlight && (
                <span
                  className="relative z-10 mb-1.5 w-2.5 h-2.5 rounded-full pointer-events-none"
                  style={{ backgroundColor: '#7492ff' }}
                />
              )}

              {laptopKey && !compact && (
                <span className="relative z-10 text-[9px] font-mono text-stone-400 pointer-events-none">
                  {laptopKey}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
