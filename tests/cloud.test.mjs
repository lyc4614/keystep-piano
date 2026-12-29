import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { newAccount } from '../cloud/auth.mjs'
import { proofFor } from '../public/account.js'
import worker from '../cloud/worker.mjs'
import { CloudProgress, CLOUD_KEY } from '../src/lib/cloudProgress.ts'
import { mergeProgress } from '../src/lib/mergeProgress.ts'
import { createDefaultProgress, addTime, recordLesson } from '../src/lib/storage.ts'

const origin = 'https://piano.example.test'
const day = '2026-06-19'
const email = 'pianist@example.test'
const password = crypto.randomUUID()
const account = await newAccount(email, password)
const proof = await proofFor(' Pianist@example.test ', password, account.split(':')[0])
const identity = { email, proof }
const schema = readFileSync(new URL('../cloud/schema.sql', import.meta.url), 'utf8')

function storage() {
  const map = new Map()
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }
}

// Exercise the actual Worker queries, trigger and cookies with a fresh SQLite
// database per test. No external credentials or production URLs are used.
function server(t) {
  const sqlite = new DatabaseSync(':memory:')
  t.after(() => sqlite.close())
  sqlite.exec(schema)
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql)
      const wrap = (...args) => ({
        bind: wrap,
        first: () => statement.get(...args),
        run: () => statement.run(...args),
      })
      return wrap()
    },
    batch: (statements) => statements.map((s) => s.run()),
  }
  const env = {
    SITE_ORIGIN: origin,
    PIANO_ACCOUNT: account,
    DB: db,
    LOGIN_LIMIT: { limit: () => ({ success: true }) },
    ASSETS: { fetch: () => new Response('<html><head></head><body>app</body></html>') },
  }
  function request(path, init = {}, cookie = '') {
    const headers = new Headers({ 'Content-Type': 'application/json', origin, cookie, ...init.headers })
    return worker.fetch(new Request(origin + path, { ...init, headers }), env)
  }
  const login = (data = identity) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) })
  async function device() {
    const response = await login()
    assert.equal(response.status, 204)
    const cookie = response.headers.get('Set-Cookie').split(';')[0]
    return (path, init) => request(path, init, cookie)
  }
  return { env, sqlite, request, login, device }
}

test('email login gates the app and progress, throttles requests, and revokes the current cookie', async (t) => {
  const { env, request, login, device, sqlite } = server(t)
  const form = await (await request('/')).text()
  assert.match(form, /登录练琴室/)
  assert.ok(!form.includes(email) && !form.includes(account) && !form.includes(proof))
  assert.equal((await request('/api/progress')).status, 401)
  assert.equal((await login({ email: 'another@example.test', proof })).status, 401)
  assert.equal((await login({ email, proof: 'a'.repeat(64) })).status, 401)
  env.LOGIN_LIMIT.limit = () => ({ success: false })
  assert.equal((await login()).status, 429)
  env.LOGIN_LIMIT.limit = () => ({ success: true })
  const response = await login({ ...identity, remember: true })
  const cookie = response.headers.get('Set-Cookie')
  assert.match(cookie, /^__Host-keystep=/)
  assert.match(cookie, /Max-Age=2592000; Secure; HttpOnly; Path=\/; SameSite=Lax/)
  assert.match((await login()).headers.get('Set-Cookie'), /Max-Age=28800/)
  const a = await device(),
    b = await device()
  assert.match(await (await a('/')).text(), /keystep-cloud/)
  assert.equal((await a('/api/progress', { method: 'PUT', body: '{}' })).status, 400)
  assert.equal(
    (await a('/api/progress', { method: 'PUT', headers: { origin: 'https://other.test' } })).status,
    403
  )
  assert.equal((await a('/auth/logout', { method: 'POST' })).status, 204)
  assert.equal((await a('/api/progress')).status, 401)
  assert.equal((await b('/api/progress')).status, 200)
  env.PIANO_ACCOUNT = await newAccount(email, crypto.randomUUID())
  assert.equal((await b('/api/progress')).status, 401)
  env.PIANO_ACCOUNT = account
  sqlite.exec('UPDATE sessions SET expires=0')
  assert.equal((await b('/api/progress')).status, 401)
  env.PIANO_ACCOUNT = ''
  assert.equal((await request('/')).status, 503)
})

test('two stale devices preserve independent edits, overlapping practice and deliberate unchecks', async (t) => {
  const { device } = server(t)
  const a = new CloudProgress(storage(), await device())
  const b = new CloudProgress(storage(), await device())
  a.edit((p) => ({ ...addTime(p, 55, day), completedLessonIds: ['s0-l1'], favoriteSongIds: ['ode-to-joy'] }))
  await a.sync()
  await b.sync()
  assert.equal(b.status, '已同步')
  assert.deepEqual(b.value.completedLessonIds, ['s0-l1'])
  a.edit((p) => ({ ...addTime(p, 58, day), theme: 'night', completedLessonIds: [], favoriteSongIds: [] }))
  b.edit((p) =>
    recordLesson(
      { ...addTime(p, 61, day), goal: 30 },
      { lessonId: 's0-l2', correct: 3, total: 3, assisted: false, passed: true, at: day + 'T12:00:00Z' }
    )
  )
  await a.sync()
  await b.sync()
  await a.sync()
  assert.deepEqual(a.value, b.value)
  assert.equal(a.value.dailyMinutesByDate[day], 2)
  assert.equal(a.value.dailySeconds[day], 54)
  assert.equal(a.value.goal, 30)
  assert.equal(a.value.theme, 'night')
  assert.deepEqual(a.value.completedLessonIds, ['s0-l2'])
  assert.deepEqual(a.value.favoriteSongIds, [])
  assert.equal(a.value.lessonAttempts.length, 1)
  assert.equal(a.dirty, false)
})

test('lost write acknowledgement, page restart and a later remote edit never double count seconds', async (t) => {
  const { device } = server(t)
  const disk = storage(),
    transport = await device()
  const a = new CloudProgress(disk, async (url, opts) => {
    const response = await transport(url, opts)
    if (opts.method === 'PUT') throw Error('lost response')
    return response
  })
  a.edit((p) => addTime(p, 93, day))
  await a.sync()
  assert.equal(a.status, '同步失败')
  assert.ok(JSON.parse(disk.getItem(CLOUD_KEY)).pending)
  const b = new CloudProgress(storage(), await device())
  await b.sync()
  b.edit((p) => addTime(p, 29, day))
  await b.sync()
  const reloaded = new CloudProgress(disk, transport)
  reloaded.edit((p) => addTime(p, 3, day))
  await reloaded.sync()
  await b.sync()
  assert.equal(reloaded.status, '已同步')
  assert.equal(b.value.dailyMinutesByDate[day], 2)
  assert.equal(b.value.dailySeconds[day], 5)
  assert.equal(b.dirty, false)
})

test('pending offline changes survive an expired session and a second login', async (t) => {
  const { device } = server(t)
  const transport = await device(),
    disk = storage()
  const a = new CloudProgress(disk, transport)
  await a.sync()
  await transport('/auth/logout', { method: 'POST' })
  a.edit((p) => addTime(p, 35, day))
  await a.sync()
  assert.equal(a.status, '重新登录')
  const b = new CloudProgress(disk, await device())
  await b.sync()
  assert.equal(b.value.dailySeconds[day], 35)
  assert.equal(b.status, '已同步')
  assert.equal(await b.logout(), true)
})

test('edits made while uploading and during a remote read are retained', async (t) => {
  const { device } = server(t)
  const transport = await device()
  let read = false,
    write = false
  const a = new CloudProgress(storage(), async (url, opts) => {
    const result = await transport(url, opts)
    if (!opts.method && !read) {
      read = true
      a.edit((p) => addTime(p, 30, day))
    } else if (opts.method === 'PUT' && !write) {
      write = true
      a.edit((p) => addTime(p, 80, day))
    }
    return result
  })
  await a.sync()
  const b = new CloudProgress(storage(), await device())
  await b.sync()
  assert.equal(b.value.dailyMinutesByDate[day], 1)
  assert.equal(b.value.dailySeconds[day], 50)
  assert.equal(a.dirty, false)
})

test('an edit during a background refresh clears the synced indicator immediately', async (t) => {
  const { device } = server(t)
  const transport = await device()
  const a = new CloudProgress(storage(), transport)
  await a.sync()
  assert.equal(a.status, '已同步')
  const background = a.sync()
  a.edit((p) => ({ ...p, theme: 'night' }))
  assert.notEqual(a.status, '已同步')
  await background
  assert.equal(a.status, '已同步')
  const b = new CloudProgress(storage(), await device())
  await b.sync()
  assert.equal(b.value.theme, 'night')
})

test('a rejected oversized backup leaves the account ready for the next practice', async (t) => {
  const { device } = server(t)
  const client = new CloudProgress(storage(), await device())
  await client.sync()
  const large = createDefaultProgress()
  large.songStats['ode-to-joy'] = {
    sessions: 1,
    bestAccuracy: 99,
    lastPlayedAt: '琴'.repeat(510000),
    mastered: false,
  }
  assert.match(client.mergeBackup(large), /超过/)
  assert.equal(client.dirty, false)
  assert.deepEqual(client.value.songStats, {})
  assert.equal(client.mergeBackup(addTime(createDefaultProgress(), 20, day)), undefined)
  await client.sync()
  const other = new CloudProgress(storage(), await device())
  await other.sync()
  assert.equal(other.value.dailySeconds[day], 20)
})

test('stale entry filenames during deployment resolve to the current JS or CSS only', async (t) => {
  const { env, request } = server(t)
  env.ASSETS.fetch = (input) => {
    const path = new URL(input.url ?? input).pathname
    if (path === '/')
      return new Response(
        '<link href="./assets/index-fresh.css"><script src="./assets/index-fresh.js"></script>'
      )
    return new Response(null, { status: 404 })
  }
  for (const ext of ['js', 'css']) {
    const stale = await request('/assets/index-old.' + ext)
    assert.equal(stale.status, 302)
    assert.equal(stale.headers.get('location'), '/assets/index-fresh.' + ext)
    assert.equal((await request('/assets/index-fresh.' + ext)).status, 404)
  }
  assert.equal((await request('/assets/missing.js')).status, 404)
  assert.equal((await request('/grand/60-10.mp3')).status, 404)
})

test('backups merge idempotently with best scores and distinct practice dates', () => {
  const p = addTime(createDefaultProgress(), 28, day)
  p.transfers = [{ at: day + 'T11:00:00Z', correct: 7, total: 8 }]
  p.songStats['ode-to-joy'] = { sessions: 2, lastPlayedAt: day, mastered: false, bestAccuracy: 91 }
  p.chordQuizStats = { total: 4, correct: 2 }
  const q = addTime(createDefaultProgress(), 40, day)
  q.completedLessonIds = ['s0-l1']
  q.chordQuizStats = { total: 6, correct: 4 }
  const merged = mergeProgress(p, q)
  assert.equal(merged.dailySeconds[day], 40)
  assert.deepEqual(merged.chordQuizStats, q.chordQuizStats)
  assert.deepEqual(mergeProgress(merged, p), merged)
  assert.deepEqual(mergeProgress(merged, q), merged)
  assert.equal(merged.songStats['ode-to-joy'].bestAccuracy, 91)
})
