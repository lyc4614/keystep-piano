import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { OfflineAudioContext } from 'node-web-audio-api'
import { GrandBank, keyVelocity, nearestRoot, velocityMix } from '../src/lib/grandBank.ts'
import { strike, makeOutput, damperTime } from '../src/lib/pianoVoices.ts'
import { expression } from '../src/lib/interpretation.ts'
import { REPERTOIRE } from '../src/data/repertoire.ts'

const rate = 32000
const folder = new URL('../public/grand/', import.meta.url)
const read = async (id) => Uint8Array.from(await readFile(new URL(id + '.mp3', folder))).buffer
const decoder = new OfflineAudioContext(2, 1, rate)

test('the 88 keys resolve to three decoded stereo layers one semitone away at most', async () => {
  const files = (await readdir(folder)).filter((s) => s.endsWith('.mp3'))
  const roots = new Set()
  for (let midi = 21; midi <= 108; midi++) {
    const root = nearestRoot(midi)
    assert.ok(Math.abs(midi - root) <= 1)
    roots.add(root)
    for (const layer of [4, 10, 15]) assert.ok(files.includes(root + '-' + layer + '.mp3'))
  }
  assert.equal(roots.size, 30)
  assert.equal(files.length, 103)
  for (const file of files) {
    const buffer = await decoder.decodeAudioData(await read(file.slice(0, -4)))
    assert.equal(buffer.numberOfChannels, 2, file)
    assert.ok(buffer.duration > (file.endsWith('-0.mp3') ? 0.05 : 1), file)
    for (const ch of [0, 1]) {
      const data = buffer.getChannelData(ch)
      const attack = data.findIndex((x) => Math.abs(x) > 0.006)
      assert.ok(
        attack >= 0 && attack < rate * (file.endsWith('-0.mp3') ? 0.24 : 0.04),
        file + ' attack ' + attack
      )
    }
  }
})
test('velocity transitions preserve equal power and the MIDI touch curve stays monotonic', () => {
  for (let n = 1; n <= 127; n++) {
    const mix = velocityMix(n / 127)
    assert.ok(Math.abs(mix.reduce((sum, v) => sum + v.weight ** 2, 0) - 1) < 0.00001)
    for (const touch of ['soft', 'balanced', 'firm'])
      assert.ok(keyVelocity(touch, n / 127) > keyVelocity(touch, (n - 1) / 127))
  }
  assert.deepEqual(
    [0.25, 0.64, 0.95].map((v) => velocityMix(v)[0].layer),
    [4, 10, 15]
  )
})
test('concurrent decoding is deduplicated and missing layers fall back without adding delayed notes', async () => {
  let reads = 0
  const bank = new GrandBank(async (id) => {
    reads++
    return read(id)
  })
  await Promise.all([bank.load('60-10', decoder), bank.load('60-10', decoder)])
  assert.equal(reads, 1)
  await bank.load('63-15-absent', decoder)
  assert.equal(bank.parts(64, 0.98)[0].rate, 2 ** (4 / 12))
  assert.deepEqual(bank.parts(104, 0.9), [])
  assert.equal(bank.parts(60, 0.78)[0].weight, 1)
})
function rms(data, from = 0, end = data.length / rate) {
  const values = data.subarray(Math.round(rate * from), Math.round(rate * end))
  return Math.sqrt(values.reduce((total, n) => total + n * n, 0) / values.length)
}
async function render(midi, vel, hold, depth = 0) {
  const ctx = new OfflineAudioContext(2, rate * 2, rate)
  const bank = new GrandBank(read)
  for (const mix of velocityMix(vel)) await bank.load(nearestRoot(midi) + '-' + mix.layer, ctx)
  const out = makeOutput(ctx)
  out.room.gain.value = 0
  const voice = strike(ctx, out, bank, 'grand', midi, vel, 0)
  assert.equal(voice.sampled, true)
  voice.stop(damperTime(midi, depth), hold)
  const buffer = await ctx.startRendering()
  return buffer.getChannelData(0).slice()
}
test('rendered grand changes timbre and level with velocity, damps on release and sustains longer with a partial pedal', async () => {
  const soft = await render(60, 0.28, 0.28),
    medium = await render(60, 0.64, 0.28),
    forte = await render(60, 0.96, 0.28)
  assert.ok(rms(soft) < rms(medium) && rms(medium) < rms(forte))
  const brightness = (data) =>
    rms(
      data.map((value, i) => (i ? value - data[i - 1] : 0)),
      0,
      0.24
    ) / rms(data, 0, 0.24)
  assert.ok(brightness(forte) > brightness(soft))
  const held = await render(60, 0.64, 1.52)
  const half = await render(60, 0.64, 0.28, 0.38)
  assert.ok(rms(half, 0.45, 0.62) > rms(medium, 0.45, 0.62) * 2)
  assert.ok(rms(held, 0.65, 1.1) > rms(half, 0.65, 1.1) * 3)
  assert.ok(rms(medium, 1.1, 1.75) < 1e-5)
})
test('expression follows the score and leaves room for the melody over block chords', () => {
  for (const song of REPERTOIRE)
    for (const note of song.notes) {
      const x = expression(song, note)
      assert.ok(x.velocity > 0 && x.velocity <= 1 && x.length > 0 && x.length <= note.duration)
    }
})
