import type { UserProgress } from '../types/music'
import { createDefaultProgress, parseProgress } from './storage.ts'
import { mergeProgress } from './mergeProgress.ts'

export const CLOUD_KEY = 'keystep_cloud_v1'
export const CLOUD_URL = 'https://keystep-piano.lyc4614.workers.dev/'

type Write = { id: string; revision: number; progress: UserProgress }
type State = {
  revision: number
  base: UserProgress
  value: UserProgress
  pending?: Write
}
export type Status = '连接中' | '同步中' | '已同步' | '待同步' | '重新登录' | '等待联网' | '同步失败'
type Update = UserProgress | ((p: UserProgress) => UserProgress)
type Storage = Pick<typeof localStorage, 'getItem' | 'setItem'>
const same = (a: UserProgress, b: UserProgress) => a === b || JSON.stringify(a) === JSON.stringify(b)
const parse = (value: unknown) => parseProgress(JSON.stringify(value))

function empty(): State {
  const value = createDefaultProgress()
  return { revision: 0, base: value, value }
}

function decode(raw: string): State {
  const { revision, base, value, pending } = JSON.parse(raw)
  if (!Number.isSafeInteger(revision) || revision < 0) throw Error('版本无效')
  const state: State = { revision, base: parse(base), value: parse(value) }
  if (pending) {
    if (pending.revision !== revision || typeof pending.id !== 'string') throw Error('同步请求无效')
    state.pending = { id: pending.id, revision, progress: parse(pending.progress) }
  }
  return state
}

export class CloudProgress {
  private state = empty()
  private raw: string | null = null
  private active?: Promise<void>
  private storage: Storage
  private send: typeof fetch
  saved = true
  status: Status = '连接中'
  checkedAt = 0
  private onChange: (anotherTab: boolean) => void = () => {}

  subscribe(listener: (anotherTab: boolean) => void) {
    this.onChange = listener
    return () => {
      this.onChange = () => {}
    }
  }

  constructor(
    storage: Storage = {
      getItem: (k) => localStorage.getItem(k),
      setItem: (k, v) => localStorage.setItem(k, v),
    },
    send: typeof fetch = (url, init) => fetch(url, init)
  ) {
    this.storage = storage
    this.send = send
    this.read()
  }

  get value() {
    return this.state.value
  }
  get dirty() {
    return !!this.state.pending || !same(this.state.value, this.state.base)
  }

  private report(status: Status, anotherTab = false) {
    this.status = status
    this.onChange(anotherTab)
  }

  // Keep the base, unsent changes and any in-flight request in a single
  // localStorage write. Other tabs adopt the same request ID before retrying.
  read() {
    if (!this.saved) return
    try {
      const raw = this.storage.getItem(CLOUD_KEY)
      if (!raw || raw === this.raw) return
      this.state = decode(raw)
      this.raw = raw
      this.report(this.dirty ? '待同步' : '已同步', true)
    } catch {
      this.saved = false
      this.onChange(false)
    }
  }

  private save(next: State) {
    this.state = next
    try {
      const raw = JSON.stringify(next)
      this.storage.setItem(CLOUD_KEY, raw)
      this.raw = raw
      this.saved = true
    } catch {
      this.saved = false
    }
    this.onChange(false)
  }

  edit(update: Update) {
    this.read()
    const value = typeof update === 'function' ? update(this.value) : update
    if (value === this.value) return
    // A foreground refresh can be in flight while the previous server state
    // is still marked clean. Never show that stale confirmation after an edit.
    if (this.status !== '重新登录') this.status = this.active ? '同步中' : '待同步'
    this.save({ ...this.state, value })
  }

  mergeBackup(backup: UserProgress) {
    this.read()
    if (this.status !== '已同步' || this.dirty) return '请在同步完成后重新选择备份。'
    const merged = mergeProgress(this.value, backup)
    // Leave room for the write envelope and subsequent practice below the
    // Worker's 1.5 MB request limit. Reject before mutating local storage.
    if (new TextEncoder().encode(JSON.stringify(merged)).byteLength > 1_400_000) {
      return '合并后记录超过 1.4 MB，未改动当前进度。请保留原备份。'
    }
    this.edit(merged)
  }

  private async request(url: string, init: RequestInit = {}) {
    const response = await this.send(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      ...init,
    })
    if (response.status === 401) this.report('重新登录')
    if (!response.ok && response.status !== 409) throw Error('同步请求失败')
    return response
  }

  private async pull() {
    const since = this.state.revision
    const res = await this.request('/api/progress?since=' + since)
    if (res.status === 204) return
    const { revision, progress } = await res.json()
    this.read()
    if (!Number.isSafeInteger(revision) || revision < since) throw Error('云端版本无效')
    if (revision <= this.state.revision || this.state.pending) return
    const remote = parse(progress)
    const value = this.dirty ? mergeProgress(remote, this.value, this.state.base) : remote
    this.save({ revision, base: remote, value })
  }

  private async push() {
    const pending = this.state.pending ?? {
      id: crypto.randomUUID(),
      revision: this.state.revision,
      progress: this.value,
    }
    if (!this.state.pending) this.save({ ...this.state, pending })
    const response = await this.request('/api/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pending),
    })
    const conflict = response.status === 409
    const result = conflict ? null : await response.json()
    this.read()
    if (this.state.pending?.id !== pending.id) return
    if (conflict) {
      // A rejected write cannot have been applied. Keep all edits, including
      // those made while waiting for the server, and rebase on the new head.
      this.save({ ...this.state, pending: undefined })
      await this.pull()
    } else {
      if (result.revision !== pending.revision + 1) throw Error('版本确认失败')
      this.save({ revision: result.revision, base: pending.progress, value: this.value })
    }
  }

  private async exchange() {
    this.read()
    if (!this.checkedAt || this.dirty) this.report('同步中')
    if (this.state.pending) {
      // Resolve a possibly committed write before calculating any deltas.
      await this.push()
      if (!this.state.pending) await this.pull()
    } else if (!this.dirty || !this.checkedAt) await this.pull()
    for (let attempt = 0; attempt < 2 && this.dirty; attempt++) await this.push()
    this.checkedAt = Date.now()
    this.report(this.dirty ? '待同步' : '已同步')
  }

  sync() {
    if (this.active) return this.active
    this.active = this.exchange()
      .catch(() => {
        if (this.status !== '重新登录')
          this.report(globalThis.navigator?.onLine === false ? '等待联网' : '同步失败')
      })
      .finally(() => {
        this.active = undefined
      })
    return this.active
  }

  async logout() {
    await this.sync()
    if (this.dirty || this.status !== '已同步') return false
    try {
      await this.request('/auth/logout', { method: 'POST' })
      return true
    } catch {
      this.report('同步失败')
      return false
    }
  }
}
