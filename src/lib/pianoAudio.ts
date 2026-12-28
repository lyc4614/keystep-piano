import type { TonePreset } from '../types/music'
import { midiToFreq } from './musicTheory'

interface ActiveVoice {
  stop: (releaseTime?: number) => void
  midi: number
}

/**
 * Physically-inspired local Web Audio acoustic & electric piano engine.
 * Works 100% offline with zero external CDN dependencies and instant 0ms latency.
 */
class PianoAudioEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private dryGain: GainNode | null = null
  private wetGain: GainNode | null = null
  private convolver: ConvolverNode | null = null
  private noiseBuffer: AudioBuffer | null = null

  private activeVoices = new Map<number, ActiveVoice>()
  private sustainedMidis = new Set<number>()
  private sustainActive = false
  private preset: TonePreset = 'grand'
  private volume = 0.85

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()

      const compressor = this.ctx.createDynamicsCompressor()
      compressor.threshold.value = -14
      compressor.knee.value = 18
      compressor.ratio.value = 4
      compressor.attack.value = 0.004
      compressor.release.value = 0.18

      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = this.volume

      this.dryGain = this.ctx.createGain()
      this.dryGain.gain.value = 0.86

      this.wetGain = this.ctx.createGain()
      this.wetGain.gain.value = 0.2

      this.convolver = this.ctx.createConvolver()
      this.convolver.buffer = this.createRoomImpulse(this.ctx, 1.7, 2.8)
      this.noiseBuffer = this.createHammerNoiseBuffer(this.ctx)

      this.dryGain.connect(compressor)
      this.wetGain.connect(this.convolver)
      this.convolver.connect(compressor)
      compressor.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private createRoomImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate
    const length = Math.floor(rate * durationSec)
    const impulse = ctx.createBuffer(2, length, rate)
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay)
        const white = Math.random() * 2 - 1
        // Gentle low-pass smoothing for warm wooden room ambience
        lp = lp * 0.65 + white * 0.35
        data[i] = lp * env * 0.5
      }
    }
    return impulse
  }

  private createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.06)
    const buf = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012))
    }
    return buf
  }

  public setPreset(preset: TonePreset): void {
    this.preset = preset
  }

  public getPreset(): TonePreset {
    return this.preset
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v))
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02)
    }
  }

  public setSustain(active: boolean): void {
    this.sustainActive = active
    if (!active) {
      for (const midi of this.sustainedMidis) {
        const voice = this.activeVoices.get(midi)
        if (voice) {
          voice.stop(0.24)
          this.activeVoices.delete(midi)
        }
      }
      this.sustainedMidis.clear()
    }
  }

  public noteOn(midi: number, velocity = 0.78, autoStopSec?: number): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.dryGain || !this.wetGain) return

    // Re-trigger same key cleanly
    const existing = this.activeVoices.get(midi)
    if (existing) {
      existing.stop(0.04)
      this.activeVoices.delete(midi)
    }
    this.sustainedMidis.delete(midi)

    const now = ctx.currentTime
    const freq = midiToFreq(midi)
    const vel = Math.max(0.12, Math.min(1, velocity))
    const normPitch = Math.max(0, Math.min(1, (midi - 21) / 87))

    // Natural decay time depends on pitch register (bass sustains longer, treble shorter)
    const decaySec =
      this.preset === 'ep'
        ? 2.2 - normPitch * 1.1
        : 3.4 - normPitch * 2.15

    const noteGain = ctx.createGain()
    noteGain.gain.setValueAtTime(0.0001, now)
    noteGain.gain.linearRampToValueAtTime(vel * 0.36, now + 0.004)
    noteGain.gain.exponentialRampToValueAtTime(vel * 0.16, now + 0.14)
    noteGain.gain.exponentialRampToValueAtTime(0.0005, now + decaySec)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    const brightFactor = this.preset === 'bright' ? 1.45 : this.preset === 'ep' ? 0.9 : 1.08
    const peakCutoff = Math.min(
      14000,
      Math.max(950, freq * (3.2 + vel * 6.5) * brightFactor)
    )
    const tailCutoff = Math.min(4500, Math.max(420, freq * (1.8 + vel * 1.4) * brightFactor))
    filter.frequency.setValueAtTime(peakCutoff, now)
    filter.frequency.exponentialRampToValueAtTime(tailCutoff, now + Math.min(0.9, decaySec * 0.45))
    filter.Q.value = this.preset === 'bright' ? 1.2 : 0.7

    // Stereo position mimics sitting in front of a real piano
    const panner = ctx.createStereoPanner()
    panner.pan.value = (normPitch - 0.5) * 0.58

    filter.connect(noteGain)
    noteGain.connect(panner)
    panner.connect(this.dryGain)
    panner.connect(this.wetGain)

    const oscs: OscillatorNode[] = []

    if (this.preset === 'ep') {
      // Warm Rhodes-inspired electric piano: pure fundamental + delicate metallic tine
      const partials: { ratio: number; type: OscillatorType; gain: number; decay: number }[] = [
        { ratio: 1, type: 'sine', gain: 0.72, decay: decaySec },
        { ratio: 2, type: 'triangle', gain: 0.22, decay: decaySec * 0.55 },
        { ratio: 3, type: 'sine', gain: 0.08 * vel, decay: 0.35 },
        { ratio: 7.02, type: 'sine', gain: 0.055 * vel, decay: 0.14 },
      ]
      for (const p of partials) {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = p.type
        osc.frequency.setValueAtTime(freq * p.ratio, now)
        g.gain.setValueAtTime(p.gain, now)
        g.gain.exponentialRampToValueAtTime(0.0005, now + p.decay)
        osc.connect(g)
        g.connect(filter)
        osc.start(now)
        osc.stop(now + decaySec + 0.5)
        oscs.push(osc)
      }
    } else {
      // Physically-inspired acoustic piano with string inharmonicity
      const inharmonicity = 0.00024 * (1 + normPitch * 1.6)
      const harmonicSpecs =
        this.preset === 'bright'
          ? [
              { n: 1, gain: 0.58, type: 'triangle' as OscillatorType, detune: -1.1 },
              { n: 1, gain: 0.44, type: 'sine' as OscillatorType, detune: 1.2 },
              { n: 2, gain: 0.32, type: 'sine' as OscillatorType, detune: 0.4 },
              { n: 3, gain: 0.16, type: 'sine' as OscillatorType, detune: -0.5 },
              { n: 4, gain: 0.095, type: 'sine' as OscillatorType, detune: 0 },
              { n: 5, gain: 0.055, type: 'sine' as OscillatorType, detune: 0 },
            ]
          : [
              { n: 1, gain: 0.62, type: 'triangle' as OscillatorType, detune: -1.0 },
              { n: 1, gain: 0.46, type: 'sine' as OscillatorType, detune: 1.0 },
              { n: 2, gain: 0.26, type: 'sine' as OscillatorType, detune: 0.3 },
              { n: 3, gain: 0.12, type: 'sine' as OscillatorType, detune: -0.4 },
              { n: 4, gain: 0.06, type: 'sine' as OscillatorType, detune: 0 },
              { n: 5, gain: 0.028, type: 'sine' as OscillatorType, detune: 0 },
            ]

      for (const spec of harmonicSpecs) {
        const partialFreq =
          spec.n * freq * Math.sqrt(1 + inharmonicity * spec.n * spec.n)
        if (partialFreq > 15500) continue

        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = spec.type
        osc.frequency.setValueAtTime(partialFreq, now)
        osc.detune.setValueAtTime(spec.detune, now)

        const highDamp = Math.max(0.25, 1 - normPitch * (spec.n - 1) * 0.18)
        const partialDecay = decaySec / Math.pow(spec.n, 0.42)
        g.gain.setValueAtTime(spec.gain * highDamp, now)
        g.gain.exponentialRampToValueAtTime(0.0004, now + partialDecay)

        osc.connect(g)
        g.connect(filter)
        osc.start(now)
        osc.stop(now + decaySec + 0.5)
        oscs.push(osc)
      }

      // Subtle felt hammer transient
      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource()
        noise.buffer = this.noiseBuffer
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = Math.min(4800, 900 + normPitch * 2800)
        bp.Q.value = 1.4
        const ng = ctx.createGain()
        ng.gain.setValueAtTime(vel * (this.preset === 'bright' ? 0.14 : 0.09), now)
        ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.032)
        noise.connect(bp)
        bp.connect(ng)
        ng.connect(panner)
        noise.start(now)
      }
    }

    let stopped = false
    const voice: ActiveVoice = {
      midi,
      stop: (releaseSec = 0.22) => {
        if (stopped) return
        stopped = true
        const t = ctx.currentTime
        try {
          noteGain.gain.cancelScheduledValues(t)
          noteGain.gain.setValueAtTime(Math.max(0.0005, noteGain.gain.value), t)
          noteGain.gain.exponentialRampToValueAtTime(0.0001, t + releaseSec)
          for (const o of oscs) {
            try {
              o.stop(t + releaseSec + 0.05)
            } catch {
              // already stopped
            }
          }
        } catch {
          // ignore
        }
      },
    }

    this.activeVoices.set(midi, voice)

    if (autoStopSec && autoStopSec > 0) {
      window.setTimeout(() => {
        if (this.activeVoices.get(midi) === voice) {
          voice.stop(0.28)
          this.activeVoices.delete(midi)
        }
      }, autoStopSec * 1000)
    }
  }

  public noteOff(midi: number): void {
    if (this.sustainActive) {
      if (this.activeVoices.has(midi)) {
        this.sustainedMidis.add(midi)
      }
      return
    }
    const voice = this.activeVoices.get(midi)
    if (voice) {
      voice.stop(0.22)
      this.activeVoices.delete(midi)
    }
  }

  public stopAll(): void {
    for (const voice of this.activeVoices.values()) {
      voice.stop(0.08)
    }
    this.activeVoices.clear()
    this.sustainedMidis.clear()
  }

  public playChord(midis: number[], arpeggiateMs = 0, durationSec = 1.1, velocity = 0.72): void {
    midis.forEach((m, idx) => {
      const delay = idx * arpeggiateMs
      if (delay === 0) {
        this.noteOn(m, velocity, durationSec)
      } else {
        window.setTimeout(() => {
          this.noteOn(m, velocity, durationSec)
        }, delay)
      }
    })
  }

  public playMetronomeClick(accent: boolean): void {
    const ctx = this.ensureContext()
    if (!ctx || !this.masterGain) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(accent ? 1180 : 780, now)
    osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 380, now + 0.03)

    gain.gain.setValueAtTime(accent ? 0.24 : 0.14, now)
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045)

    osc.connect(gain)
    gain.connect(this.masterGain)
    osc.start(now)
    osc.stop(now + 0.055)
  }
}

export const pianoAudio = new PianoAudioEngine()
