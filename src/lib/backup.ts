import { getTodayKey } from './musicTheory.ts'
import type { UserProgress } from '../types/music'

export function exportBackup(progress: UserProgress) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'keystep-piano-backup-' + getTodayKey() + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
