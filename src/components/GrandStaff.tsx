import React, { useEffect, useMemo, useRef } from 'react'
import type { Clef, GuideLevel, HandFilter, NoteEvent } from '../types/music'
import { getPitchInfo, isLandmarkMidi } from '../lib/musicTheory'
import { staffRests, writtenAccidentals, type StaffRest } from '../lib/notation'

interface GrandStaffProps {
  notes: NoteEvent[]
  timeSignature?: [number, number]
  keySigSharps?: number
  totalMeasures: number
  currentBeat?: number
  activeNoteIds?: Set<string>
  matchedNoteIds?: Set<string>
  guideLevel: GuideLevel
  handFilter?: HandFilter
  loopRange?: [number, number] | null // 1-indexed inclusive measures
  compact?: boolean
  singleClef?: Clef // if set, render only treble or bass (for sight-reading / lessons)
  onSeekBeat?: (beat: number) => void
  onNoteClick?: (note: NoteEvent) => void
  showSolfege?: boolean
}

const STEP_Y = 5.5 // px per diatonic step -> 11px between adjacent staff lines
const TREBLE_TOP_Y = 66 // F5 (step 38) -> leaves generous room above for measure# + chord symbols + fingerings
const BASS_TOP_Y = 192 // A3 (step 26) -> generous room between staves for C4 + treble labels
const SINGLE_TOP_Y = 58
const HEADER_WIDTH = 94

function getYForStep(step: number, clef: Clef, singleClef?: Clef): number {
  const topY = singleClef ? SINGLE_TOP_Y : clef === 'treble' ? TREBLE_TOP_Y : BASS_TOP_Y
  const topStep = clef === 'treble' ? 38 : 26 // F5 for treble, A3 for bass
  return topY + (topStep - step) * STEP_Y
}

function getLedgerSteps(step: number, clef: Clef): number[] {
  const lines: number[] = []
  if (clef === 'treble') {
    if (step <= 28) {
      for (let s = 28; s >= step; s -= 2) lines.push(s)
    } else if (step >= 40) {
      for (let s = 40; s <= step; s += 2) lines.push(s)
    }
  } else {
    if (step >= 28) {
      for (let s = 28; s <= step; s += 2) lines.push(s)
    } else if (step <= 16) {
      for (let s = 16; s >= step; s -= 2) lines.push(s)
    }
  }
  return lines
}

// Sharp & flat key signature positions (diatonic steps)
const TREBLE_SHARP_STEPS = [38, 35, 39, 36, 33, 37, 34] // F5 C5 G5 D5 A4 E5 B4
const BASS_SHARP_STEPS = [24, 21, 25, 22, 19, 23, 20] // F3 C3 G3 D3 A2 E3 B2
const TREBLE_FLAT_STEPS = [34, 37, 33, 36, 32, 35, 31] // B4 E5 A4 D5 G4 C5 F4
const BASS_FLAT_STEPS = [20, 23, 19, 22, 18, 21, 17] // B2 E3 A2 D3 G2 C3 F2

function Rest({ rest, x, top }: { rest: StaffRest; x: number; top: number }) {
  if (rest.fullMeasure || rest.duration === 2) {
    return <rect x={x - 6} y={top + (rest.fullMeasure ? 11 : 17)} width={12} height={5} />
  }
  return rest.duration === 1 ? (
    <path
      transform={`translate(${x} ${top + 22})`}
      d="M -3 -16 L 5 -6 L 0 0 L 5 7 Q -5 3 0 14 Q -10 5 1 4 L -5 -2 L 1 -8 Z"
    />
  ) : (
    <g transform={`translate(${x} ${top + 22})`}>
      <circle cx={-3} cy={-6} r={2.8} />
      <path d="M -5 -5 Q 0 -1 4 -8 L -2 11" stroke="currentColor" strokeWidth="1.8" fill="none" />
    </g>
  )
}

export const GrandStaff: React.FC<GrandStaffProps> = ({
  notes,
  timeSignature = [4, 4],
  keySigSharps = 0,
  totalMeasures,
  currentBeat = 0,
  activeNoteIds,
  matchedNoteIds,
  guideLevel,
  handFilter = 'both',
  loopRange = null,
  compact = false,
  singleClef: requestedClef,
  onSeekBeat,
  onNoteClick,
  showSolfege = true,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const singleClef = useMemo(() => {
    if (requestedClef || compact || !notes.length) return requestedClef
    const first = notes[0].clef
    return notes.every((note) => note.clef === first) ? first : undefined
  }, [requestedClef, compact, notes])
  const beatsPerMeasure = timeSignature[0]
  const signs = useMemo(
    () => writtenAccidentals(notes, beatsPerMeasure, keySigSharps),
    [notes, beatsPerMeasure, keySigSharps]
  )
  const rests = useMemo(() => {
    if (compact) return []
    const clefs: Clef[] = singleClef ? [singleClef] : ['treble', 'bass']
    return clefs.flatMap((clef) =>
      staffRests(notes, clef, beatsPerMeasure, totalMeasures).map((rest) => ({ ...rest, clef }))
    )
  }, [notes, singleClef, compact, beatsPerMeasure, totalMeasures])
  const beatWidth = compact ? 58 : 70
  const measureWidth = beatsPerMeasure * beatWidth
  const keySigWidth = Math.abs(keySigSharps) * 11
  const contentStartX = HEADER_WIDTH + keySigWidth + 14
  const totalWidth = Math.max(compact ? 420 : 680, contentStartX + totalMeasures * measureWidth + 36)
  const svgHeight = singleClef ? (compact ? 158 : 180) : 306

  const beatToX = (beat: number) => contentStartX + beat * beatWidth + 22
  const playheadX = beatToX(currentBeat)

  // Smooth horizontal auto-scroll to keep the playhead visible
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el || compact) return
    const viewLeft = el.scrollLeft
    const viewRight = viewLeft + el.clientWidth
    const margin = Math.min(180, el.clientWidth * 0.25)

    if (playheadX < viewLeft + 80 || playheadX > viewRight - margin) {
      el.scrollTo({
        left: Math.max(0, playheadX - el.clientWidth * 0.28),
        behavior: 'smooth',
      })
    }
  }, [playheadX, compact])

  // Group notes per (startBeat, clef) for chord-second offsets and collision-free combined labels
  const { noteOffsetMap, groupLabels } = useMemo(() => {
    const groups = new Map<string, NoteEvent[]>()
    for (const n of notes) {
      if (singleClef && n.clef !== singleClef) continue
      const key = `${n.startBeat}-${n.clef}`
      const list = groups.get(key) || []
      list.push(n)
      groups.set(key, list)
    }

    const offsetMap = new Map<string, number>()
    const labels: {
      key: string
      beat: number
      clef: Clef
      hand: 'right' | 'left'
      text: string
      fingerText?: string
      minY: number
      maxY: number
      isMatched: boolean
      isDimmed: boolean
    }[] = []

    for (const [key, group] of groups.entries()) {
      const sorted = [...group].sort((a, b) => a.midi - b.midi)
      for (let i = 1; i < sorted.length; i++) {
        const prev = getPitchInfo(sorted[i - 1].midi, sorted[i - 1].accidentalPref)
        const curr = getPitchInfo(sorted[i].midi, sorted[i].accidentalPref)
        if (Math.abs(curr.diatonicStep - prev.diatonicStep) === 1 && !offsetMap.get(sorted[i - 1].id)) {
          offsetMap.set(sorted[i].id, 11.5)
        }
      }

      const ys = sorted.map((n) => {
        const p = getPitchInfo(n.midi, n.accidentalPref)
        return getYForStep(p.diatonicStep, n.clef, singleClef)
      })
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      const names = sorted.map((n) => {
        const p = getPitchInfo(n.midi, n.accidentalPref)
        return showSolfege ? p.solfege : p.displayName
      })
      const fingers = sorted.map((n) => n.finger).filter((f): f is number => f !== undefined)

      const first = sorted[0]
      const isMatched = sorted.every((n) => matchedNoteIds?.has(n.id))
      const isDimmed =
        (handFilter === 'right' && first.hand === 'left') || (handFilter === 'left' && first.hand === 'right')

      labels.push({
        key,
        beat: first.startBeat,
        clef: first.clef,
        hand: first.hand,
        text: names.join('·'),
        fingerText: fingers.length > 0 ? fingers.join('/') : undefined,
        minY,
        maxY,
        isMatched,
        isDimmed,
      })
    }

    return { noteOffsetMap: offsetMap, groupLabels: labels }
  }, [notes, singleClef, showSolfege, matchedNoteIds, handFilter])

  // Unique chord symbols per beat
  const chordMarkers = useMemo(() => {
    const map = new Map<number, string>()
    for (const n of notes) {
      if (n.chordSymbol && !map.has(n.startBeat)) {
        map.set(n.startBeat, n.chordSymbol)
      }
    }
    return Array.from(map.entries())
  }, [notes])

  // Phrase hints per beat
  const hintMarkers = useMemo(() => {
    const map = new Map<number, string>()
    for (const n of notes) {
      if (n.hint && !map.has(n.startBeat)) {
        map.set(n.startBeat, n.hint)
      }
    }
    return Array.from(map.entries())
  }, [notes])

  const trebleTop = singleClef ? SINGLE_TOP_Y : TREBLE_TOP_Y
  const trebleBottom = trebleTop + 4 * STEP_Y * 2
  const bassTop = singleClef ? SINGLE_TOP_Y : BASS_TOP_Y
  const bassBottom = bassTop + 4 * STEP_Y * 2

  const renderStaffLines = (clef: Clef) => {
    const topY = singleClef ? SINGLE_TOP_Y : clef === 'treble' ? TREBLE_TOP_Y : BASS_TOP_Y
    return [0, 1, 2, 3, 4].map((lineIdx) => {
      const y = topY + lineIdx * STEP_Y * 2
      return (
        <line
          key={`${clef}-line-${lineIdx}`}
          x1={22}
          y1={y}
          x2={totalWidth - 16}
          y2={y}
          stroke="var(--staff-line)"
          strokeWidth={1.15}
        />
      )
    })
  }

  const renderKeySignature = (clef: Clef) => {
    if (keySigSharps === 0) return null
    const isSharp = keySigSharps > 0
    const count = Math.min(7, Math.abs(keySigSharps))
    const steps =
      clef === 'treble'
        ? isSharp
          ? TREBLE_SHARP_STEPS
          : TREBLE_FLAT_STEPS
        : isSharp
          ? BASS_SHARP_STEPS
          : BASS_FLAT_STEPS

    return Array.from({ length: count }).map((_, i) => {
      const y = getYForStep(steps[i], clef, singleClef)
      return (
        <text
          key={`ks-${clef}-${i}`}
          x={64 + i * 10}
          y={y + 5}
          fontSize={16}
          fontWeight={600}
          fill="var(--staff-ink)"
          style={{ userSelect: 'none' }}
        >
          {isSharp ? '♯' : '♭'}
        </text>
      )
    })
  }

  const renderTimeSignature = (clef: Clef) => {
    const topY = singleClef ? SINGLE_TOP_Y : clef === 'treble' ? TREBLE_TOP_Y : BASS_TOP_Y
    const x = 68 + keySigWidth
    return (
      <g
        fill="var(--staff-ink)"
        fontFamily="Georgia, serif"
        fontWeight="700"
        fontSize={18}
        textAnchor="middle"
      >
        <text x={x} y={topY + 18}>
          {timeSignature[0]}
        </text>
        <text x={x} y={topY + 39}>
          {timeSignature[1]}
        </text>
      </g>
    )
  }

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onSeekBeat) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * totalWidth) / rect.width
    if (x < contentStartX) return
    const rawBeat = (x - contentStartX - 22) / beatWidth
    const snapped = Math.max(0, Math.min(totalMeasures * beatsPerMeasure - 0.5, Math.round(rawBeat * 2) / 2))
    onSeekBeat(snapped)
  }

  return (
    <div
      ref={scrollContainerRef}
      className="w-full overflow-x-auto rounded-2xl border select-none"
      style={{
        backgroundColor: 'var(--staff-paper)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <svg
        width={totalWidth}
        height={svgHeight}
        style={compact && totalMeasures === 1 ? { maxWidth: '100%', height: 'auto' } : undefined}
        viewBox={`0 0 ${totalWidth} ${svgHeight}`}
        onClick={handleSvgClick}
        className={onSeekBeat ? 'cursor-pointer block' : 'block'}
      >
        {/* A-B Loop Highlight Band */}
        {loopRange && (
          <rect
            x={contentStartX + (loopRange[0] - 1) * measureWidth}
            y={8}
            width={(loopRange[1] - loopRange[0] + 1) * measureWidth}
            height={svgHeight - 16}
            rx={10}
            fill="var(--accent-rh)"
            opacity={0.075}
          />
        )}

        {/* Staff Lines */}
        {(!singleClef || singleClef === 'treble') && renderStaffLines('treble')}
        {(!singleClef || singleClef === 'bass') && renderStaffLines('bass')}

        {/* Left vertical connector & curly brace for Grand Staff */}
        {!singleClef && (
          <g>
            <line
              x1={22}
              y1={trebleTop}
              x2={22}
              y2={bassBottom}
              stroke="var(--staff-ink)"
              strokeWidth={1.8}
            />
            <path
              d={`M 18 ${trebleTop} C 8 ${trebleTop + 26}, 17 ${(trebleTop + bassBottom) / 2 - 14}, 9 ${(trebleTop + bassBottom) / 2} C 17 ${(trebleTop + bassBottom) / 2 + 14}, 8 ${bassBottom - 26}, 18 ${bassBottom}`}
              fill="none"
              stroke="var(--staff-ink)"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Treble Clef (Precision Vector G-Clef centered on G4 line) */}
        {(!singleClef || singleClef === 'treble') && (
          <g transform={`translate(28, ${trebleTop - 16})`}>
            <path
              d="M 15 52 C 11 52, 9 48, 12 45 C 15 42, 21 44, 21 50 C 21 57, 13 61, 7 56 C 1 51, 2 41, 10 34 C 17 28, 21 20, 19 11 C 18 5, 14 2, 12 6 C 10 11, 12 22, 14 36 L 16 64 C 16 70, 12 73, 8 71"
              fill="none"
              stroke="var(--staff-ink)"
              strokeWidth={2.3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx={8.2} cy={69.5} r={2.4} fill="var(--staff-ink)" />
          </g>
        )}

        {/* Bass Clef (Precision Vector F-Clef straddling F3 line) */}
        {(!singleClef || singleClef === 'bass') && (
          <g transform={`translate(29, ${bassTop})`}>
            <circle cx={7} cy={11} r={3.4} fill="var(--staff-ink)" />
            <path
              d="M 6 10 C 6 2, 16 -1, 21 5 C 26 11, 24 23, 15 31 C 11 35, 7 37, 4 39"
              fill="none"
              stroke="var(--staff-ink)"
              strokeWidth={2.7}
              strokeLinecap="round"
            />
            <circle cx={29} cy={5.5} r={2.1} fill="var(--staff-ink)" />
            <circle cx={29} cy={16.5} r={2.1} fill="var(--staff-ink)" />
          </g>
        )}

        {/* Key Signatures & Time Signatures */}
        {(!singleClef || singleClef === 'treble') && renderKeySignature('treble')}
        {(!singleClef || singleClef === 'bass') && renderKeySignature('bass')}
        {(!singleClef || singleClef === 'treble') && renderTimeSignature('treble')}
        {(!singleClef || singleClef === 'bass') && renderTimeSignature('bass')}

        {/* Measure Barlines & Measure Numbers (dedicated top lane y=15, never colliding with chords) */}
        {Array.from({ length: totalMeasures + 1 }).map((_, idx) => {
          const x = contentStartX + idx * measureWidth
          const isLast = idx === totalMeasures
          return (
            <g key={`bar-${idx}`}>
              <line
                x1={x}
                y1={singleClef ? SINGLE_TOP_Y : trebleTop}
                x2={x}
                y2={singleClef ? SINGLE_TOP_Y + 4 * STEP_Y * 2 : bassBottom}
                stroke="var(--staff-line)"
                strokeWidth={isLast ? 2.4 : 1.1}
                opacity={idx === 0 ? 0.45 : 0.85}
              />
              {isLast && (
                <line
                  x1={x - 5}
                  y1={singleClef ? SINGLE_TOP_Y : trebleTop}
                  x2={x - 5}
                  y2={singleClef ? SINGLE_TOP_Y + 4 * STEP_Y * 2 : bassBottom}
                  stroke="var(--staff-line)"
                  strokeWidth={1}
                />
              )}
              {!isLast && (
                <text x={x + 4} y={15} fontSize={10} fontWeight={600} fill="var(--text-muted)">
                  {idx + 1}
                </text>
              )}
            </g>
          )
        })}

        {/* Pop Chord Symbols on dedicated second lane (y=32) */}
        {(guideLevel === 'full' || compact) &&
          chordMarkers.map(([beat, symbol]) => (
            <text
              key={`chord-${beat}`}
              x={beatToX(beat)}
              y={32}
              textAnchor="middle"
              fontSize={12.5}
              fontWeight={700}
              fill="var(--accent-lh)"
            >
              {symbol}
            </text>
          ))}

        {/* Gentle Phrase Hints below staff */}
        {!compact &&
          guideLevel === 'full' &&
          hintMarkers.map(([beat, hint]) => (
            <text
              key={`hint-${beat}`}
              x={beatToX(beat)}
              y={svgHeight - 8}
              textAnchor="middle"
              fontSize={10.5}
              fill="var(--text-muted)"
            >
              {hint}
            </text>
          ))}

        {/* Playhead vertical cursor */}
        {!compact && (
          <line
            x1={beatToX(currentBeat)}
            y1={36}
            x2={beatToX(currentBeat)}
            y2={svgHeight - 24}
            stroke="var(--accent-rh)"
            strokeWidth={2}
            strokeDasharray="4 3"
            opacity={0.75}
          />
        )}

        <g fill="var(--staff-ink)" color="var(--staff-ink)">
          {rests.map((rest) => (
            <Rest
              key={`${rest.clef}-rest-${rest.startBeat}`}
              rest={rest}
              x={
                rest.fullMeasure
                  ? contentStartX + rest.startBeat * beatWidth + measureWidth / 2
                  : beatToX(rest.startBeat)
              }
              top={rest.clef === 'treble' ? trebleTop : bassTop}
            />
          ))}
        </g>

        {/* Notes */}
        {notes.map((note) => {
          if (singleClef && note.clef !== singleClef) return null

          const pitch = getPitchInfo(note.midi, note.accidentalPref)
          const baseX = beatToX(note.startBeat)
          const dx = noteOffsetMap.get(note.id) || 0
          const x = baseX + dx
          const y = getYForStep(pitch.diatonicStep, note.clef, singleClef)
          const ledgers = getLedgerSteps(pitch.diatonicStep, note.clef)

          const isActive = activeNoteIds?.has(note.id) ?? false
          const isMatched = matchedNoteIds?.has(note.id) ?? false
          const isDimmed =
            (handFilter === 'right' && note.hand === 'left') ||
            (handFilter === 'left' && note.hand === 'right')

          let noteColor = note.hand === 'right' ? 'var(--accent-rh)' : 'var(--accent-lh)'
          if (isMatched) noteColor = 'var(--accent-ok)'
          if (guideLevel === 'pure' && !isActive && !isMatched) {
            noteColor = 'var(--staff-ink)'
          }

          const isWhole = note.duration >= 4
          const isHalf = note.duration >= 2 && note.duration < 4
          const isDotted = note.duration === 1.5 || note.duration === 3
          const isEighth = note.duration < 1
          const isHollow = isWhole || isHalf

          // Stem direction: treble middle line B4 (34), bass middle line D3 (22)
          const midStep = note.clef === 'treble' ? 34 : 22
          const stemUp = pitch.diatonicStep < midStep
          const stemHeight = 30
          const stemX = stemUp ? x + 5.6 : x - 5.6
          const stemY2 = stemUp ? y - stemHeight : y + stemHeight

          const sign = signs.get(note.id)

          const landmark = isLandmarkMidi(note.midi, note.clef)
          const staffBottom = note.clef === 'treble' ? trebleBottom : bassBottom
          const landmarkY = Math.max(staffBottom + 20, y + 18)

          return (
            <g
              key={note.id}
              opacity={isDimmed ? 0.28 : 1}
              onClick={(ev) => {
                if (onNoteClick) {
                  ev.stopPropagation()
                  onNoteClick(note)
                }
              }}
              className={onNoteClick ? 'cursor-pointer' : undefined}
            >
              {/* Active highlight halo */}
              {isActive && <circle cx={x} cy={y} r={14} fill={noteColor} opacity={0.18} />}

              {/* Landmark gentle beacon in Lv.2 */}
              {guideLevel === 'landmark' && landmark.isLandmark && (
                <g>
                  <circle
                    cx={x}
                    cy={y}
                    r={10.5}
                    fill="none"
                    stroke="var(--accent-lh)"
                    strokeWidth={1.3}
                    strokeDasharray="2.5 2"
                    opacity={0.85}
                  />
                  <text
                    x={x}
                    y={landmarkY}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={700}
                    fill="var(--accent-lh)"
                  >
                    {landmark.label}
                  </text>
                </g>
              )}

              {/* Ledger lines */}
              {ledgers.map((ls) => {
                const ly = getYForStep(ls, note.clef, singleClef)
                return (
                  <line
                    key={`${note.id}-ledger-${ls}`}
                    x1={x - 10.5}
                    y1={ly}
                    x2={x + 10.5}
                    y2={ly}
                    stroke="var(--staff-line)"
                    strokeWidth={1.25}
                  />
                )
              })}

              {/* Accidental */}
              {sign && (
                <text
                  x={x - 13}
                  y={y + 5}
                  textAnchor="middle"
                  fontSize={17}
                  fontWeight={600}
                  fill={noteColor}
                >
                  {sign}
                </text>
              )}

              {/* Notehead */}
              <ellipse
                cx={x}
                cy={y}
                rx={isWhole ? 7.2 : 6.2}
                ry={4.7}
                transform={isWhole ? undefined : `rotate(-18 ${x} ${y})`}
                fill={isHollow ? 'var(--staff-paper)' : noteColor}
                stroke={noteColor}
                strokeWidth={isHollow ? 2.1 : 1.1}
              />

              {/* Augmentation Dot */}
              {isDotted && (
                <circle
                  cx={x + 10.5}
                  cy={pitch.diatonicStep % 2 === 0 ? y - 3 : y}
                  r={2.1}
                  fill={noteColor}
                />
              )}

              {/* Stem */}
              {!isWhole && (
                <line
                  x1={stemX}
                  y1={y}
                  x2={stemX}
                  y2={stemY2}
                  stroke={noteColor}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                />
              )}

              {/* Eighth note flag */}
              {isEighth && (
                <path
                  d={
                    stemUp
                      ? `M ${stemX} ${stemY2} C ${stemX + 8} ${stemY2 + 4}, ${stemX + 10} ${stemY2 + 12}, ${stemX + 4} ${stemY2 + 19}`
                      : `M ${stemX} ${stemY2} C ${stemX + 8} ${stemY2 - 4}, ${stemX + 10} ${stemY2 - 12}, ${stemX + 4} ${stemY2 - 19}`
                  }
                  fill="none"
                  stroke={noteColor}
                  strokeWidth={1.9}
                  strokeLinecap="round"
                />
              )}
            </g>
          )
        })}

        {/* Collision-free grouped labels & fingerings per (beat, clef) */}
        {guideLevel === 'full' &&
          groupLabels.map((g) => {
            const x = beatToX(g.beat)
            const staffTop = g.clef === 'treble' ? trebleTop : bassTop
            const staffBottom = g.clef === 'treble' ? trebleBottom : bassBottom
            const color = g.isMatched
              ? 'var(--accent-ok)'
              : g.hand === 'right'
                ? 'var(--accent-rh)'
                : 'var(--accent-lh)'

            // Dynamically clear even low ledger-line notes (C4 in treble, F2/E2 in bass)
            const labelY = Math.max(staffBottom + 20, g.maxY + 18)
            const trebleFingerY = Math.max(46, Math.min(staffTop - 13, g.minY - 13))
            const bassFingerY = Math.min(svgHeight - 22, labelY + 14)
            const fingerWidth = Math.max(15, (g.fingerText?.length ?? 0) * 5 + 5)

            return (
              <g key={`lbl-${g.key}`} opacity={g.isDimmed ? 0.28 : 1}>
                <text
                  x={x}
                  y={labelY}
                  textAnchor="middle"
                  fontSize={g.text.length > 6 ? 10 : 11}
                  fontWeight={700}
                  fill={color}
                >
                  {g.text}
                </text>
                {g.fingerText && (
                  <g transform={`translate(${x} ${g.clef === 'treble' ? trebleFingerY : bassFingerY})`}>
                    <rect
                      x={-fingerWidth / 2}
                      y={-11}
                      width={fingerWidth}
                      height={15}
                      rx={7}
                      fill={g.hand === 'right' ? 'var(--accent-rh-soft)' : 'var(--accent-lh-soft)'}
                    />
                    <text textAnchor="middle" fontSize={10} fontWeight={700} fill={color}>
                      {g.fingerText}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
      </svg>
    </div>
  )
}
