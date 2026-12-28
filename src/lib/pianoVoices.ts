import type { TonePreset } from '../types/music'
import { midiToFreq } from './musicTheory.ts'
import type { GrandBank } from './grandBank.ts'

export interface Voice {
  stop: (releaseSeconds: number, when?: number) => void
  ended?: () => void
  sampled: boolean
}
export interface PianoOutput {
  dry: GainNode
  room: GainNode
  volume: GainNode
}
export function makeOutput(ctx: BaseAudioContext): PianoOutput {
  const dry = ctx.createGain(),
    room = ctx.createGain(),
    volume = ctx.createGain()
  const limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -10
  limit.knee.value = 10
  limit.ratio.value = 6
  limit.attack.value = 0.003
  limit.release.value = 0.18
  dry.gain.value = 0.95
  room.gain.value = 0.12
  volume.gain.value = 0.85
  const roomIR = ctx.createConvolver()
  // Short, diffuse reflections sit behind the direct stereo microphones.
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.85), ctx.sampleRate)
  let seed = 103
  for (const channel of [0, 1]) {
    let low = 0
    const data = impulse.getChannelData(channel)
    for (let i = Math.floor(ctx.sampleRate * 0.014); i < data.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      low = low * 0.72 + (seed / 2147483648 - 1) * 0.28
      data[i] = low * (1 - i / data.length) ** 3
    }
  }
  roomIR.buffer = impulse
  dry.connect(limit)
  room.connect(roomIR).connect(limit)
  limit.connect(volume).connect(ctx.destination)
  return { dry, room, volume }
}

// Decay of an unpedalled note. The lowest dampers take longer to silence
// the strings, and the top octave continues ringing after key release.
export function damperTime(midi: number, pedal: number) {
  const open = midi >= 90 ? 1.8 : 0.24 + Math.max(0, 72 - midi) * 0.007
  return open + Math.min(1, Math.max(0, pedal * 2)) ** 2 * 1.5
}

export function strike(
  ctx: BaseAudioContext,
  out: PianoOutput,
  bank: GrandBank,
  preset: TonePreset,
  midi: number,
  velocity: number,
  when = ctx.currentTime
): Voice {
  const v = Math.min(1, Math.max(0.015, velocity))
  const parts = preset === 'ep' ? [] : bank.parts(midi, preset === 'bright' ? Math.min(1, v + 0.09) : v)
  const sources: AudioScheduledSourceNode[] = []
  const gate = ctx.createGain()
  const shade = ctx.createBiquadFilter()
  shade.type = 'highshelf'
  shade.frequency.value = 2200
  shade.gain.value = (preset === 'bright' ? 3 : 0) + 4 * (v - 0.65)
  const position = ctx.createStereoPanner()
  position.pan.value = Math.max(-0.25, Math.min(0.25, (midi - 62) * 0.005))
  shade.connect(position).connect(gate)
  gate.connect(out.dry)
  gate.connect(out.room)

  if (parts.length) {
    for (const part of parts) {
      const src = ctx.createBufferSource(),
        gain = ctx.createGain()
      src.buffer = part.buffer
      src.playbackRate.value = part.rate
      gain.gain.value = part.weight * (0.045 + 0.83 * v ** 1.42)
      src.connect(gain).connect(shade)
      src.start(when)
      sources.push(src)
    }
  } else {
    // Electric piano and a low-cost fallback while a recording is in flight.
    const freq = midiToFreq(midi)
    const duration = Math.max(1.45, 5.5 - (midi - 36) * 0.052)
    const ep = preset === 'ep'
    const harmonics = ep
      ? [
          [1, 0.66, 1],
          [2, 0.18 * v, 0.48],
          [3, 0.06 * v, 0.22],
          [7.015, 0.115 * v, 0.075],
        ]
      : [
          [1, 0.5, 1],
          [1.0009, 0.29, 0.82],
          [2.001, 0.29 * v, 0.65],
          [3.005, 0.21 * v, 0.45],
          [4.011, 0.12 * v, 0.26],
          [5.019, 0.09 * v, 0.16],
          [7.037, 0.045 * v, 0.08],
        ]
    for (const [ratio, amp, decay] of harmonics) {
      if (freq * ratio > ctx.sampleRate * 0.46) continue
      const src = ctx.createOscillator(),
        gain = ctx.createGain()
      src.frequency.value = ratio * freq
      const level = amp * (0.015 + 0.23 * v ** 1.3)
      gain.gain.setValueAtTime(0, when)
      gain.gain.linearRampToValueAtTime(level, when + 0.005)
      gain.gain.exponentialRampToValueAtTime(level * 0.52, when + 0.105)
      gain.gain.exponentialRampToValueAtTime(0.00001, when + duration * decay + 0.15)
      src.connect(gain).connect(shade)
      src.start(when)
      src.stop(when + duration * decay + 0.2)
      sources.push(src)
    }
  }

  let end = Infinity
  let remaining = sources.length
  const voice: Voice = {
    sampled: !!parts.length,
    stop(seconds, t = ctx.currentTime) {
      if (t + seconds >= end) return
      end = t + seconds
      gate.gain.cancelScheduledValues(t)
      gate.gain.setTargetAtTime(0, t, seconds / 6)
      for (const src of sources) src.stop(end)
    },
  }
  for (const src of sources)
    src.onended = () => {
      if (--remaining === 0) {
        gate.disconnect()
        voice.ended?.()
      }
    }
  return voice
}

export function releaseNoise(
  ctx: BaseAudioContext,
  out: PianoOutput,
  bank: GrandBank,
  midi: number,
  velocity: number,
  held: number
) {
  const part = bank.release(midi)
  if (!part) return
  const src = ctx.createBufferSource()
  src.buffer = part.buffer
  src.playbackRate.value = part.rate
  const amount = ctx.createGain()
  amount.gain.value = (0.012 + 0.037 * velocity) * Math.exp(-held * 0.6)
  src.connect(amount).connect(out.dry)
  src.start()
}
