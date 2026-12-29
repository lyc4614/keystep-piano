import { sessionDigest, signIn, clearCookie } from './auth.mjs'
import { loginPage } from './login.mjs'

const headers = {
  'Cache-Control': 'no-store, private',
  'Content-Type': 'application/json; charset=utf-8',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; form-action 'none'",
}
const reply = (status, body = null, extra = {}) =>
  new Response(body, { status, headers: { ...headers, ...extra } })
const html = (body) => reply(200, body, { 'Content-Type': 'text/html; charset=utf-8' })

async function readJSON(request, limit) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json' || !request.body) return null
  const length = Number(request.headers.get('content-length'))
  if (length > limit) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0,
    body = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    if ((size += value.length) > limit) {
      void reader.cancel().catch(() => {})
      return null
    }
    body += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(body + decoder.decode())
  } catch {
    return null
  }
}

function validWrite(data) {
  const p = data?.progress
  return (
    Number.isSafeInteger(data?.revision) &&
    data.revision >= 0 &&
    typeof data.id === 'string' &&
    /^[0-9a-f-]{36}$/.test(data.id) &&
    p?.version === 2 &&
    [5, 15, 30].includes(p.goal) &&
    [p.history, p.transfers, p.completedLessonIds, p.lessonAttempts, p.favoriteSongIds].every(
      Array.isArray
    ) &&
    [
      p.songStats,
      p.dailySeconds,
      p.dailyMinutesByDate,
      p.dailyChecklistByDate,
      p.sightReadingStats,
      p.chordQuizStats,
      p.rhythmBestScores,
      p.audio,
    ].every((v) => v && typeof v === 'object' && !Array.isArray(v))
  )
}

async function progress(request, db, url) {
  if (request.method === 'GET') {
    const since = Number(url.searchParams.get('since') ?? '-1')
    const row = await db
      .prepare(
        'SELECT revision, CASE WHEN revision = ? THEN NULL ELSE body END AS body FROM progress WHERE id = 1'
      )
      .bind(Number.isSafeInteger(since) ? since : -1)
      .first()
    if (!row) return reply(503)
    if (row.body == null) return reply(204)
    return reply(200, '{"revision":' + row.revision + ',"progress":' + row.body + '}')
  }
  if (request.method !== 'PUT') return reply(405)
  const data = await readJSON(request, 1_500_000)
  if (!validWrite(data)) return reply(400)
  const { id, revision, progress } = data
  // Compare and swap in a single SQLite statement. The trigger records a
  // receipt atomically, so retries after a dropped response are idempotent.
  const row =
    (await db
      .prepare(
        'UPDATE progress SET body=?, write_id=?, revision=revision+1 WHERE id=1 AND revision=? AND NOT EXISTS (SELECT 1 FROM receipts WHERE write_id=?) RETURNING revision'
      )
      .bind(JSON.stringify(progress), id, revision, id)
      .first()) ?? (await db.prepare('SELECT revision FROM receipts WHERE write_id=?').bind(id).first())
  return row ? reply(200, JSON.stringify(row)) : reply(409)
}

async function route(request, env) {
  const url = new URL(request.url)
  if (url.origin !== env.SITE_ORIGIN) return reply(403)
  const { pathname } = url
  const get = request.method === 'GET'
  if (get && (/^\/(assets|grand)\//.test(pathname) || ['/favicon.svg', '/account.js'].includes(pathname))) {
    const asset = await env.ASSETS.fetch(request)
    // During a rollout an older HTML response may reach the browser just
    // before its hashed entry file disappears. Resolve only Vite entry files.
    if (asset.status !== 404 || !/^\/assets\/index-[\w-]+\.(js|css)$/.test(pathname)) return asset
    const index = await env.ASSETS.fetch(new URL('/', url).href)
    if (!index.ok) return asset
    const files = (await index.text()).match(/\/assets\/index-[\w-]+\.(?:css|js)/g) ?? []
    const current = files.find((file) => file.endsWith(pathname.endsWith('.js') ? '.js' : '.css'))
    if (!current || current === pathname) return asset
    return reply(302, null, { Location: current })
  }
  if (!get && request.headers.get('origin') !== url.origin) return reply(403)
  const record = /^([a-f0-9]{32}):([a-f0-9]{64})$/.exec(env.PIANO_ACCOUNT || '')
  if (!record) return reply(503)
  const [, salt, verifier] = record
  const db = env.DB
  if (pathname === '/auth/login' && request.method === 'POST') {
    if (!env.LOGIN_LIMIT) return reply(503)
    const ip = request.headers.get('CF-Connecting-IP') || 'local'
    if (!(await env.LOGIN_LIMIT.limit({ key: ip })).success) return reply(429)
    const cookie = await signIn(db, salt, verifier, await readJSON(request, 2048))
    return cookie ? reply(204, null, { 'Set-Cookie': cookie }) : reply(401)
  }
  const key = await sessionDigest(request, salt)
  if (pathname === '/auth/logout' && request.method === 'POST') {
    if (key) await db.prepare('DELETE FROM sessions WHERE digest=?').bind(key).run()
    return reply(204, null, { 'Set-Cookie': clearCookie })
  }
  const root = get && (pathname === '/' || pathname === '/index.html')
  if (!root && pathname !== '/api/progress') return reply(404)
  if (
    !key ||
    !(await db.prepare('SELECT 1 FROM sessions WHERE digest=? AND expires > unixepoch()').bind(key).first())
  ) {
    return root ? html(loginPage(salt)) : reply(401)
  }
  if (!root) return progress(request, db, url)
  const page = await env.ASSETS.fetch(new URL('/', url).href)
  if (!page.ok) return reply(503)
  return html((await page.text()).replace('<head>', '<head><meta name="keystep-cloud" content="1">'))
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env)
    } catch {
      return reply(503)
    }
  },
}
