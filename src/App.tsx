import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react'
import { AudioLines, Cable, CircleGauge, LibraryBig, Moon, Piano, Sun, BookOpen, House } from 'lucide-react'
import type { AppTab, DrillTab, PracticePreset, PracticeSession, UserProgress } from './types/music'
import { getSongById } from './data/repertoire'
import { pianoAudio } from './lib/pianoAudio'
import { grandBank } from './lib/grandBank'
import { midiManager, type MidiDeviceInfo, type MidiSupportStatus } from './lib/midiManager'
import {
  addTime,
  createDefaultProgress,
  loadProgress,
  mark,
  recordSong,
  recordLesson,
  saveProgress,
  parseProgress,
  PROGRESS_KEY,
} from './lib/storage'
import { clock } from './lib/plan'
import { CloudProgress, CLOUD_KEY } from './lib/cloudProgress'
import { SyncControl } from './components/SyncControl'
import { DashboardView } from './components/DashboardView'
import { RoadmapView } from './components/RoadmapView'
import { PracticeStudio } from './components/PracticeStudio'
import { DrillsView } from './components/DrillsView'
import { RepertoireView } from './components/RepertoireView'
import { MidiModal } from './components/MidiModal'
import { MetronomePopover } from './components/MetronomePopover'
import './shell.css'

const nav = [
  ['dashboard', '今日练琴', '今日', House],
  ['roadmap', '学习路线', '课程', BookOpen],
  ['studio', '跟弹练习', '跟弹', Piano],
  ['drills', '专项训练', '专项', AudioLines],
  ['repertoire', '分级曲库', '曲库', LibraryBig],
] as const

export function App() {
  const [cloud] = useState(() =>
    document.querySelector('meta[name="keystep-cloud"]') ? new CloudProgress() : null
  )
  const [progress, setLocal] = useState(() => cloud?.value ?? loadProgress())
  const [cloudStatus, setCloudStatus] = useState(cloud?.status)
  const [syncOpen, setSyncOpen] = useState(false)
  const setProgress = useCallback(
    (change: SetStateAction<UserProgress>) => {
      if (cloud) cloud.edit(change)
      else setLocal(change)
    },
    [cloud]
  )
  const [activeTab, setTab] = useState<AppTab>('dashboard')
  // A remote song selection must not remount the player mid-performance.
  const [studioSong, setStudioSong] = useState(progress.activeSongId)
  const [lesson, setLesson] = useState<string | null>(null)
  const [startInLab, setStartInLab] = useState(false)
  const [drill, setDrill] = useState<DrillTab>('sight')
  const [preset, setPreset] = useState<PracticePreset>()
  const [standMode, setStand] = useState(false)
  const [midiOpen, setMidiOpen] = useState(false)
  const [metronome, setMetronome] = useState(false)
  const [status, setStatus] = useState<MidiSupportStatus>('idle')
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([])
  const [lastNote, setLastNote] = useState<{ midi: number; velocity: number } | null>(null)
  const [saved, setSaved] = useState(true)
  const [running, setRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const timerTicks = useRef(0)
  const readTimer = useCallback(() => timerTicks.current, [])
  const synced = useRef<UserProgress | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme
  }, [progress.theme])
  useEffect(() => {
    pianoAudio.setPreset(progress.tonePreset)
    if (progress.tonePreset !== 'ep') {
      grandBank.boot()
      if (devices.length) grandBank.expand()
    }
  }, [progress.tonePreset, devices.length])
  useEffect(() => {
    pianoAudio.configure(progress.audio)
  }, [progress.audio])
  useEffect(() => {
    if (cloud) return
    const success = synced.current === progress || saveProgress(progress)
    if (success !== saved) queueMicrotask(() => setSaved(success))
  }, [progress, saved, cloud])

  useEffect(() => {
    if (!cloud) return
    let timer: number | undefined
    const sync = () => {
      window.clearTimeout(timer)
      timer = undefined
      if (cloud.status !== '重新登录') void cloud.sync()
    }
    const changed = (e: StorageEvent) => {
      if (e.key === CLOUD_KEY) cloud.read()
      if (e.key === 'keystep_logout') window.location.reload()
    }
    const visible = () => {
      if (!document.hidden || cloud.dirty) sync()
    }
    const tick = window.setInterval(() => {
      if (!document.hidden) sync()
    }, 30000)
    const unsubscribe = cloud.subscribe((anotherTab) => {
      if (anotherTab) setRunning(false)
      setLocal(cloud.value)
      setSaved(cloud.saved)
      setCloudStatus(cloud.status)
      if (cloud.status === '待同步' && timer === undefined) {
        const delay = cloud.checkedAt && Date.now() - cloud.checkedAt < 3000 ? 4000 : 1200
        timer = window.setTimeout(sync, delay)
      }
    })
    window.addEventListener('online', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('storage', changed)
    document.addEventListener('visibilitychange', visible)
    sync()
    return () => {
      unsubscribe()
      window.clearInterval(tick)
      window.clearTimeout(timer)
      window.removeEventListener('online', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('storage', changed)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [cloud])

  useEffect(() => {
    if (cloud) return
    // Stop this tab's clock before it can overwrite a newer save in another tab.
    const sync = (event: StorageEvent) => {
      if (event.key !== PROGRESS_KEY || !event.newValue) return
      try {
        if (localStorage.getItem(PROGRESS_KEY) !== event.newValue) return
        const latest = parseProgress(event.newValue)
        synced.current = latest
        setRunning(false)
        setProgress(latest)
      } catch {
        /* Keep the open session if the remote copy cannot be read. */
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [cloud, setProgress])

  useEffect(() => {
    void midiManager.probeSilently()
    const unsub = midiManager.subscribe({
      onDevicesChange: (list, state) => {
        setDevices(list)
        setStatus(state)
      },
      onNoteOn: (midi, velocity) => {
        pianoAudio.playKey(midi, velocity)
        setLastNote({ midi, velocity })
      },
      onNoteOff: (midi) => pianoAudio.noteOff(midi),
      onSustain: (active) => pianoAudio.setSustain(active),
    })
    const blur = () => pianoAudio.stopAll()
    window.addEventListener('blur', blur)
    return () => {
      unsub()
      window.removeEventListener('blur', blur)
    }
  }, [])
  useEffect(() => {
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMidiOpen(false)
        setMetronome(false)
        setStand(false)
      }
      if (midiOpen || syncOpen) e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', dismiss, true)
    return () => window.removeEventListener('keydown', dismiss, true)
  }, [midiOpen, syncOpen])
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      timerTicks.current++
      setElapsed((t) => t + 1)
      setProgress((p) => addTime(p, 1))
    }, 1000)
    return () => window.clearInterval(id)
  }, [running, setProgress])

  function navigate(tab: AppTab) {
    if (tab !== activeTab) pianoAudio.stopAll()
    setStand(false)
    setMetronome(false)
    setTab(tab)
    window.scrollTo(0, 0)
  }
  function openSong(id: string, next?: PracticePreset) {
    setStudioSong(id)
    setPreset(next)
    setProgress((p) => ({ ...p, activeSongId: id }))
    navigate('studio')
  }
  function openDrill(tab: DrillTab) {
    setDrill(tab)
    navigate('drills')
  }
  function openLesson(id: string | null, assessment = false) {
    setStartInLab(assessment)
    setLesson(id)
    navigate('roadmap')
  }
  function restore(p: UserProgress) {
    if (cloud) {
      const error = cloud.mergeBackup(p)
      if (error) return error
    } else setProgress(p)
    setRunning(false)
    setElapsed(0)
    setPreset(undefined)
    setLesson(null)
  }

  const onSession = useCallback(
    (s: PracticeSession, manualSeconds: number) => {
      const seconds = Math.max(0, s.durationSec - manualSeconds)
      setProgress((p) => recordSong(p, s, seconds))
    },
    [setProgress]
  )
  const onSight = useCallback(
    (midi: number, correct: boolean, ms: number, streak: number) => {
      setProgress((p) => {
        const s = p.sightReadingStats
        const weight = Math.min(s.total, 20)
        const c = Math.max(0, (s.mistakeCounts[midi] || 0) + (correct ? -1 : 1))
        const result = {
          ...p,
          sightReadingStats: {
            total: s.total + 1,
            correct: s.correct + Number(correct),
            avgReactionMs: Math.round((s.avgReactionMs * weight + ms) / (weight + 1)),
            bestStreak: Math.max(streak, s.bestStreak),
            mistakeCounts: { ...s.mistakeCounts, [midi]: c },
          },
        }
        return mark(result, 'drill')
      })
    },
    [setProgress]
  )
  const onRhythm = useCallback(
    (id: string, score: number) => {
      setProgress((p) =>
        mark(
          {
            ...p,
            rhythmBestScores: { ...p.rhythmBestScores, [id]: Math.max(p.rhythmBestScores[id] || 0, score) },
          },
          'drill'
        )
      )
    },
    [setProgress]
  )
  const onChord = useCallback(
    (correct: boolean) => {
      setProgress((p) =>
        mark(
          {
            ...p,
            chordQuizStats: {
              total: p.chordQuizStats.total + 1,
              correct: p.chordQuizStats.correct + Number(correct),
            },
          },
          'drill'
        )
      )
    },
    [setProgress]
  )
  const onTransfer = useCallback(
    (correct: number, total: number) => {
      const at = new Date().toISOString()
      setProgress((p) =>
        mark({ ...p, transfers: [{ correct, total, at }, ...p.transfers].slice(0, 1000) }, 'drill')
      )
    },
    [setProgress]
  )
  const isStand = activeTab === 'studio' && standMode
  const night = progress.theme === 'night'
  return (
    <>
      {!isStand && (
        <header className="ks-bar">
          <div className="ks-wrap ks-top">
            <button className="ks-brand" onClick={() => navigate('dashboard')} aria-label="拾键 KeyStep 首页">
              <img src="./favicon.svg" alt="" width={36} height={36} />
              <b>拾键</b>
              <span>KeyStep</span>
            </button>
            <nav aria-label="主导航">
              {nav.map(([id, title, short, Icon]) => (
                <button
                  key={id}
                  aria-label={title}
                  aria-current={activeTab === id ? 'page' : undefined}
                  onClick={() => {
                    if (id === 'roadmap') setLesson(null)
                    if (id === 'studio' && activeTab !== 'studio') {
                      setStudioSong(progress.activeSongId)
                      setPreset(undefined)
                    }
                    navigate(id)
                  }}
                >
                  <Icon size={17} />
                  <span>{title}</span>
                  <small>{short}</small>
                </button>
              ))}
            </nav>
            <div className="ks-tools">
              <SyncControl
                cloud={cloud}
                status={cloudStatus}
                progress={progress}
                open={syncOpen}
                onOpen={() => {
                  setMetronome(false)
                  setSyncOpen(true)
                }}
                onClose={() => setSyncOpen(false)}
                onPause={() => setRunning(false)}
              />
              {running && (
                <button onClick={() => setRunning(false)} title="暂停计时" className="ks-live">
                  {clock(elapsed)}
                </button>
              )}
              <button
                className="ks-connect"
                title="MIDI 与音色"
                aria-label="MIDI 与音色"
                onClick={() => {
                  setMidiOpen(true)
                  setMetronome(false)
                }}
              >
                <Cable size={17} />
                <span>{devices.length ? '已连接' : '音色 · MIDI'}</span>
                {devices.length > 0 && <i />}
              </button>
              <button
                title="独立节拍器"
                aria-label="独立节拍器"
                aria-expanded={metronome}
                onClick={() => setMetronome((v) => !v)}
              >
                <CircleGauge size={19} />
              </button>
              <button
                title={night ? '切换浅色' : '切换深色'}
                aria-label={night ? '切换浅色' : '切换深色'}
                onClick={() => setProgress((p) => ({ ...p, theme: night ? 'ivory' : 'night' }))}
              >
                {night ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>
        </header>
      )}
      {!saved && (
        <div role="alert" className="ks-warning">
          无法保存到浏览器，请在今日练琴页导出备份。
        </div>
      )}
      <main className={isStand ? 'ks-stand' : 'ks-wrap ks-main ks-' + activeTab}>
        {activeTab === 'dashboard' && (
          <DashboardView
            progress={progress}
            cloudStatus={cloudStatus}
            running={running}
            elapsed={elapsed}
            toggleTimer={() => setRunning((v) => !v)}
            addMinutes={() => setProgress((p) => addTime(p, 300))}
            onGoal={(goal) => setProgress((p) => ({ ...p, goal }))}
            onOpenSong={openSong}
            onOpenLesson={openLesson}
            onOpenDrill={openDrill}
            onRestore={restore}
            onReset={() => restore(createDefaultProgress())}
            onLibrary={() => navigate('repertoire')}
          />
        )}
        {activeTab === 'roadmap' && (
          <RoadmapView
            startInLab={startInLab}
            attempts={progress.lessonAttempts}
            onAttempt={(result) => setProgress((p) => recordLesson(p, result))}
            completedLessonIds={progress.completedLessonIds}
            selectedLessonId={lesson}
            onSelectLesson={setLesson}
            onToggleLessonComplete={(id) =>
              setProgress((p) =>
                p.completedLessonIds.includes(id)
                  ? { ...p, completedLessonIds: p.completedLessonIds.filter((i) => i !== id) }
                  : mark({ ...p, completedLessonIds: [...p.completedLessonIds, id] }, 'lesson')
              )
            }
            onOpenSong={openSong}
            onOpenDrill={openDrill}
          />
        )}
        {activeTab === 'studio' && (
          <PracticeStudio
            key={studioSong}
            song={getSongById(studioSong)}
            preset={preset}
            onSelectSong={(id) => {
              setStudioSong(id)
              setPreset(undefined)
              setProgress((p) => ({ ...p, activeSongId: id }))
            }}
            guideLevel={progress.guideLevel}
            onGuideLevelChange={(guideLevel) => setProgress((p) => ({ ...p, guideLevel }))}
            standMode={standMode}
            onToggleStandMode={() => setStand((v) => !v)}
            onRecordSongSession={onSession}
            readTimer={readTimer}
            onOpenTransfer={() => openDrill('transfer')}
            midiConnectedCount={devices.length}
            blocked={midiOpen || syncOpen}
          />
        )}
        {activeTab === 'drills' && (
          <DrillsView
            initialTab={drill}
            progress={progress}
            onRecordSightResult={onSight}
            onRecordRhythmScore={onRhythm}
            onRecordChordQuiz={onChord}
            onRecordTransfer={onTransfer}
          />
        )}
        {activeTab === 'repertoire' && (
          <RepertoireView
            progress={progress}
            onOpenSong={openSong}
            onToggleFavorite={(id) =>
              setProgress((p) => ({
                ...p,
                favoriteSongIds: p.favoriteSongIds.includes(id)
                  ? p.favoriteSongIds.filter((s) => s !== id)
                  : [...p.favoriteSongIds, id],
              }))
            }
          />
        )}
      </main>
      <MidiModal
        open={midiOpen}
        onClose={() => setMidiOpen(false)}
        midiStatus={status}
        midiDevices={devices}
        lastMidiNote={lastNote}
        onRetryMidi={() => void midiManager.retry()}
        audio={progress.audio}
        onAudioChange={(audio) => setProgress((p) => ({ ...p, audio }))}
        tonePreset={progress.tonePreset}
        onTonePresetChange={(tonePreset) => setProgress((p) => ({ ...p, tonePreset }))}
      />
      {metronome && <MetronomePopover onClose={() => setMetronome(false)} />}
    </>
  )
}

export default App
