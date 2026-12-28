import React, { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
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

// Keep the two-octave classroom exercise playable without panning to find C5.
// The row break follows B3, so a black-key pair is never split across rows.
export function LessonKeyboard(props: PianoKeyboardProps) {
  const box = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  useLayoutEffect(() => {
    const node = box.current
    if (!node) return
    const update = () => setNarrow(node.clientWidth > 0 && node.clientWidth < 510)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  const split = narrow && props.startMidi === 48 && props.endMidi === 76
  return (
    <div ref={box} className={split ? 'lesson-octaves' : ''}>
      {split ? (
        <>
          <span>低音区</span>
          <PianoKeyboard {...props} endMidi={59} />
          <span>向上接着弹</span>
          <PianoKeyboard {...props} startMidi={60} />
        </>
      ) : (
        <PianoKeyboard {...props} />
      )}
    </div>
  )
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
  const activePointers = useRef(new Map<number, number>())
  const viewport = useRef<HTMLDivElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const up = useRef(onKeyUp)
  useLayoutEffect(() => {
    up.current = onKeyUp
  }, [onKeyUp])

  useLayoutEffect(() => {
    const pointers = activePointers.current
    function releaseAll() {
      const notes = new Set(pointers.values())
      pointers.clear()
      notes.forEach((midi) => up.current?.(midi))
    }
    window.addEventListener('blur', releaseAll)
    return () => {
      window.removeEventListener('blur', releaseAll)
      releaseAll()
    }
  }, [startMidi, endMidi])

  const { whiteKeys, blackKeys } = useMemo(() => {
    const whites: { midi: number; index: number }[] = []
    const blacks: { midi: number; whiteIndexBefore: number }[] = []
    let whiteIdx = 0

    const first = isBlackKey(startMidi) ? startMidi - 1 : startMidi
    const last = isBlackKey(endMidi) ? endMidi + 1 : endMidi
    for (let m = first; m <= last; m++) {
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
  const heightClass = compact ? 'h-32 sm:h-36' : 'h-36 sm:h-40'

  function updateEdges(el: HTMLDivElement) {
    const max = el.scrollWidth - el.clientWidth
    if (slider.current && max > 0) slider.current.value = String((100 * el.scrollLeft) / max)
    const left = el.scrollLeft > 1
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
  }

  const targets = targetHints.filter((t) => !t.matched).map((t) => t.midi)
  const focus = targets.length ? targets : highlightMidis
  const low = focus.length ? Math.min(...focus) : Math.round((startMidi + endMidi) / 2)
  const high = focus.length ? Math.max(...focus) : low
  useLayoutEffect(() => {
    const el = viewport.current
    if (!el) return
    function reveal(container: HTMLDivElement) {
      const { clientWidth, scrollWidth, scrollLeft } = container
      const keyWidth = scrollWidth / whiteKeys.length
      const start = whiteKeys.filter((k) => k.midi < low).length * keyWidth
      const end = whiteKeys.filter((k) => k.midi <= high).length * keyWidth
      if (start < scrollLeft + keyWidth / 2 || end > scrollLeft + clientWidth - keyWidth / 2) {
        // If a chord exceeds the viewport, start at its low end. Matched notes
        // leave the focus group so the player can finish the chord in wait mode.
        container.scrollLeft = Math.min(start - keyWidth / 2, (start + end - clientWidth) / 2)
      }
      updateEdges(container)
    }
    reveal(el)
    const observer = new ResizeObserver(() => reveal(el))
    observer.observe(el)
    return () => observer.disconnect()
  }, [whiteKeys, low, high])

  // The range control mounts only when the available width is too small.
  // Keep manual navigation separate from automatic target changes.
  useLayoutEffect(() => {
    const el = viewport.current
    if (el && slider.current && el.scrollWidth > el.clientWidth) {
      slider.current.value = String((100 * el.scrollLeft) / (el.scrollWidth - el.clientWidth))
    }
  }, [edges.left, edges.right])

  function releasePointer(e: React.PointerEvent<HTMLButtonElement>) {
    const pointers = activePointers.current
    const midi = pointers.get(e.pointerId)
    if (midi === undefined) return
    pointers.delete(e.pointerId)
    if (![...pointers.values()].includes(midi)) up.current?.(midi)
  }

  function bindKey(midi: number) {
    return {
      onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        const pointers = activePointers.current
        const held = [...pointers.values()].includes(midi)
        pointers.set(e.pointerId, midi)
        if (!held) onKeyDown(midi)
      },
      onPointerUp: releasePointer,
      onPointerCancel: releasePointer,
      onLostPointerCapture: releasePointer,
      // Keyboard and screen reader activation does not emit pointer events.
      onClick(e: React.MouseEvent) {
        if (e.detail !== 0) return
        onKeyDown(midi)
        up.current?.(midi)
      },
    }
  }

  function move(direction: number) {
    const el = viewport.current
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.7 })
  }

  return (
    <div className="w-full min-w-0 select-none">
      {(edges.left || edges.right) && (
        <div
          className="mb-1 flex items-center justify-between gap-2 text-xs"
          style={{ color: 'var(--text-secondary)' }}
        >
          <button
            type="button"
            aria-label="移向低音区"
            className="inline-flex items-center gap-1 py-1.5 pr-2 disabled:opacity-30"
            disabled={!edges.left}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={15} /> 低音
          </button>
          <input
            ref={slider}
            type="range"
            aria-label="移动可见琴键区域"
            className="min-w-0 flex-1"
            min={0}
            max={100}
            defaultValue={0}
            onChange={(event) => {
              const el = viewport.current
              if (el) el.scrollLeft = (event.target.valueAsNumber * (el.scrollWidth - el.clientWidth)) / 100
            }}
          />
          <button
            type="button"
            aria-label="移向高音区"
            className="inline-flex items-center gap-1 py-1.5 pl-2 disabled:opacity-30"
            disabled={!edges.right}
            onClick={() => move(1)}
          >
            高音 <ChevronRight size={15} />
          </button>
        </div>
      )}
      <div
        ref={viewport}
        onScroll={(e) => updateEdges(e.currentTarget)}
        className="w-full overflow-x-auto pb-1"
        style={{ touchAction: 'none', overscrollBehaviorX: 'contain', scrollbarWidth: 'none' }}
      >
        <div
          className={`relative w-full ${heightClass} rounded-xl overflow-hidden border shadow-inner`}
          style={{
            minWidth: `${whiteKeys.length * (compact ? 30 : 35)}px`,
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
                    ? 'rgba(17, 99, 79, 0.24)'
                    : 'rgba(214, 119, 40, 0.26)'
              } else if (isDemoHighlight) {
                bgOverlay = 'rgba(17, 99, 79, 0.18)'
              }

              return (
                <button
                  key={midi}
                  type="button"
                  aria-label={pitch.displayName}
                  {...bindKey(midi)}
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
                      className="relative z-10 mb-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold text-white shadow-sm pointer-events-none"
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
                      className="relative z-10 mb-1 w-3 h-3 rounded-full pointer-events-none"
                      style={{ backgroundColor: 'var(--accent-rh)' }}
                    />
                  )}

                  {/* Laptop shortcut badge */}
                  {laptopKey && (
                    <span className="relative z-10 text-[12px] font-mono font-semibold text-stone-700 leading-none mb-0.5 pointer-events-none">
                      {laptopKey}
                    </span>
                  )}

                  {/* Note Label (with unobstructed Middle C badge in lower area below black keys) */}
                  {isMiddleC && showNoteNames !== 'none' ? (
                    <span
                      className="relative z-10 px-1 py-0.5 rounded text-[9px] leading-none font-bold tracking-tight pointer-events-none whitespace-nowrap"
                      style={{
                        backgroundColor: '#fcead7',
                        color: '#915015',
                      }}
                    >
                      中C
                    </span>
                  ) : (
                    (showNoteNames === 'all' || (showNoteNames === 'c-only' && pitch.letter === 'C')) && (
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
                {...bindKey(midi)}
                style={{
                  left: `${leftPercent}%`,
                  width: `${blackWidthPercent}%`,
                  height: compact ? '54%' : '57%',
                }}
                className={`absolute top-0 z-20 rounded-b-lg flex flex-col justify-end items-center pb-1.5 cursor-pointer transition-transform duration-75 piano-key-black ${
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
                    style={{ backgroundColor: '#78caae' }}
                  />
                )}

                {laptopKey && (
                  <span className="relative z-10 text-[11px] font-mono text-stone-200 pointer-events-none">
                    {laptopKey}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
