import { useCallback, useEffect, useRef, useState } from 'react'
import type { Song } from '../types/music'
import { pianoAudio } from '../lib/pianoAudio'

export function usePreview() {
  const [playing, setPlaying] = useState('')
  const timers = useRef<number[]>([])
  const stop = useCallback(() => {
    if (!timers.current.length) return
    timers.current.forEach((id) => clearTimeout(id))
    timers.current = []
    pianoAudio.stopAll()
    setPlaying('')
  }, [])
  useEffect(() => {
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('blur', stop)
      stop()
    }
  }, [stop])
  function toggle(song: Song, start = 1, end = 2) {
    stop()
    if (playing === song.id) return
    pianoAudio.ensureContext()
    const offset = (start - 1) * song.timeSignature[0],
      limit = end * song.timeSignature[0],
      sec = 60 / song.bpm
    setPlaying(song.id)
    for (const n of song.notes) {
      if (n.startBeat >= offset && n.startBeat < limit) {
        timers.current.push(
          window.setTimeout(
            () => pianoAudio.noteOn(n.midi, n.hand === 'left' ? 0.47 : 0.74, n.duration * sec * 0.92),
            (n.startBeat - offset) * sec * 1000
          )
        )
      }
    }
    timers.current.push(window.setTimeout(stop, (limit - offset) * sec * 1000))
  }
  return { playing, toggle }
}
