import type {
  GuideLevel,
  HandFilter,
  NoteEvent,
  PracticeMode,
  PracticePreset,
  PracticeSession,
  Song,
} from '../types/music'

export interface PracticeSettings {
  mode: PracticeMode
  hand: HandFilter
  speed: number
  guide: GuideLevel
  start: number
  end: number
  loop: boolean
}

export function settingsFor(song: Song, guide: GuideLevel, preset?: PracticePreset): PracticeSettings {
  const start = Math.max(1, Math.min(song.totalMeasures, Math.floor(preset?.start || 1)))
  const end = Math.max(start, Math.min(song.totalMeasures, Math.floor(preset?.end || song.totalMeasures)))
  const hands = availableHands(song, start, end)
  return {
    mode: preset?.mode ?? 'wait',
    hand: hands.length === 1 ? hands[0] : (preset?.hand ?? 'both'),
    speed: Math.min(1.2, Math.max(0.4, preset?.speed || 0.75)),
    guide: preset?.guide ?? guide,
    start,
    end,
    loop: false,
  }
}

export function availableHands(song: Song, start: number, end: number) {
  const meter = song.timeSignature[0]
  return [
    ...new Set(
      song.notes
        .filter((n) => n.startBeat >= (start - 1) * meter && n.startBeat < end * meter)
        .map((n) => n.hand)
    ),
  ]
}

export function buildPlan(song: Song, settings: PracticeSettings, seek?: number) {
  const meter = song.timeSignature[0]
  const from = (settings.start - 1) * meter
  const end = settings.end * meter
  const start = Math.max(from, Math.min(seek ?? from, end))
  const notes = song.notes
    .filter((n) => n.startBeat >= start && n.startBeat < end)
    .sort((a, b) => a.startBeat - b.startBeat)
  const user = (n: NoteEvent) => settings.hand === 'both' || settings.hand === n.hand
  const targets = notes.filter(user)
  const backing = settings.mode === 'listen' ? notes : notes.filter((n) => !user(n))
  const groups = new Map<number, NoteEvent[]>()
  for (const note of targets) {
    const group = groups.get(note.startBeat) ?? []
    group.push(note)
    groups.set(note.startBeat, group)
  }
  const steps = [...groups].map(([beat, chord]) => ({
    beat,
    chord,
    backing: backing.filter((n) => n.startBeat === beat),
  }))
  const fullSong =
    start === 0 &&
    end === meter * song.totalMeasures &&
    targets.length === song.notes.length &&
    targets.length > 0
  return {
    song,
    settings,
    meter,
    start,
    end,
    targets,
    steps,
    backing,
    fullSong,
    beatMs: 60000 / (song.bpm * settings.speed),
  }
}

export type PracticePlan = ReturnType<typeof buildPlan>

interface Bar {
  measure: number
  wrong: number
  missed: number
  early: number
  late: number
  longestMs: number
  correct: number
  onTime: number
}

export interface Review {
  session: PracticeSession
  bars: Bar[]
  onTime: number
}

const emptyBar = (measure: number): Bar => ({
  measure,
  wrong: 0,
  missed: 0,
  early: 0,
  late: 0,
  longestMs: 0,
  correct: 0,
  onTime: 0,
})

function trouble(b: Bar) {
  return (
    (b.missed + b.wrong) * 3 + b.early + b.late + (b.longestMs > 3000 ? Math.min(2, b.longestMs / 3000) : 0)
  )
}

function describe(bar: Bar) {
  if (bar.missed > 0) return '漏了 ' + bar.missed + ' 个音'
  if (bar.wrong > 0) return '按错 ' + bar.wrong + ' 次'
  if (bar.early > bar.late) return '有 ' + bar.early + ' 个音抢拍'
  if (bar.late > bar.early) return '有 ' + bar.late + ' 个音拖拍'
  if (bar.early + bar.late) return '有 ' + (bar.early + bar.late) + ' 个音落键不稳'
  return '最久停顿 ' + (bar.longestMs / 1000).toFixed(1) + ' 秒'
}

// One instance per take. MIDI chords can arrive within a single React render.
// Deduplication, timing and step advancement must happen synchronously here.
export class PracticeTake {
  readonly plan: PracticePlan
  readonly matched = new Set<string>()
  readonly bars = new Map<number, Bar>()
  index = 0
  private lastStepMs = 0

  constructor(plan: PracticePlan) {
    this.plan = plan
    for (const n of plan.targets) this.bar(n.startBeat)
  }

  get currentStep() {
    return this.plan.steps[this.index]
  }

  private bar(beat: number) {
    const measure = Math.floor(beat / this.plan.meter) + 1
    let row = this.bars.get(measure)
    if (!row) {
      row = emptyBar(measure)
      this.bars.set(measure, row)
    }
    return row
  }

  // elapsedMs excludes pauses and the count-in. Negative values are lead-in.
  strike(midi: number, elapsedMs: number): 'hit' | 'wrong' | 'ignore' {
    const { settings, targets, start, end, beatMs } = this.plan
    if (settings.mode === 'listen' || !targets.length) return 'ignore'
    if (settings.mode === 'wait') {
      const step = this.currentStep
      if (!step) return 'ignore'
      const note = step.chord.find((n) => n.midi === midi && !this.matched.has(n.id))
      const result = this.bar(step.beat)
      if (!note) {
        if (step.chord.some((n) => n.midi === midi)) return 'ignore'
        result.wrong++
        return 'wrong'
      }
      result.correct++
      this.matched.add(note.id)
      if (step.chord.every((n) => this.matched.has(n.id))) {
        result.longestMs = Math.max(result.longestMs, elapsedMs - this.lastStepMs)
        this.lastStepMs = elapsedMs
        this.index++
      }
      return 'hit'
    }

    const windowMs = Math.min(240, beatMs * 0.45)
    const nowBeat = start + elapsedMs / beatMs
    if (elapsedMs < -windowMs || nowBeat >= end) return 'ignore'
    let candidate: NoteEvent | undefined
    let offset = Infinity
    for (const note of targets) {
      if (note.midi !== midi || this.matched.has(note.id)) continue
      const diff = elapsedMs - (note.startBeat - start) * beatMs
      if (Math.abs(diff) <= windowMs && Math.abs(diff) < Math.abs(offset)) {
        candidate = note
        offset = diff
      }
    }
    if (!candidate) {
      if (elapsedMs < 0) return 'ignore'
      this.bar(nowBeat).wrong++
      return 'wrong'
    }
    this.matched.add(candidate.id)
    const result = this.bar(candidate.startBeat)
    result.correct++
    if (Math.abs(offset) <= Math.min(110, beatMs * 0.18)) result.onTime++
    else if (offset < 0) result.early++
    else result.late++
    return 'hit'
  }

  review(elapsedMs: number): Review | null {
    const { targets, fullSong, settings, song, meter } = this.plan
    const { guide, mode, hand, speed } = settings
    if (!targets.length || mode === 'listen') return null
    const snapshot = new Map([...this.bars].map(([num, row]) => [num, { ...row }]))
    for (const note of targets) {
      if (!this.matched.has(note.id)) snapshot.get(Math.floor(note.startBeat / meter) + 1)!.missed++
    }
    const bars = [...snapshot.values()].sort((a, b) => a.measure - b.measure)
    const weak = bars.filter((b) => trouble(b) > 0).sort((a, b) => trouble(b) - trouble(a))[0]
    const correct = this.matched.size
    const wrong = bars.reduce((sum, b) => sum + b.wrong, 0)
    const onTime = bars.reduce((sum, b) => sum + b.onTime, 0)
    const accuracy = Math.round((100 * correct) / (targets.length + wrong))
    const mastered =
      fullSong &&
      mode === 'playalong' &&
      speed >= 0.75 &&
      guide === 'pure' &&
      accuracy >= 90 &&
      onTime / targets.length >= 0.8
    return {
      bars,
      onTime,
      session: {
        songId: song.id,
        mode,
        hand,
        guide,
        speed,
        accuracy,
        correct,
        ...(mode === 'playalong' ? { onTime } : {}),
        wrong,
        start: Math.floor(this.plan.start / meter) + 1,
        end: settings.end,
        fromSeek: this.plan.start !== (settings.start - 1) * meter,
        target: targets.length,
        missed: targets.length - correct,
        fullSong,
        mastered,
        weakMeasure: weak?.measure,
        weakReason: weak ? describe(weak) : undefined,
        durationSec: Math.max(1, Math.round(elapsedMs / 1000)),
        at: new Date().toISOString(),
      },
    }
  }
}
