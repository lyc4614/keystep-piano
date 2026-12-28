import { useCallback, useEffect, useRef, useState } from 'react'
import type { Song } from '../types/music'
import { pianoAudio } from '../lib/pianoAudio'
import { expression } from '../lib/interpretation'

export function usePreview() {
  const [playing, setPlaying] = useState('')
  const timer = useRef<number | null>(null)
  const stop = useCallback(() => {
    if (timer.current == null) return
    window.clearTimeout(timer.current)
    timer.current = null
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
    if (playing === song.id || !pianoAudio.ensureContext()) return
    const offset = (start - 1) * song.timeSignature[0],
      limit = end * song.timeSignature[0],
      sec = 60 / song.bpm
    setPlaying(song.id)
    const notes = song.notes
      .filter((n) => n.startBeat >= offset && n.startBeat < limit)
      .map((n) => {
        const { velocity, length } = expression(song, n)
        return {
          midi: n.midi,
          at: (n.startBeat - offset) * sec,
          velocity,
          duration: Math.min(length, limit - n.startBeat) * sec,
        }
      })
    void pianoAudio.preview(notes).then((started) => {
      if (!started) return
      timer.current = window.setTimeout(stop, (limit - offset) * sec * 1000 + 350)
    })
    // Also allow cancellation while the first required layers are decoding.
    timer.current = 0
  }
  return { playing, toggle }
}
