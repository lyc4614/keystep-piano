import React, { useLayoutEffect, useMemo, useRef } from 'react'
import type { Clef, GuideLevel, HandFilter, NoteEvent } from '../types/music'
import { staffRests, type StaffRest } from '../lib/notation'
import {
  engrave,
  scoreGrid,
  staffLayout,
  staffY,
  SPACE,
  STAFF_HEIGHT,
  type NoteColumn,
} from '../lib/engraving'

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

function Accidental({ sign, x, y }: { sign: string; x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="currentColor">
      {sign === '♯' ? (
        <>
          <path d="M-2.5 -9V10M2.5 -10V9" fill="none" stroke="currentColor" strokeWidth={1.2} />
          <path d="M-5 -4L5 -7V-4L-5 -1ZM-5 4L5 1V4L-5 7Z" />
        </>
      ) : sign === '♭' ? (
        <path fillRule="evenodd" d="M-3 -13H-1.6V-2C5 -7 8 1 -3 6ZM-1.6 4C3.5 0 2 -4 -1.6 -1Z" />
      ) : (
        <path d="M-3.5 -10H-2V-3L3.5 -5V10H2V3L-3.5 5ZM-2 2L2 .5V-2L-2 -.5Z" fillRule="evenodd" />
      )}
    </g>
  )
}

type Row = ReturnType<typeof staffLayout>['rows'][number]
function Header({
  rows,
  width,
  sharps,
  meter,
}: {
  rows: Row[]
  width: number
  sharps: number
  meter: [number, number]
}) {
  const top = rows[0].y
  const bottom = rows[rows.length - 1].y + STAFF_HEIGHT
  const mid = (top + bottom) / 2
  return (
    <>
      {rows.length === 2 && (
        <>
          <line x1={21} x2={21} y1={top} y2={bottom} stroke="var(--staff-ink)" strokeWidth={1.4} />
          <path
            d={`M18 ${top} C5 ${top + 23},20 ${mid - 14},7 ${mid} C20 ${mid + 14},5 ${bottom - 23},18 ${bottom} C11 ${bottom - 22},24 ${mid + 14},9 ${mid} C24 ${mid - 14},11 ${top + 22},18 ${top}Z`}
            fill="var(--staff-ink)"
          />
        </>
      )}
      {rows.map(({ clef, y }) => {
        const steps =
          clef === 'treble'
            ? sharps > 0
              ? TREBLE_SHARP_STEPS
              : TREBLE_FLAT_STEPS
            : sharps > 0
              ? BASS_SHARP_STEPS
              : BASS_FLAT_STEPS
        return (
          <g key={clef} transform={`translate(0 ${y})`} color="var(--staff-ink)">
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={i}
                x1={rows.length === 2 ? 21 : 10}
                x2={width}
                y1={i * SPACE}
                y2={i * SPACE}
                stroke="var(--staff-line)"
              />
            ))}
            <g transform={rows.length === 2 ? undefined : 'translate(-8 0)'}>
              {clef === 'treble' ? (
                <g transform={`translate(28, ${-16})`}>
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
              ) : (
                <g transform={`translate(29, ${0})`}>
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
            </g>
            {steps.slice(0, Math.abs(sharps)).map((step, i) => (
              <Accidental
                key={i}
                x={width - 26 - (Math.abs(sharps) - 1 - i) * 12}
                y={staffY(step, clef)}
                sign={sharps > 0 ? '♯' : '♭'}
              />
            ))}
            <g
              fill="currentColor"
              fontFamily="Georgia, serif"
              fontWeight="700"
              fontSize={21}
              textAnchor="middle"
            >
              <text x={width - 12} y={18}>
                {meter[0]}
              </text>
              <text x={width - 12} y={40}>
                {meter[1]}
              </text>
            </g>
          </g>
        )
      })}
    </>
  )
}

function noteMask(group: NoteColumn, ids?: Set<string>) {
  return ids ? group.heads.reduce((m, h, i) => (ids.has(h.note.id) ? m | (1 << i) : m), 0) : 0
}

interface GlyphProps {
  column: NoteColumn
  row: Row
  grid: ReturnType<typeof scoreGrid>
  active: number
  matched: number
  guide: GuideLevel
  solfege: boolean
  dimmed: boolean
  onPick?: GrandStaffProps['onNoteClick']
}

const Glyph = React.memo(function Glyph({
  column: c,
  row,
  grid,
  active,
  matched,
  guide,
  solfege,
  dimmed,
  onPick,
}: GlyphProps) {
  const x = grid.xAt(c.beat)
  const handColor = c.hand === 'right' ? 'var(--accent-rh)' : 'var(--accent-lh)'
  const ink = guide === 'pure' ? 'var(--staff-ink)' : handColor
  const done = matched === (1 << c.heads.length) - 1
  const color = done ? 'var(--accent-ok)' : active ? handColor : ink
  const whole = c.duration >= 4
  const hollow = c.duration >= 2
  const label =
    guide === 'full'
      ? c.heads.map((h) => (solfege ? h.pitch.solfege : h.pitch.displayName)).join('·')
      : guide === 'landmark'
        ? c.heads.flatMap((h) => (h.landmark ? [h.landmark] : [])).join('·')
        : ''
  const fingerWidth = Math.max(16, c.fingers.length * 6 + 6)
  const labelWidth = Math.min(62, label.length * 7)
  return (
    <g transform={`translate(${x} 0)`} opacity={dimmed ? 0.32 : 1} color={color}>
      {c.ledgers.map((y) => (
        <line
          key={y}
          x1={Math.min(...c.heads.map((h) => h.dx)) - 11}
          x2={Math.max(...c.heads.map((h) => h.dx)) + 11}
          y1={y}
          y2={y}
          stroke="var(--staff-ink)"
          strokeWidth={1.2}
        />
      ))}
      {!whole && (
        <line
          x1={c.stemX}
          x2={c.stemX}
          y1={c.stemStart}
          y2={c.stemEnd}
          stroke="currentColor"
          strokeWidth={1.5}
        />
      )}
      {c.beamTo && (
        <line
          x1={c.stemX - 0.7}
          x2={grid.xAt(c.beamTo.beat) - x + c.stemX + 0.7}
          y1={c.stemEnd}
          y2={c.beamTo.y}
          stroke={ink}
          strokeWidth={4.5}
        />
      )}
      {!c.beamed && c.duration === 0.5 && (
        <path
          transform={`translate(${c.stemX} ${c.stemEnd}) scale(1 ${c.up ? 1 : -1})`}
          d="M-.7 0 H.7 C2 7 15 10 8 22 L7.1 22 C11 12 4 10 -.7 8Z"
          fill="currentColor"
        />
      )}
      {c.heads.map(({ note, y, dx, sign, signX, dotY, landmark }, index) => {
        const current = active & (1 << index)
        const noteColor = matched & (1 << index) ? 'var(--accent-ok)' : current ? handColor : ink
        return (
          <g
            key={note.id}
            color={noteColor}
            className={onPick ? 'cursor-pointer' : undefined}
            onClick={
              onPick
                ? (ev) => {
                    ev.stopPropagation()
                    onPick(note)
                  }
                : undefined
            }
          >
            {onPick && <circle cx={dx} cy={y} r={c.heads.length > 1 ? 7 : 13} fill="transparent" />}
            {!!current && <circle cx={dx} cy={y} r={13} fill="currentColor" opacity={0.18} />}
            {guide === 'landmark' && landmark && (
              <circle
                cx={dx}
                cy={y}
                r={10}
                stroke="var(--accent-lh)"
                strokeWidth={1.3}
                strokeDasharray="2.5 2"
                fill="none"
              />
            )}
            {sign && <Accidental sign={sign} x={signX} y={y} />}
            <ellipse
              cx={dx}
              cy={y}
              rx={whole ? 7.4 : 6.6}
              ry={4.9}
              transform={whole ? undefined : `rotate(-19 ${dx} ${y})`}
              fill="currentColor"
            />
            {hollow && (
              <ellipse
                cx={dx}
                cy={y}
                rx={whole ? 3.3 : 5.25}
                ry={whole ? 4.3 : 2.35}
                transform={`rotate(${whole ? -24 : -28} ${dx} ${y})`}
                fill="var(--staff-paper)"
              />
            )}
            {(c.duration === 1.5 || c.duration === 3) && (
              <circle cx={c.dotX} cy={dotY} r={1.85} fill="currentColor" />
            )}
          </g>
        )
      })}
      {label && (
        <text
          x={Math.max(0, labelWidth / 2 + 2 - x)}
          y={row.labelY}
          fontSize={guide === 'landmark' ? 10 : label.length > 6 ? 10.5 : 11.5}
          fill={guide === 'landmark' ? 'var(--accent-lh)' : 'currentColor'}
          textAnchor="middle"
          fontWeight={650}
        >
          {label}
        </text>
      )}
      {guide === 'full' && c.fingers && (
        <g transform={`translate(0 ${row.fingerY})`}>
          <rect
            x={-fingerWidth / 2}
            y={-11}
            width={fingerWidth}
            height={15}
            rx={7}
            fill={c.hand === 'right' ? 'var(--accent-rh-soft)' : 'var(--accent-lh-soft)'}
          />
          <text textAnchor="middle" fontSize={10.5} fontWeight={700} fill="currentColor">
            {c.fingers}
          </text>
        </g>
      )}
    </g>
  )
})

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

  const full = guideLevel === 'full'
  const { rows, height, grid, rests, chords, hints } = useMemo(() => {
    const clefs: Clef[] = singleClef ? [singleClef] : ['treble', 'bass']
    const visible = notes.filter((n) => clefs.includes(n.clef))
    const columns = engrave(visible, beatsPerMeasure, keySigSharps)
    const chords = new Map<number, string>(),
      hints = new Map<number, string>()
    for (const n of visible) {
      if (full && n.chordSymbol) chords.set(n.startBeat, n.chordSymbol)
      if (full && !compact && n.hint) hints.set(n.startBeat, n.hint)
    }
    const grid = scoreGrid(visible, beatsPerMeasure, totalMeasures, columns)
    const layout = staffLayout(columns, clefs, full, guideLevel === 'landmark', hints.size > 0)
    const rests = compact
      ? []
      : layout.rows.flatMap((row) =>
          staffRests(visible, row.clef, beatsPerMeasure, totalMeasures).map((rest) => ({ rest, row }))
        )
    return { ...layout, grid, rests, chords, hints }
  }, [notes, beatsPerMeasure, keySigSharps, singleClef, totalMeasures, compact, full, guideLevel])
  const headerWidth = (singleClef ? 76 : 84) + Math.abs(keySigSharps) * 12
  const width = grid.width + 12 + (compact ? headerWidth : 0)
  const top = rows[0].y
  const bottom = rows[rows.length - 1].y + STAFF_HEIGHT
  const playheadX = grid.xAt(currentBeat)
  const bar = Math.min(totalMeasures - 1, Math.max(0, Math.floor(currentBeat / beatsPerMeasure)))

  // Keep the key signature visible even when a phone shows just one measure.
  // Snap by measure on phones instead of queuing smooth scrolls on every animation frame.
  const lastFollow = useRef(() => {})
  useLayoutEffect(() => {
    const el = scrollContainerRef.current
    if (!el || compact) return
    const follow = () => {
      const view = el.clientWidth - headerWidth
      if (view <= 0) return
      const left = el.scrollLeft
      if (playheadX < left + 20 || playheadX > left + view - 30) {
        const measureStart = grid.bars[bar]
        el.scrollLeft =
          grid.bars[bar + 1] - measureStart <= view ? measureStart : Math.max(0, playheadX - view * 0.28)
      }
    }
    lastFollow.current = follow
    follow()
  }, [bar, grid, playheadX, headerWidth, compact])
  useLayoutEffect(() => {
    if (!scrollContainerRef.current || compact) return
    const observer = new ResizeObserver(() => lastFollow.current())
    observer.observe(scrollContainerRef.current)
    return () => observer.disconnect()
  }, [compact])
  const latestPick = useRef(onNoteClick)
  useLayoutEffect(() => {
    latestPick.current = onNoteClick
  }, [onNoteClick])
  const pick = React.useCallback((note: NoteEvent) => latestPick.current?.(note), [])
  function seek(event: React.MouseEvent<SVGSVGElement>) {
    if (!onSeekBeat) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - rect.left) * width) / rect.width - (compact ? headerWidth : 0)
    if (x >= 0) onSeekBeat(grid.beatAt(x))
  }
  const header = <Header rows={rows} width={headerWidth} sharps={keySigSharps} meter={timeSignature} />
  return (
    <div
      ref={scrollContainerRef}
      className="w-full overflow-x-auto rounded-2xl border select-none"
      style={{
        backgroundColor: 'var(--staff-paper)',
        borderColor: 'var(--border-subtle)',
        display: compact ? 'block' : 'flex',
        overscrollBehaviorX: 'contain',
      }}
    >
      {!compact && (
        <svg
          aria-hidden
          width={headerWidth}
          height={height}
          style={{ flex: 'none', position: 'sticky', left: 0, zIndex: 1, background: 'var(--staff-paper)' }}
        >
          {header}
        </svg>
      )}
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={compact ? { maxWidth: '100%', height: 'auto' } : { flex: 'none' }}
        className={onSeekBeat ? 'block cursor-pointer' : 'block'}
        onClick={seek}
      >
        {compact && header}
        <g transform={`translate(${compact ? headerWidth : 0} 0)`}>
          {loopRange && (
            <rect
              x={grid.bars[loopRange[0] - 1]}
              y={4}
              width={grid.bars[loopRange[1]] - grid.bars[loopRange[0] - 1]}
              height={height - 8}
              fill="var(--accent-rh)"
              opacity={0.065}
              rx={7}
            />
          )}
          {rows.map((row) => (
            <g key={row.clef}>
              {[0, 1, 2, 3, 4].map((i) => (
                <line
                  key={i}
                  x1={0}
                  x2={grid.width}
                  y1={row.y + i * SPACE}
                  y2={row.y + i * SPACE}
                  stroke="var(--staff-line)"
                />
              ))}
            </g>
          ))}
          {grid.bars.map((x, i) => (
            <g key={i} transform={`translate(${x} 0)`}>
              <line
                y1={top}
                y2={bottom}
                stroke={i === totalMeasures ? 'var(--staff-ink)' : 'var(--staff-line)'}
                strokeWidth={i === totalMeasures ? 3 : 1.15}
              />
              {i === totalMeasures ? (
                <line x1={-6} x2={-6} y1={top} y2={bottom} stroke="var(--staff-ink)" />
              ) : (
                <text
                  x={5}
                  y={15}
                  fontSize={11}
                  fontWeight={650}
                  fill={i === bar && !compact ? 'var(--accent-rh)' : 'var(--text-muted)'}
                >
                  {i + 1}
                </text>
              )}
            </g>
          ))}
          {[...chords].map(([beat, symbol]) => (
            <text
              key={beat}
              x={grid.xAt(beat)}
              y={30}
              fontSize={13}
              textAnchor="middle"
              fontWeight={700}
              fill="var(--accent-lh)"
            >
              {symbol}
            </text>
          ))}
          {[...hints].map(([beat, hint]) => (
            <text
              key={beat}
              x={Math.min(grid.width - hint.length * 11, grid.xAt(beat) - 16)}
              y={height - 9}
              fontSize={11}
              fill="var(--text-muted)"
            >
              {hint}
            </text>
          ))}
          {!compact && (
            <g pointerEvents="none" fill="var(--accent-rh)">
              <rect
                x={playheadX - 9}
                y={top - 6}
                width={18}
                height={bottom - top + 12}
                rx={6}
                opacity={0.1}
              />
              <path d={`M${playheadX - 4} ${top - 7}h8l-4 5Z`} />
              <line
                x1={playheadX}
                x2={playheadX}
                y1={top}
                y2={bottom}
                stroke="var(--accent-rh)"
                strokeWidth={1.4}
                opacity={0.55}
              />
            </g>
          )}
          {rests.map(({ row, rest }) => {
            const i = Math.floor(rest.startBeat / beatsPerMeasure)
            const x = rest.fullMeasure ? (grid.bars[i] + grid.bars[i + 1]) / 2 : grid.xAt(rest.startBeat)
            return (
              <g
                key={row.clef + rest.startBeat}
                color="var(--staff-ink)"
                fill="var(--staff-ink)"
                opacity={
                  handFilter === 'both' || (row.clef === 'treble') === (handFilter === 'right') ? 1 : 0.32
                }
              >
                <Rest top={row.y} x={x} rest={rest} />
              </g>
            )
          })}
          {rows.map((row) => (
            <g key={row.clef} transform={`translate(0 ${row.y})`}>
              {row.groups.map((c) => (
                <Glyph
                  key={c.beat}
                  column={c}
                  row={row}
                  grid={grid}
                  active={noteMask(c, activeNoteIds)}
                  matched={noteMask(c, matchedNoteIds)}
                  guide={guideLevel}
                  solfege={showSolfege}
                  dimmed={handFilter !== 'both' && c.hand !== handFilter}
                  onPick={onNoteClick ? pick : undefined}
                />
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  )
}
