import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getLaptopKey, LAPTOP_KEY_OFFSETS } from '../lib/musicTheory'
import { midiManager } from '../lib/midiManager'
import { pianoAudio } from '../lib/pianoAudio'

// Physical MIDI sound is handled once in App. All three sources reach the same judge.
export function useLearningKeys(onPress: (midi: number) => void) {
  const judge = useRef(onPress)
  useLayoutEffect(() => {
    judge.current = onPress
  }, [onPress])
  const [pressed, setPressed] = useState(new Set<number>())

  const down = (midi: number, midiDevice = false) => {
    if (!midiDevice) pianoAudio.noteOn(midi, 0.78)
    setPressed((prev) => new Set(prev).add(midi))
    judge.current(midi)
  }
  const up = (midi: number, midiDevice = false) => {
    if (!midiDevice) pianoAudio.noteOff(midi)
    setPressed((prev) => {
      const next = new Set(prev)
      next.delete(midi)
      return next
    })
  }
  useEffect(() => {
    const held = new Set<number>()
    const press = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return
      if (
        e.target instanceof Element &&
        e.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')
      )
        return
      if (document.querySelector('[role="dialog"], dialog[open]')) return
      const key = getLaptopKey(e)
      if (!key) return
      const midi = 48 + LAPTOP_KEY_OFFSETS[key]
      e.preventDefault()
      if (held.has(midi)) return
      held.add(midi)
      down(midi)
    }
    const release = (e: KeyboardEvent) => {
      const midi = 48 + LAPTOP_KEY_OFFSETS[getLaptopKey(e)]
      if (held.delete(midi)) up(midi)
    }
    const clear = () => {
      held.forEach((midi) => pianoAudio.noteOff(midi))
      held.clear()
      setPressed(new Set())
    }
    const unsubscribe = midiManager.subscribe({
      onNoteOn: (midi) => {
        if (!document.querySelector('[role="dialog"], dialog[open]')) down(midi, true)
      },
      onNoteOff: (midi) => up(midi, true),
    })
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', clear)
    return () => {
      unsubscribe()
      held.forEach((midi) => pianoAudio.noteOff(midi))
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', clear)
    }
  }, [])
  return { pressedMidis: pressed, onKeyDown: down, onKeyUp: up }
}

// Demos stop when the learner changes lessons or starts a different example.
export function useDemoQueue() {
  const timers = useRef<number[]>([])
  const stop = () => {
    timers.current.forEach((id) => window.clearTimeout(id))
    timers.current = []
  }
  useEffect(() => stop, [])
  const schedule = (run: () => void, ms: number) => {
    timers.current.push(window.setTimeout(run, ms))
  }
  return { stop, schedule }
}
