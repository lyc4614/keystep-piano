import { timingSafeEqual } from 'node:crypto'
import { proofFor } from '../public/account.js'

const encoder = new TextEncoder()
const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
export const random = (length = 32) => hex(crypto.getRandomValues(new Uint8Array(length)))
const digest = async (text) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)))

export const verifierFor = (email, proof) =>
  digest('keystep:login:' + email.trim().toLowerCase() + ':' + proof)

export async function newAccount(email, password) {
  const salt = random(16)
  return salt + ':' + (await verifierFor(email, await proofFor(email, password, salt)))
}

const flags = '; Secure; HttpOnly; Path=/; SameSite=Lax'
const cookieName = '__Host-keystep'
export const clearCookie = cookieName + '=; Max-Age=0' + flags

export async function sessionDigest(request, salt) {
  const token = request.headers
    .get('cookie')
    ?.split(/;\s*/)
    .find((s) => s.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(salt + ':' + token) : null
}

export async function signIn(db, salt, verifier, input) {
  const { email, proof, remember } = input ?? {}
  if (
    typeof email !== 'string' ||
    email.length > 254 ||
    typeof proof !== 'string' ||
    !/^[a-f0-9]{64}$/.test(proof)
  )
    return null
  const candidate = await verifierFor(email, proof)
  if (!timingSafeEqual(encoder.encode(verifier), encoder.encode(candidate))) return null

  const age = remember === true ? 30 * 86400 : 8 * 3600
  const token = random()
  const key = await digest(salt + ':' + token)
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires <= unixepoch()'),
    db.prepare('INSERT INTO sessions(digest, expires) VALUES (?, unixepoch() + ?)').bind(key, age),
  ])
  return cookieName + '=' + token + '; Max-Age=' + age + flags
}
