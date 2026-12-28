// Salamander Grand Piano v3 by Alexander Holm, CC BY 3.0.
// See public/grand/CREDITS.md for source, changes and licence.
import type { AudioPreferences } from '../types/music'

export type Layer = 4 | 10 | 15
export interface SamplePart {
  buffer: AudioBuffer
  rate: number
  weight: number
}
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
export function nearestRoot(midi: number) {
  return clamp(Math.round(midi / 3) * 3, 21, 108)
}
const releaseRoot = (midi: number) => clamp(Math.round(midi / 6) * 6, 24, 96)

export function keyVelocity(touch: AudioPreferences['touch'], midiVelocity?: number) {
  if (midiVelocity == null) return { soft: 0.32, balanced: 0.65, firm: 0.94 }[touch]
  return Math.pow(clamp(midiVelocity, 0, 1), { soft: 1.36, balanced: 1, firm: 0.72 }[touch])
}

export function velocityMix(velocity: number): { layer: Layer; weight: number }[] {
  // Use narrow equal-power crossfades between independently recorded strikes.
  const soft = velocity < 0.62
  const t = clamp((velocity - (soft ? 0.37 : 0.73)) / 0.14, 0, 1)
  const eased = t * t * (3 - 2 * t)
  return [
    { layer: (soft ? 4 : 10) as Layer, weight: Math.cos((eased * Math.PI) / 2) },
    { layer: (soft ? 10 : 15) as Layer, weight: Math.sin((eased * Math.PI) / 2) },
  ].filter((v) => v.weight > 0.001)
}
declare global {
  interface Window {
    keyStepGrand?: Record<string, string>
  }
}
async function readRecording(id: string) {
  if (window.keyStepGrand) {
    const data = window.keyStepGrand[id]
    if (!data) throw new Error('No embedded recording ' + id)
    const raw = atob(data)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    return bytes.buffer
  }
  const res = await fetch('./grand/' + id + '.mp3')
  if (!res.ok) throw new Error('Missing recording ' + id)
  return res.arrayBuffer()
}

export class GrandBank {
  private cache = new Map<string, AudioBuffer>()
  private loading = new Map<string, Promise<void>>()
  private failed = new Map<string, number>()
  private decoding: BaseAudioContext | null = null
  private bytes = 0
  private queue: string[] = []
  private started = false
  private subscribers = new Set<() => void>()
  private version = 0
  subscribe = (callback: () => void) => {
    this.subscribers.add(callback)
    return () => {
      this.subscribers.delete(callback)
    }
  }
  snapshot = () => this.version
  private report() {
    this.version++
    for (const callback of this.subscribers) callback()
  }

  private readonly read: typeof readRecording
  private readonly budget: number
  constructor(read = readRecording, budget = 68 * 1024 * 1024) {
    this.read = read
    this.budget = budget
  }
  // The decoder is independent of the playback context. Warming it needs
  // no permission to play audio and does not occupy the live audio device.
  boot(ctx?: BaseAudioContext) {
    if (!this.decoding) {
      if (typeof window !== 'undefined' && window.OfflineAudioContext) {
        try {
          this.decoding = new window.OfflineAudioContext(2, 1, 32000)
        } catch {
          /* use playback context */
        }
      }
      this.decoding ??= ctx ?? null
    }
    if (this.started || !this.decoding) return
    this.started = true
    const roots = [63, 66, 60, 69, 72, 48, 57, 54, 51, 45, 42, 39, 75, 78, 81]
    this.queue = [
      ...roots.map((n) => n + '-10'),
      ...[60, 63, 66, 69, 72, 48, 57].flatMap((n) => [n + '-4', n + '-15']),
      ...[60, 66, 72, 48, 54, 42, 78].map((n) => n + '-0'),
    ]
    for (let n = 0; n < 3; n++) void this.warm()
  }
  private async warm() {
    while (this.queue.length) {
      const id = this.queue.shift()!
      await this.load(id)
    }
  }
  // An external piano can jump straight to either extreme of its keyboard.
  // Preload the medium layer across its range only once MIDI is in use.
  private wide = false
  expand() {
    if (this.wide || !this.started) return
    this.wide = true
    for (let n = 21; n <= 108; n += 3) if (n < 39 || n > 81) this.queue.push(n + '-10')
    void this.warm()
  }
  status() {
    const count = [60, 63, 66].filter((n) => this.cache.has(n + '-10')).length
    if (this.failed.size > 0) return 'partial'
    return count === 3 ? 'ready' : this.loading.size || this.queue.length ? 'loading' : 'idle'
  }

  private get(id: string) {
    const value = this.cache.get(id)
    if (value) {
      this.cache.delete(id)
      this.cache.set(id, value)
    }
    return value
  }
  load(id: string, decoder = this.decoding): Promise<void> {
    if (!decoder || this.get(id) || (this.failed.get(id) ?? 0) > Date.now()) return Promise.resolve()
    const existing = this.loading.get(id)
    if (existing) return existing
    const task = this.read(id)
      .then((bytes) => decoder.decodeAudioData(bytes))
      .then((buffer) => {
        this.failed.delete(id)
        this.bytes += buffer.length * buffer.numberOfChannels * 4
        this.cache.set(id, buffer)
        while (this.bytes > this.budget && this.cache.size > 1) {
          const key =
            [...this.cache.keys()].find((k) => !['60-10', '63-10', '66-10'].includes(k) && k !== id) ??
            this.cache.keys().next().value!
          const old = this.cache.get(key)!
          this.cache.delete(key)
          this.bytes -= old.length * old.numberOfChannels * 4
        }
      })
      .catch(() => {
        this.failed.set(id, Date.now() + 15000)
      })
      .finally(() => {
        this.loading.delete(id)
        this.report()
      })
    this.loading.set(id, task)
    return task
  }

  async prepare(midis: number[], velocities: number[]) {
    const keys = new Set<string>()
    for (const midi of midis)
      for (const velocity of velocities)
        for (const { layer } of velocityMix(velocity)) keys.add(nearestRoot(midi) + '-' + layer)
    await Promise.all([...keys].map((id) => this.load(id)))
  }
  release(midi: number): SamplePart | undefined {
    const root = releaseRoot(midi)
    const id = root + '-0'
    const buffer = this.get(id)
    if (!buffer) {
      void this.load(id)
      return
    }
    return { buffer, weight: 1, rate: 2 ** ((midi - root) / 12) }
  }
  parts(midi: number, velocity: number): SamplePart[] {
    if (midi < 21 || midi > 108) return []
    const root = nearestRoot(midi)
    const layers = velocityMix(velocity)
    const result: SamplePart[] = []
    for (const { layer, weight } of layers) {
      const key = root + '-' + layer
      const buffer = this.get(key)
      if (!buffer) void this.load(key)
      else result.push({ buffer, rate: 2 ** ((midi - root) / 12), weight })
    }
    if (!result.length) {
      // Never replay a delayed strike. While the precise layer is loading,
      // prefer a nearby recorded note to blocking the player's input.
      for (const diff of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
        if (Math.abs(midi - root - diff) > 12) continue
        for (const layer of [layers[0]?.layer, 10, 4, 15]) {
          const buffer = this.get(root + diff + '-' + layer)
          if (buffer) return [{ buffer, rate: 2 ** ((midi - root - diff) / 12), weight: 1 }]
        }
      }
    }
    if (result.length === 1) result[0].weight = 1
    return result
  }
}
export const grandBank = new GrandBank()
