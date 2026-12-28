import React, { useCallback, useEffect, useState } from 'react'
import {
  BookOpen,
  Cable,
  Compass,
  Gauge,
  LayoutDashboard,
  Library,
  Moon,
  Piano,
  Sun,
  Zap,
} from 'lucide-react'
import type {
  AppTab,
  DrillTab,
  GuideLevel,
  TonePreset,
  UserProgress,
} from './types/music'
import { getSongById } from './data/repertoire'
import { getTodayKey } from './lib/musicTheory'
import { pianoAudio } from './lib/pianoAudio'
import {
  midiManager,
  type MidiDeviceInfo,
  type MidiSupportStatus,
} from './lib/midiManager'
import {
  createDefaultProgress,
  loadProgress,
  saveProgress,
} from './lib/storage'
import { DashboardView } from './components/DashboardView'
import { RoadmapView } from './components/RoadmapView'
import { PracticeStudio } from './components/PracticeStudio'
import { DrillsView } from './components/DrillsView'
import { RepertoireView } from './components/RepertoireView'
import { MidiModal } from './components/MidiModal'
import { MetronomePopover } from './components/MetronomePopover'

export function App() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress())
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard')
  const [targetLessonId, setTargetLessonId] = useState<string | null>(null)
  const [targetDrillTab, setTargetDrillTab] = useState<DrillTab>('sight')
  const [standMode, setStandMode] = useState(false)
  const [midiModalOpen, setMidiModalOpen] = useState(false)
  const [metronomeOpen, setMetronomeOpen] = useState(false)

  // Global MIDI state
  const [midiStatus, setMidiStatus] = useState<MidiSupportStatus>('idle')
  const [midiDevices, setMidiDevices] = useState<MidiDeviceInfo[]>([])
  const [lastMidiNote, setLastMidiNote] = useState<{
    midi: number
    velocity: number
  } | null>(null)

  // Practice session timer
  const [timerRunning, setTimerRunning] = useState(false)
  const [timerSeconds, setTimerSeconds] = useState(0)

  // Apply theme & piano tone preset
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', progress.theme)
    pianoAudio.setPreset(progress.tonePreset)
    saveProgress(progress)
  }, [progress])

  // Silently check Web MIDI availability (never ambushes first-time visitors with a permission popup)
  useEffect(() => {
    void midiManager.probeSilently()
    return midiManager.subscribe({
      onDevicesChange: (devices, status) => {
        setMidiDevices(devices)
        setMidiStatus(status)
      },
      onNoteOn: (midi, velocity) => {
        pianoAudio.noteOn(midi, velocity)
        setLastMidiNote({ midi, velocity })
      },
      onNoteOff: (midi) => {
        pianoAudio.noteOff(midi)
      },
      onSustain: (active) => {
        pianoAudio.setSustain(active)
      },
    })
  }, [])

  // Practice Timer tick & minute persistence
  useEffect(() => {
    if (!timerRunning) return
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        const next = prev + 1
        if (next % 60 === 0) {
          const today = getTodayKey()
          setProgress((p) => ({
            ...p,
            dailyMinutesByDate: {
              ...p.dailyMinutesByDate,
              [today]: (p.dailyMinutesByDate[today] || 0) + 1,
            },
          }))
        }
        return next
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [timerRunning])

  const markDailyTask = useCallback((task: 'drill' | 'lesson' | 'song') => {
    const today = getTodayKey()
    setProgress((p) => {
      const cur = p.dailyChecklistByDate[today] || {
        drill: false,
        lesson: false,
        song: false,
      }
      if (cur[task]) return p
      return {
        ...p,
        dailyChecklistByDate: {
          ...p.dailyChecklistByDate,
          [today]: { ...cur, [task]: true },
        },
      }
    })
  }, [])

  const handleToggleLessonComplete = useCallback(
    (lessonId: string) => {
      setProgress((p) => {
        const exists = p.completedLessonIds.includes(lessonId)
        const nextIds = exists
          ? p.completedLessonIds.filter((id) => id !== lessonId)
          : [...p.completedLessonIds, lessonId]
        return { ...p, completedLessonIds: nextIds }
      })
      markDailyTask('lesson')
    },
    [markDailyTask]
  )

  const handleRecordSongSession = useCallback(
    (songId: string, accuracy: number) => {
      const today = getTodayKey()
      setProgress((p) => {
        const prev = p.songStats[songId]
        const bestAccuracy = Math.max(prev?.bestAccuracy || 0, accuracy)
        return {
          ...p,
          songStats: {
            ...p.songStats,
            [songId]: {
              bestAccuracy,
              sessions: (prev?.sessions || 0) + 1,
              lastPlayedAt: today,
              mastered: bestAccuracy >= 88,
            },
          },
          dailyMinutesByDate: {
            ...p.dailyMinutesByDate,
            [today]: Math.max(1, p.dailyMinutesByDate[today] || 0),
          },
        }
      })
      markDailyTask('song')
    },
    [markDailyTask]
  )

  const handleRecordSightResult = useCallback(
    (midi: number, correct: boolean, reactionMs: number, streak: number) => {
      setProgress((p) => {
        const s = p.sightReadingStats
        const total = s.total + 1
        const nextCorrect = s.correct + (correct ? 1 : 0)
        const avgReactionMs =
          s.total === 0
            ? reactionMs
            : Math.round((s.avgReactionMs * Math.min(s.total, 20) + reactionMs) / (Math.min(s.total, 20) + 1))
        const mistakeCounts = { ...s.mistakeCounts }
        if (!correct) {
          mistakeCounts[midi] = (mistakeCounts[midi] || 0) + 1
        } else if (mistakeCounts[midi] && mistakeCounts[midi] > 0) {
          mistakeCounts[midi] = Math.max(0, mistakeCounts[midi] - 1)
        }
        return {
          ...p,
          sightReadingStats: {
            total,
            correct: nextCorrect,
            avgReactionMs,
            bestStreak: Math.max(s.bestStreak, streak),
            mistakeCounts,
          },
        }
      })
      markDailyTask('drill')
    },
    [markDailyTask]
  )

  const handleRecordRhythmScore = useCallback(
    (patternId: string, score: number) => {
      setProgress((p) => ({
        ...p,
        rhythmBestScores: {
          ...p.rhythmBestScores,
          [patternId]: Math.max(p.rhythmBestScores[patternId] || 0, score),
        },
      }))
      markDailyTask('drill')
    },
    [markDailyTask]
  )

  const handleRecordChordQuiz = useCallback(
    (correct: boolean) => {
      setProgress((p) => ({
        ...p,
        chordQuizStats: {
          total: p.chordQuizStats.total + 1,
          correct: p.chordQuizStats.correct + (correct ? 1 : 0),
        },
      }))
      markDailyTask('drill')
    },
    [markDailyTask]
  )

  const handleOpenSong = useCallback((songId: string) => {
    setProgress((p) => ({ ...p, activeSongId: songId }))
    setActiveTab('studio')
  }, [])

  const handleOpenLesson = useCallback((lessonId: string) => {
    setTargetLessonId(lessonId)
    setActiveTab('roadmap')
  }, [])

  const handleOpenDrill = useCallback((drill: DrillTab) => {
    setTargetDrillTab(drill)
    setActiveTab('drills')
  }, [])

  const handleExportProgress = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `keystep-piano-backup-${getTodayKey()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleResetProgress = () => {
    if (window.confirm('确定清空本地学习记录并重新开始吗？')) {
      const fresh = createDefaultProgress()
      setProgress(fresh)
      setTimerSeconds(0)
      setTimerRunning(false)
    }
  }

  const activeSong = getSongById(progress.activeSongId)

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: '今日练琴', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'roadmap', label: '学习路线', icon: <Compass className="w-4 h-4" /> },
    { id: 'studio', label: '跟弹工作台', icon: <Piano className="w-4 h-4" /> },
    { id: 'drills', label: '专项训练', icon: <Zap className="w-4 h-4" /> },
    { id: 'repertoire', label: '分级曲库', icon: <Library className="w-4 h-4" /> },
  ]

  const isStandActive = standMode && activeTab === 'studio'

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navigation Bar (Hidden in Music Stand Mode for maximum sheet visibility) */}
      {!isStandActive && (
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-md"
          style={{
            backgroundColor:
              progress.theme === 'ivory'
                ? 'rgba(248, 245, 239, 0.88)'
                : 'rgba(20, 21, 24, 0.88)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="max-w-7xl mx-auto px-4 h-15 flex items-center justify-between gap-3">
            {/* Brand */}
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
            >
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center text-white shadow-xs"
                style={{ backgroundColor: 'var(--accent-rh)' }}
              >
                <BookOpen className="w-4 h-4" />
              </div>
              <div className="text-left leading-tight">
                <div className="text-sm font-bold tracking-tight">拾键 KeyStep</div>
                <div className="text-[10px] hidden sm:block" style={{ color: 'var(--text-muted)' }}>
                  零基础钢琴五线谱自学
                </div>
              </div>
            </button>

            {/* Primary Nav */}
            <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              {navItems.map((item) => {
                const active = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'roadmap') setTargetLessonId(null)
                      setActiveTab(item.id)
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-rh-soft)' : 'transparent',
                      color: active ? 'var(--accent-rh)' : 'var(--text-secondary)',
                    }}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                )
              })}
            </nav>

            {/* Utility Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setMidiModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor:
                    midiDevices.length > 0 ? 'var(--accent-ok)' : 'var(--border-subtle)',
                  backgroundColor:
                    midiDevices.length > 0 ? 'var(--accent-ok-soft)' : 'var(--bg-surface)',
                  color:
                    midiDevices.length > 0 ? 'var(--accent-ok)' : 'var(--text-secondary)',
                }}
              >
                <Cable className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {midiDevices.length > 0 ? midiDevices[0].name.slice(0, 14) : 'MIDI / 音色'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMetronomeOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer"
                style={{
                  borderColor: metronomeOpen ? 'var(--accent-lh)' : 'var(--border-subtle)',
                  backgroundColor: metronomeOpen ? 'var(--accent-lh-soft)' : 'var(--bg-surface)',
                  color: metronomeOpen ? 'var(--accent-lh)' : 'var(--text-secondary)',
                }}
                title="独立节拍器"
              >
                <Gauge className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">节拍器</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setProgress((p) => ({
                    ...p,
                    theme: p.theme === 'ivory' ? 'night' : 'ivory',
                  }))
                }
                className="p-2 rounded-xl border cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
                title={progress.theme === 'ivory' ? '切换深夜琴房深色模式' : '切换象牙乐谱暖白模式'}
              >
                {progress.theme === 'ivory' ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Compact Nav Strip */}
          <div
            className="md:hidden flex items-center justify-around border-t px-2 py-1.5 overflow-x-auto"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {navItems.map((item) => {
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'roadmap') setTargetLessonId(null)
                    setActiveTab(item.id)
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--accent-rh-soft)' : 'transparent',
                    color: active ? 'var(--accent-rh)' : 'var(--text-secondary)',
                  }}
                >
                  {item.icon}
                  {item.label}
                </button>
              )
            })}
          </div>
        </header>
      )}

      {/* Main Content Workspace */}
      <main
        className={`flex-1 w-full mx-auto px-4 ${
          isStandActive ? 'max-w-[1440px] py-3' : 'max-w-7xl py-6'
        }`}
      >
        {activeTab === 'dashboard' && (
          <DashboardView
            progress={progress}
            timerRunning={timerRunning}
            timerSeconds={timerSeconds}
            onToggleTimer={() => setTimerRunning((r) => !r)}
            onAddManualMinutes={(mins) => {
              const today = getTodayKey()
              setProgress((p) => ({
                ...p,
                dailyMinutesByDate: {
                  ...p.dailyMinutesByDate,
                  [today]: (p.dailyMinutesByDate[today] || 0) + mins,
                },
              }))
            }}
            onOpenLesson={handleOpenLesson}
            onOpenSong={handleOpenSong}
            onOpenDrill={handleOpenDrill}
            onOpenMidiModal={() => setMidiModalOpen(true)}
            onDismissIntroBanner={() =>
              setProgress((p) => ({ ...p, hideIntroBanner: true }))
            }
            onExportProgress={handleExportProgress}
            onResetProgress={handleResetProgress}
            midiConnectedCount={midiDevices.length}
          />
        )}

        {activeTab === 'roadmap' && (
          <RoadmapView
            completedLessonIds={progress.completedLessonIds}
            selectedLessonId={targetLessonId}
            onSelectLesson={setTargetLessonId}
            onToggleLessonComplete={handleToggleLessonComplete}
            onOpenSong={handleOpenSong}
            onOpenDrill={handleOpenDrill}
          />
        )}

        {activeTab === 'studio' && (
          <PracticeStudio
            song={activeSong}
            onSelectSong={(id) =>
              setProgress((p) => ({ ...p, activeSongId: id }))
            }
            guideLevel={progress.guideLevel}
            onGuideLevelChange={(level: GuideLevel) =>
              setProgress((p) => ({ ...p, guideLevel: level }))
            }
            standMode={standMode}
            onToggleStandMode={() => setStandMode((s) => !s)}
            onRecordSongSession={handleRecordSongSession}
            midiConnectedCount={midiDevices.length}
          />
        )}

        {activeTab === 'drills' && (
          <DrillsView
            initialTab={targetDrillTab}
            progress={progress}
            onRecordSightResult={handleRecordSightResult}
            onRecordRhythmScore={handleRecordRhythmScore}
            onRecordChordQuiz={handleRecordChordQuiz}
          />
        )}

        {activeTab === 'repertoire' && (
          <RepertoireView
            progress={progress}
            onOpenSong={handleOpenSong}
            onToggleFavorite={(songId) =>
              setProgress((p) => {
                const exists = p.favoriteSongIds.includes(songId)
                return {
                  ...p,
                  favoriteSongIds: exists
                    ? p.favoriteSongIds.filter((id) => id !== songId)
                    : [...p.favoriteSongIds, songId],
                }
              })
            }
          />
        )}
      </main>

      {/* Modals & Popovers */}
      <MidiModal
        open={midiModalOpen}
        onClose={() => setMidiModalOpen(false)}
        midiStatus={midiStatus}
        midiDevices={midiDevices}
        lastMidiNote={lastMidiNote}
        onRetryMidi={() => void midiManager.retry()}
        tonePreset={progress.tonePreset}
        onTonePresetChange={(preset: TonePreset) =>
          setProgress((p) => ({ ...p, tonePreset: preset }))
        }
      />

      <MetronomePopover
        open={metronomeOpen}
        onClose={() => setMetronomeOpen(false)}
      />
    </div>
  )
}

export default App
