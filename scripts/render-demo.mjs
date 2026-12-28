// Produce a reproducible stereo listening test from the same Web Audio graph.
import { readFile, writeFile } from 'node:fs/promises'
import { OfflineAudioContext } from 'node-web-audio-api'
import { GrandBank, nearestRoot, velocityMix } from '../src/lib/grandBank.ts'
import { strike, makeOutput, damperTime } from '../src/lib/pianoVoices.ts'
import { expression } from '../src/lib/interpretation.ts'
import { getSongById } from '../src/data/repertoire.ts'
import assert from 'node:assert/strict'

const rate = 44100
const notes = []
for (const [i, velocity] of [0.27, 0.63, 0.97].entries())
  notes.push({ midi: 60, at: i * 1.12 + 0.12, duration: 0.78, velocity })
for (const offset of [3.8, 6.4])
  [48, 55, 64, 72].forEach((midi, i) =>
    notes.push({ midi, at: offset + i * 0.36, duration: offset > 4 ? 2.17 - i * 0.36 : 0.24, velocity: 0.64 })
  )
let head = 9.45
for (const [id, bars] of [
  ['ode-to-joy', 2],
  ['rain-window', 4],
]) {
  const song = getSongById(id),
    unit = 60 / song.bpm
  const beats = bars * song.timeSignature[0]
  for (const n of song.notes.filter((n) => n.startBeat < beats)) {
    const { velocity, length } = expression(song, n)
    notes.push({ midi: n.midi, velocity, duration: length * unit, at: head + n.startBeat * unit })
  }
  head += beats * unit + 0.85
}
const ctx = new OfflineAudioContext(2, Math.ceil((head + 1) * rate), rate)
const out = makeOutput(ctx)
const bank = new GrandBank(
  async (id) =>
    Uint8Array.from(await readFile(new URL('../public/grand/' + id + '.mp3', import.meta.url))).buffer
)
for (const n of notes) {
  for (const { layer } of velocityMix(n.velocity)) await bank.load(nearestRoot(n.midi) + '-' + layer, ctx)
  const voice = strike(ctx, out, bank, 'grand', n.midi, n.velocity, n.at)
  assert.ok(voice.sampled)
  voice.stop(damperTime(n.midi, 0), n.at + n.duration)
}
const audio = await ctx.startRendering()
const channels = [audio.getChannelData(0).slice(), audio.getChannelData(1).slice()]
const bin = Buffer.alloc(44 + audio.length * 4)
bin.write('RIFF', 0)
bin.writeUInt32LE(bin.length - 8, 4)
bin.write('WAVEfmt ', 8)
bin.writeUInt32LE(16, 16)
bin.writeUInt16LE(1, 20)
bin.writeUInt16LE(2, 22)
bin.writeUInt32LE(rate, 24)
bin.writeUInt32LE(rate * 4, 28)
bin.writeUInt16LE(4, 32)
bin.writeUInt16LE(16, 34)
bin.write('data', 36)
bin.writeUInt32LE(bin.length - 44, 40)
let peak = 0
for (let i = 0; i < audio.length; i++) {
  for (let ch = 0; ch < 2; ch++) {
    const sample = channels[ch][i]
    peak = Math.max(peak, Math.abs(sample))
    assert.ok(Math.abs(sample) < 1)
    bin.writeInt16LE(Math.round(32767 * sample), 44 + i * 4 + ch * 2)
  }
}
assert.ok(peak > 0.08)
console.log(
  notes.length,
  'recorded note events, duration',
  audio.duration.toFixed(2),
  's, peak',
  (20 * Math.log10(peak)).toFixed(1),
  'dBFS'
)
// Carry the attribution with the audio, even if it is shared separately.
function chunk(id, data) {
  const result = Buffer.alloc(8 + data.length + (data.length % 2))
  result.write(id, 0)
  result.writeUInt32LE(data.length, 4)
  data.copy(result, 8)
  return result
}
const info = chunk(
  'LIST',
  Buffer.concat([
    Buffer.from('INFO'),
    chunk('INAM', Buffer.from('KeyStep - Dynamics, articulation, melody and accompaniment\0')),
    chunk('IART', Buffer.from('KeyStep - Piano samples by Alexander Holm\0')),
    chunk(
      'ICMT',
      Buffer.from(
        'Salamander Grand Piano v3 by Alexander Holm, CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ - https://archive.org/details/SalamanderGrandPianoV3 - Edited, transcoded, repitched and mixed in Web Audio.\0'
      )
    ),
  ])
)
const wav = Buffer.concat([bin, info])
wav.writeUInt32LE(wav.length - 8, 4)
await writeFile(new URL('../dist/KeyStep-demo.wav', import.meta.url), wav)
