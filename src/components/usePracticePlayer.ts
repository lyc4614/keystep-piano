import { useLayoutEffect, useMemo, useReducer } from 'react'
import { midiManager } from '../lib/midiManager'
import { getLaptopKey, LAPTOP_KEY_OFFSETS } from '../lib/musicTheory'
import { pianoAudio } from '../lib/pianoAudio'
import { expression } from '../lib/interpretation'
import { buildPlan, PracticeTake, type PracticeSettings, type Review } from '../lib/practice'
import type { PracticeSession, Song } from '../types/music'

type Phase = 'ready' | 'playing' | 'paused' | 'finished'

/** Keep the clock and synchronous note stream independent of React's render cadence. */
type SaveTake = (session: PracticeSession, manualSeconds: number) => void
function createPlayer(
  song: Song,
  settings: PracticeSettings,
  save: SaveTake,
  readTimer: () => number,
  render: () => void
) {
  const { mode, loop } = settings
  const plan = buildPlan(song, settings)
  const { meter, start, end, beatMs } = plan
  const noTargets = mode !== 'listen' && plan.targets.length === 0
  const state = {
    take: new PracticeTake(plan),
    phase: 'ready' as Phase,
    beat: start,
    countIn: 0,
    review: null as Review | null,
    rounds: 0,
    pressed: new Set<number>(),
    wrong: new Set<number>(),
    click: true,
  }
  const down = new Set<string>()
  let frame = 0
  let wrongTimer = 0
  let origin = 0
  let elapsed = 0
  let manualSeconds = 0
  let firstTick: number | null = null
  function collectTicks() {
    if (firstTick != null) manualSeconds += readTimer() - firstTick
    firstTick = null
  }
  let lastClick = -1
  let backingCursor = 0
  let context: AudioContext | null = null
  // Use a single clock for the whole take, including the transition out of a suspended AudioContext.
  let audioClock = false
  const time = () => (audioClock && context ? context.currentTime * 1000 : performance.now())

  function reset(beat = start) {
    cancelAnimationFrame(frame)
    pianoAudio.stopAll()
    const section = beat === start ? plan : buildPlan(song, settings, beat)
    state.take = new PracticeTake(section)
    state.beat = mode === 'wait' ? (state.take.currentStep?.beat ?? beat) : beat
    state.phase = 'ready'
    state.countIn = 0
    state.review = null
    state.rounds = 0
    state.wrong.clear()
    elapsed = 0
    manualSeconds = 0
    firstTick = null
    backingCursor = 0
    render()
  }

  function pause() {
    if (state.phase !== 'playing') return
    elapsed = time() - origin
    // The scheduled notes just ahead of the playhead are cancelled on pause.
    const section = state.take.plan
    const next = section.backing.findIndex((n) => n.startBeat > section.start + elapsed / beatMs)
    backingCursor = next < 0 ? section.backing.length : next
    collectTicks()
    cancelAnimationFrame(frame)
    state.phase = 'paused'
    pianoAudio.stopAll()
    render()
  }

  function play() {
    if (noTargets) return
    if (state.phase === 'finished') reset()
    context = pianoAudio.ensureContext()
    audioClock = context?.state === 'running'
    if (state.phase === 'ready') {
      elapsed = mode === 'playalong' ? -meter * beatMs : 0
      lastClick = Math.floor(state.take.plan.start + elapsed / beatMs) - 1
    }
    state.phase = 'playing'
    origin = time() - elapsed
    firstTick = elapsed < 0 ? null : readTimer()
    if (mode !== 'wait') tick()
    render()
  }

  function toggle() {
    if (state.phase === 'playing') pause()
    else play()
  }

  function finish(ms: number) {
    collectTicks()
    const review = state.take.review(ms)
    if (review && review.session.correct + review.session.wrong > 0) save(review.session, manualSeconds)
    state.review = review
    state.rounds++
    if (!loop) {
      state.phase = 'finished'
      state.beat = end
      render()
      return
    }
    state.take = new PracticeTake(plan)
    manualSeconds = 0
    firstTick = readTimer()
    state.beat = mode === 'wait' ? state.take.currentStep.beat : start
    backingCursor = 0
    lastClick = start - 1
    origin = mode === 'wait' ? time() : origin + ms
    render()
  }

  // Absolute musical time keeps note matching independent of dropped animation frames.
  function tick() {
    if (state.phase !== 'playing') return
    const section = state.take.plan
    const ms = time() - origin
    if (ms >= 0 && firstTick == null) firstTick = readTimer()
    const length = (end - section.start) * beatMs
    if (ms >= length) {
      finish(length)
      if (!loop) return
      return tick()
    }
    const beat = section.start + ms / beatMs
    state.beat = Math.max(section.start, beat)
    state.countIn = Math.max(0, Math.ceil(-ms / beatMs))
    const whole = Math.floor(beat)
    if (whole > lastClick) {
      lastClick = whole
      if (ms < 0 || state.click) {
        pianoAudio.playMetronomeClick(ms < 0 ? state.countIn === meter : whole % meter === 0)
      }
    }
    // Queue a short horizon against the audio clock instead of relying on
    // frames to land exactly on beats. The score and judge still follow now.
    while (
      backingCursor < section.backing.length &&
      section.backing[backingCursor].startBeat <= beat + 110 / beatMs
    ) {
      const n = section.backing[backingCursor++]
      const { velocity, length } = expression(song, n)
      const duration = Math.min(end, n.startBeat + length) - Math.max(beat, n.startBeat)
      if (duration > 0)
        pianoAudio.schedule(
          [
            {
              midi: n.midi,
              velocity,
              duration: (duration * beatMs) / 1000,
              at: Math.max(0, ((n.startBeat - beat) * beatMs) / 1000),
            },
          ],
          0
        )
    }
    render()
    frame = requestAnimationFrame(tick)
  }

  function noteDown(midi: number, fromMidi = false) {
    if (!fromMidi) pianoAudio.playKey(midi)
    state.pressed.add(midi)
    render()
    if (mode === 'wait' && state.phase === 'ready') play()
    if (state.phase !== 'playing' || mode === 'listen') return
    const ms = time() - origin
    const take = state.take
    const before = take.currentStep
    const first = mode === 'wait' && before && before.chord.every((n) => !take.matched.has(n.id))
    const result = take.strike(midi, ms)
    if (result === 'wrong') {
      state.wrong.add(midi)
      window.clearTimeout(wrongTimer)
      wrongTimer = window.setTimeout(() => {
        state.wrong.clear()
        render()
      }, 340)
    }
    if (mode !== 'wait' || result !== 'hit') return
    if (first) before.backing.forEach((n) => pianoAudio.noteOn(n.midi, 0.5, Math.min(1.8, n.duration * 0.7)))
    if (!take.currentStep) finish(ms)
    else state.beat = take.currentStep.beat
  }

  function noteUp(midi: number, fromMidi = false) {
    if (!fromMidi) pianoAudio.noteOff(midi)
    state.pressed.delete(midi)
    render()
  }

  function seek(beat: number) {
    const target = Math.max(start, Math.min(beat, end - 0.5))
    if (mode === 'listen') return reset(target)
    if (mode === 'playalong') return reset(Math.min(target, plan.targets.at(-1)?.startBeat ?? start))
    const step = plan.steps.find((s) => s.beat >= target) ?? plan.steps.at(-1)
    if (step) reset(target === start ? start : step.beat)
  }

  function keyDown(e: KeyboardEvent) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (
      e.target instanceof Element &&
      e.target.closest('input,select,textarea,[contenteditable="true"],[role=dialog]')
    )
      return
    if (document.querySelector('[aria-modal=true],dialog[open]')) return
    if (e.code === 'Space') {
      if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return
      e.preventDefault()
      toggle()
    } else if (e.key === 'Shift') {
      pianoAudio.setSustain(true)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const next = Math.floor(Math.min(end - 0.01, state.beat) / meter) + (e.key === 'ArrowLeft' ? -1 : 1)
      seek(Math.min(end - meter, next * meter))
    } else {
      const key = getLaptopKey(e)
      if (!key || down.has(key)) return
      e.preventDefault()
      down.add(key)
      noteDown(48 + LAPTOP_KEY_OFFSETS[key])
    }
  }

  function keyUp(e: KeyboardEvent) {
    if (e.key === 'Shift') pianoAudio.setSustain(false)
    const key = getLaptopKey(e)
    if (key && down.delete(key)) noteUp(48 + LAPTOP_KEY_OFFSETS[key])
  }

  function clearHeld() {
    pianoAudio.setSustain(false)
    pianoAudio.stopAll()
    down.clear()
    state.pressed.clear()
  }

  function blur() {
    pause()
    clearHeld()
    render()
  }

  function subscribe() {
    const off = midiManager.subscribe({
      onNoteOn: (midi) => {
        if (!document.querySelector('dialog[open]')) noteDown(midi, true)
      },
      onNoteOff: (midi) => noteUp(midi, true),
    })
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', blur)
    return () => {
      off()
      cancelAnimationFrame(frame)
      window.clearTimeout(wrongTimer)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', blur)
      clearHeld()
    }
  }

  if (mode === 'wait') state.beat = state.take.currentStep?.beat ?? start
  return {
    plan,
    state,
    subscribe,
    reset,
    play,
    toggle,
    seek,
    noteDown,
    noteUp,
    noTargets,
    suspend: blur,
    toggleClick() {
      state.click = !state.click
      render()
    },
  }
}

export function usePracticePlayer(
  song: Song,
  settings: PracticeSettings,
  record: SaveTake,
  readTimer: () => number,
  blocked = false
) {
  const [, render] = useReducer((n) => n + 1, 0)
  const player = useMemo(
    () => createPlayer(song, settings, record, readTimer, render),
    [song, settings, record, readTimer]
  )
  useLayoutEffect(() => player.subscribe(), [player])
  useLayoutEffect(() => {
    if (blocked) player.suspend()
  }, [player, blocked])
  return player
}
