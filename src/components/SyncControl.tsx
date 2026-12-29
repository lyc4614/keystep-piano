import { useLayoutEffect, useRef, useState } from 'react'
import { Cloud, CloudCheck, CloudOff, Download, LogOut, RefreshCw, X } from 'lucide-react'
import type { UserProgress } from '../types/music'
import { CLOUD_URL, type CloudProgress, type Status } from '../lib/cloudProgress'
import { exportBackup } from '../lib/backup'

interface Props {
  cloud: CloudProgress | null
  status?: Status
  progress: UserProgress
  open: boolean
  onOpen: () => void
  onClose: () => void
  onPause: () => void
}

export function SyncControl({ cloud, status, progress, open, onOpen, onClose, onPause }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useLayoutEffect(() => {
    if (!open || !dialog.current) return
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [open])
  if (window.location.protocol === 'file:') return null
  const localData =
    progress.history.length ||
    progress.lessonAttempts.length ||
    progress.completedLessonIds.length ||
    progress.transfers.length ||
    progress.favoriteSongIds.length ||
    progress.sightReadingStats.total ||
    progress.chordQuizStats.total ||
    Object.keys(progress.songStats).length ||
    Object.keys(progress.dailyMinutesByDate).length ||
    Object.keys(progress.dailySeconds).length ||
    Object.keys(progress.rhythmBestScores).length
  const expired = status === '重新登录'
  const failed = expired || status === '同步失败' || status === '等待联网'
  const Icon = failed ? CloudOff : status === '已同步' ? CloudCheck : Cloud

  async function logout() {
    if (!cloud || busy) return
    onPause()
    setBusy(true)
    setMessage('')
    if (await cloud.logout()) {
      try {
        localStorage.setItem('keystep_logout', String(Date.now()))
      } catch {
        /* storage unavailable */
      }
      window.location.replace('/')
      return
    }
    setBusy(false)
    setMessage('请先完成同步，或导出备份后重新登录。')
  }
  return (
    <>
      <button
        className={'ks-cloud' + (failed ? ' ks-cloud-error' : '')}
        aria-label={status ? '进度同步，' + status : '邮箱登录'}
        title={status ? '进度同步 · ' + status : '邮箱登录，同步练琴进度'}
        aria-haspopup={cloud || localData ? 'dialog' : undefined}
        onClick={() => {
          if (!cloud && !localData) return window.location.assign(CLOUD_URL)
          setMessage('')
          onOpen()
        }}
      >
        <Icon size={18} />
        <span>{status ?? '邮箱登录'}</span>
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="ks-sync-panel"
          aria-labelledby="sync-title"
          onCancel={onClose}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose()
          }}
        >
          <section>
            <div className="ks-sync-heading">
              <Icon size={22} />
              <h2 id="sync-title">{cloud ? '练琴进度 · ' + status : '带上本机练习记录'}</h2>
              <button onClick={onClose} aria-label="关闭同步窗口">
                <X size={19} />
              </button>
            </div>
            {cloud ? (
              <>
                <p role="status">
                  {expired
                    ? '登录已过期。重新登录后会继续同步这台设备上的记录。'
                    : failed
                      ? '暂时无法连接云端。联网后会自动重试，也可以先导出备份。'
                      : status === '已同步'
                        ? '课程、练习成绩、时长和收藏已保存。其他设备登录同一账号就能接着练。'
                        : '练习记录会自动上传。换设备前请等到「已同步」。'}
                </p>
                <p className="ks-sync-note">退出后此设备仍保留本机缓存，请使用个人浏览器。</p>
                {message && <p role="alert">{message}</p>}
                {expired ? (
                  <button className="ks-sync-primary" onClick={() => window.location.reload()}>
                    重新登录
                  </button>
                ) : (
                  <button
                    className="ks-sync-primary"
                    disabled={busy || status === '同步中'}
                    onClick={async () => {
                      setBusy(true)
                      setMessage('')
                      await cloud.sync()
                      setBusy(false)
                      if (cloud.status === '已同步') setMessage('已检查云端，进度是最新的。')
                    }}
                  >
                    <RefreshCw size={16} />
                    立即同步
                  </button>
                )}
                <div className="ks-sync-actions">
                  <button onClick={() => exportBackup(progress)}>
                    <Download size={15} />
                    导出备份
                  </button>
                  {!expired && (
                    <button disabled={busy} onClick={() => void logout()}>
                      <LogOut size={15} />
                      退出登录
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p>
                  这里有本机记录。首次使用云端时，先导出备份，再用邮箱登录。在「今日练琴」底部选择「合并备份」，选取刚才的
                  JSON 文件。
                </p>
                <p className="ks-sync-note">登录后请收藏云端网址。原站记录会继续保留。</p>
                <button className="ks-sync-primary" onClick={() => exportBackup(progress)}>
                  <Download size={16} />
                  导出本机备份
                </button>
                <button className="ks-sync-link" onClick={() => window.location.assign(CLOUD_URL)}>
                  前往邮箱登录
                </button>
              </>
            )}
          </section>
        </dialog>
      )}
    </>
  )
}
