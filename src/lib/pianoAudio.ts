import type { AudioPreferences, TonePreset } from '../types/music'
import { grandBank, keyVelocity } from './grandBank.ts'
import { makeOutput, damperTime, releaseNoise, strike, type Voice, type PianoOutput } from './pianoVoices.ts'

export interface ScheduledNote {
  midi: number
  at: number
  duration: number
  velocity: number
}
interface Held {
  voice: Voice
  velocity: number
  downAt: number
  released: boolean
}

class PianoAudioEngine {
  private ctx: AudioContext | null = null
  private out: PianoOutput | null = null
  private active = new Map<number, Held>()
  private ringing = new Set<Voice>()
  private pedal = 0
  private preset: TonePreset = 'grand'
  private prefs: AudioPreferences = { volume: 85, room: 18, touch: 'balanced', keyNoise: true }
  private demo = 0

  ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      const ctx = new AudioCtx({ latencyHint: 'interactive' })
      this.ctx = ctx
      this.out = makeOutput(ctx)
      this.out.volume.gain.value = this.prefs.volume / 100
      this.out.room.gain.value = this.prefs.room * 0.007
      if (this.preset !== 'ep') grandBank.boot(ctx)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
    return this.ctx
  }

  setPreset(preset: TonePreset) {
    this.preset = preset
    if (this.ctx && preset !== 'ep') grandBank.boot(this.ctx)
  }
  getPreset() {
    return this.preset
  }
  configure(prefs: AudioPreferences) {
    this.prefs = prefs
    if (!this.out || !this.ctx) return
    this.out.volume.gain.setTargetAtTime(prefs.volume / 100, this.ctx.currentTime, 0.015)
    this.out.room.gain.setTargetAtTime(prefs.room * 0.007, this.ctx.currentTime, 0.03)
  }
  setSustain(value: boolean | number) {
    this.pedal = Math.max(0, Math.min(1, Number(value)))
    if (this.pedal >= 0.5) return
    for (const [midi, note] of this.active) {
      if (note.released) {
        note.voice.stop(damperTime(midi, this.pedal))
        this.active.delete(midi)
      }
    }
  }
  private play(midi: number, velocity: number, at: number) {
    if (!this.ctx || !this.out) return
    const voice = strike(this.ctx, this.out, grandBank, this.preset, midi, velocity, at)
    this.ringing.add(voice)
    voice.ended = () => {
      this.ringing.delete(voice)
      if (this.active.get(midi)?.voice === voice) this.active.delete(midi)
    }
    return voice
  }
  // Laptop keys are fixed velocity. MIDI retains the device's dynamics.
  playKey(midi: number, velocity?: number) {
    this.noteOn(midi, keyVelocity(this.prefs.touch, velocity))
  }
  noteOn(midi: number, velocity = 0.68, autoStopSec?: number) {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    if (autoStopSec && autoStopSec > 0) {
      this.play(midi, velocity, now)?.stop(damperTime(midi, 0), now + autoStopSec)
      return
    }
    const previous = this.active.get(midi)
    if (previous) previous.voice.stop(this.pedal >= 0.5 ? 0.75 : 0.085)
    if (this.active.size >= 48) {
      const [oldest, held] = this.active.entries().next().value!
      held.voice.stop(0.09)
      this.active.delete(oldest)
    }
    const voice = this.play(midi, velocity, now)
    if (voice) this.active.set(midi, { voice, velocity, downAt: now, released: false })
  }

  noteOff(midi: number) {
    const note = this.active.get(midi)
    if (!note || note.released || !this.ctx || !this.out) return
    note.released = true
    const held = this.ctx.currentTime - note.downAt
    if (note.voice.sampled && this.prefs.keyNoise && held > 0.055)
      releaseNoise(this.ctx, this.out, grandBank, midi, note.velocity, held)
    if (this.pedal < 0.5) {
      // A keyboard tap and screen-reader activation can end in the same frame.
      note.voice.stop(damperTime(midi, this.pedal), Math.max(this.ctx.currentTime, note.downAt + 0.045))
      this.active.delete(midi)
    }
  }
  stopAll() {
    this.demo++
    this.pedal = 0
    for (const voice of this.ringing) voice.stop(0.045)
    this.ringing.clear()
    this.active.clear()
  }
  schedule(notes: ScheduledNote[], lead = 0.015) {
    const ctx = this.ensureContext()
    if (!ctx) return
    const origin = ctx.currentTime + lead
    for (const n of notes) {
      const start = origin + n.at
      this.play(n.midi, n.velocity, start)?.stop(damperTime(n.midi, 0), start + n.duration)
    }
  }
  async preview(notes: ScheduledNote[]) {
    this.stopAll()
    const id = this.demo
    if (!this.ensureContext()) return false
    if (this.preset !== 'ep') {
      await Promise.race([
        Promise.all(
          notes.map((n) => grandBank.prepare([n.midi], [n.velocity + (this.preset === 'bright' ? 0.09 : 0)]))
        ),
        new Promise((resolve) => window.setTimeout(resolve, 1400)),
      ])
    }
    if (id !== this.demo) return false
    this.schedule(notes)
    return true
  }
  async audition(kind: 'touch' | 'pedal' | 'phrase' | 'chord') {
    const notes: ScheduledNote[] = []
    if (kind === 'touch') {
      for (const [i, v] of [0.27, 0.63, 0.97].entries())
        notes.push({ midi: 60, at: i * 1.12, duration: 0.78, velocity: v })
    } else if (kind === 'pedal') {
      for (const offset of [0, 2.5])
        [48, 55, 64, 72].forEach((midi, i) =>
          notes.push({
            midi,
            at: offset + i * 0.36,
            duration: offset ? 2.17 - i * 0.36 : 0.24,
            velocity: 0.64,
          })
        )
    } else if (kind === 'phrase') {
      const phrase = [64, 64, 65, 67, 67, 65, 64, 62]
      const levels = [0.6, 0.52, 0.62, 0.78, 0.72, 0.62, 0.53, 0.38]
      phrase.forEach((midi, i) =>
        notes.push({ midi, at: i * 0.52, duration: i === 7 ? 0.82 : 0.48, velocity: levels[i] })
      )
      for (const [i, midi] of [48, 55].entries())
        notes.push({ midi, at: i * 2.08, duration: 1.98, velocity: 0.34 })
    } else {
      ;[60, 64, 67, 72].forEach((midi, i) =>
        notes.push({ midi, at: i * 0.055, duration: 1.2, velocity: keyVelocity(this.prefs.touch) })
      )
    }
    return this.preview(notes)
  }
  playChord(midis: number[], arpeggiateMs = 0, durationSec = 1.1, velocity = 0.72) {
    this.schedule(
      midis.map((midi, i) => ({ midi, at: (i * arpeggiateMs) / 1000, duration: durationSec, velocity }))
    )
  }
  playMetronomeClick(accent: boolean) {
    const ctx = this.ensureContext()
    if (!ctx || !this.out) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1180 : 780, t)
    osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 380, t + 0.03)
    gain.gain.setValueAtTime(accent ? 0.19 : 0.1, t)
    gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.045)
    osc.connect(gain).connect(this.out.volume)
    osc.start(t)
    osc.stop(t + 0.055)
  }
}
export const pianoAudio = new PianoAudioEngine()
