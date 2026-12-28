import type { Clef, NoteEvent } from '../types/music'
import { getPitchInfo } from '../lib/musicTheory.ts'
import { makePhrase } from '../lib/learningExercises.ts'
import { getSongById } from './repertoire.ts'

export interface LessonSkill {
  kind: '听辨' | '找键' | '读谱' | '节奏' | '合手'
  title: string
  task: string
  hint: string
  repair: string
  away: string
}

export const lessonSkills: Record<string, LessonSkill> = {
  's0-l1': {
    kind: '听辨',
    title: '听出同一个音的轻重',
    task: '每题听两个相同音高的音，选出较响的那一个。可以重听。',
    hint: '注意音刚响起的一瞬间。较响的那一下通常也更明亮。',
    repair: '用 E4 连弹两次，先轻后响。交换顺序，再让同伴闭眼分辨。',
    away: '让双脚踩稳。轻弹三次，每次弹完检查手腕能否自由活动。坐姿和触键需要自己观察。',
  },
  's0-l2': {
    kind: '找键',
    title: '换个顺序找到三个 C',
    task: '按给出的顺序弹三个 C。先在琴上找到中央 C，再比较八度。',
    hint: '每组双黑键左边是 C。中央 C 左边一个八度是 C3，右边是 C5。',
    repair: '先只弹中央 C，向左找一个 C，再回中央，向右找一个 C。',
    away: '暂时盖住键盘标签，任选一组双黑键，在它左侧弹 C、右侧弹 E。换三组再试。',
  },
  's0-l3': {
    kind: '找键',
    title: '把指号变成一条旋律',
    task: '右手拇指放在中央 C，五指各占一个白键。按指号依次弹奏。系统检查音高，请自己核对指法。',
    hint: '在这个位置，1、2、3、4、5 指分别弹 C4、D4、E4、F4、G4。',
    repair: '把弹错的指号和前一个连成一组，慢练三次，再接上下一个音。',
    away: '换一个起点，让拇指放在 D4，再弹相同的指号。听一听，旋律的方向有没有变。',
  },
  's0-l4': {
    kind: '读谱',
    title: '读出《欢乐颂》的两小节',
    task: '每小节数四拍。一个音按一次，相同的两个音也要抬指再弹。这里只检查音高顺序。',
    hint: '从下加一线的 C4 开始，线到间、间到线各走一个白键。第一线是 E4。',
    repair: '先把错音所在小节逐音唱出来，再用一个手指找键。换回五指位，连弹两个小节。',
    away: '合上屏幕，唱出旋律并用手轻拍四分音符。再看谱，核对最后一个音。',
  },
  's1-l1': {
    kind: '读谱',
    title: '从高音地标读出相邻音',
    task: '先认出谱号圈住的第二线，读完一小节再落键。按谱面从左到右逐音弹。',
    hint: '第二线是 G4，向下到第一间是 F4。第三间是 C5，往下一格是 B4。',
    repair: '找到离错音最近的地标。先弹地标，再向上或向下挪一个白键，边挪边唱。',
    away: '在一张五线谱上圈出三个高音地标，任选一个，写出它紧邻的两个白键音。',
  },
  's1-l2': {
    kind: '节奏',
    title: '把“和”落在两拍正中',
    task: '先听四拍预备。第一拍重新响起时开始，只在实心圆处拍一下，空心圆处继续数。每次允许前后 150 毫秒。',
    hint: '把“一和二和三和四和”分成八个等长的格子。整拍跟响声，“和”落在两声之间。',
    repair: '先匀速拍八下。第二遍保持嘴里数八格，只拍实心圆。抢拍就等一等，拖拍就提前看下一格。',
    away: '右手敲四个整拍，左手只敲每个“和”。两手合起来应当像八个均匀的脚步。',
  },
  's1-l3': {
    kind: '读谱',
    title: '给低音谱表配上左手',
    task: '左手读一小节低音谱，确认音区再弹。留意音符是在两点之间，还是在第四线的上方。',
    hint: '两点夹着 F3，紧靠上方的第四间是 G3。第二间是 C3，上加一线是中央 C。',
    repair: '从 F3 向下弹到 C3，再往回弹。每次念出音名，遇到第四线就停一下。',
    away: '左手弹 C3 和 F3，右手找中央 C。想一想三个音各自写在低音谱表的哪里。',
  },
  's1-l4': {
    kind: '合手',
    title: '《晴空微风》的两次合手',
    task: '上下谱同一列的音一起按，前后相差不超过 250 毫秒。左手按住一小节，右手接着走。本次检查落键，延音由自己听。',
    hint: '先看每小节第一列，记住一低一高两个音。其余拍只需要动右手。',
    repair: '把小节第一拍单独拿出来。两手先贴键，数一、二，同时按下。合手稳定后再加右手第二个音。',
    away: '左手按住一个低音，右手轻弹四次。检查每次右手抬起时，左手是否也跟着松开。',
  },
  's2-l1': {
    kind: '合手',
    title: '《卡农》每两拍换一组',
    task: '边数四拍边弹第 1 和第 3 拍。每组同时落下两个音，间隔最多 250 毫秒。组与组之间的速度由你掌握。',
    hint: '一个空心符头带符干，占两拍。上下谱表两列各同时弹两键，数到第三拍再换。',
    repair: '先练两组间距离较远的那只手。移到新位置，等两手都贴键再弹，最后把等待缩短。',
    away: '练习时把“二、四”念出声，在这两拍看下一组音，手里保留上一组。',
  },
  's2-l2': {
    kind: '听辨',
    title: '听出三和弦里的三音',
    task: '每题先听单独的根音，再听包含它的和弦，判断是大三和弦还是小三和弦。',
    hint: '记住 C、E、G 与 C、E♭、G 的差别。试着只哼唱根音上方的第三个音级。',
    repair: '固定最低音与最高音，交替弹大三和小三和弦。把中间那个音单独唱出来，再听三个音合起来。',
    away: '请同伴只在 C 和 Cm 里任选其一。连续听对后，换 F 和 Fm 再试。',
  },
  's2-l3': {
    kind: '找键',
    title: '看级数，弹出和弦低音',
    task: '在 C 大调中，用左手按给出的和弦级数弹根音。范围是 F2 到 C3，每个级数只弹一个音。',
    hint: '1 级用 C3，5 级用 G2，6 级用 A2，4 级用 F2。换起点后，级数与音名的对应不变。',
    repair: '先念出每个级数的音名，再把它放进指定的低音区。特别留意 5 级的 G 在 C3 左边。',
    away: '左手每小节弹一次根音，右手先只弹和弦中最上面的音。听一遍，再把中间音加回来。',
  },
  's2-l4': {
    kind: '听辨',
    title: '辨别换和弦时的余音',
    task: '每题有两个和弦。听第二个和弦响起后，前一个是很快收住，还是持续叠在上面。示范用音符长短模拟两种换踏板效果。',
    hint: '集中听第一个和弦最低的音。新和弦开始半秒后，它是否还留在声音里？',
    repair: '先不用踏板弹两组和弦。再故意一直踩住踏板听一次，最后在新和弦落键后迅速换踏板，比较低音。',
    away: '单独练 E4 到 F4 的穿指。换指时保持音量接近，拇指轻轻经过掌下，别急着增加速度。',
  },
  's3-l1': {
    kind: '读谱',
    title: '在小节线后恢复调号',
    task: '先读谱号后的调号。遇到还原号，记住同一小节内同一音高的变化。到下一小节重新看调号。',
    hint: '一个升号让 F 变为 F♯，一个降号让 B 变为 B♭。还原号把这一小节内该音位恢复到白键。',
    repair: '找出小节线两侧重复出现的同一音位，分别说出它应该弹黑键还是白键，再对照琴键验证。',
    away: '把 G 大调里的 F♯ 临时还原，重复一次 F，再跨过小节线弹 F♯。写下这三个音，检查需要几个记号。',
  },
  's3-l2': {
    kind: '听辨',
    title: '哪一层声音更突出',
    task: '每题同时出现高音旋律与低音伴奏。听两遍，分辨演奏者把哪一层弹得更响。',
    hint: '先哼出上方的旋律，再听低音。找出不费力就能一路跟住的那一层。',
    repair: '把同一小节单独分手弹一次，记住两条线。合手时先夸大力度差，再一点点拉近。',
    away: '用手机录一段四小节的合手演奏。把播放音量调低，试着只跟唱旋律。记录哪一拍最容易被低音遮住。',
  },
  's4-l1': {
    kind: '合手',
    title: '独立读一条陌生的双手短句',
    task: '先看两小节，找出一起落键的位置。低音每小节换一次，右手每拍一音。双手落键最多相差 250 毫秒。',
    hint: '每小节从上到下找出第一组音，再单独看右手的走向。试着把小节末尾和下一个低音连起来。',
    repair: '找第一个出错的位置，往前退一个音开始练。先单手，再合手，最后换一条新旋律测试迁移。',
    away: '把今天最难的两拍写下来，明天先试弹一次再听示范。七天后录一遍完整乐句，比较停顿位置和旋律线。',
  },
}

export interface Strike {
  midi: number
  ms: number
}

export interface Check {
  label: string
  correct: boolean
  detail: string
}
export interface Sound {
  midi: number
  velocity: number
  at: number
  seconds: number
}
export interface ListeningQuestion {
  events: Sound[]
  answer: number
  reason: string
}
export type Listening = { type: 'listen'; choices: string[]; questions: ListeningQuestion[] }
export type Pattern = { type: 'rhythm'; slots: number[] }
export type Playing = {
  type: 'play'
  notes: NoteEvent[]
  groups: NoteEvent[][]
  ranges: [number, number][]
  symbols?: string[]
  clef?: Clef
  signature: number
}
export type Challenge = Listening | Pattern | Playing

function play(
  notes: NoteEvent[],
  ranges: [number, number][],
  clef?: Clef,
  symbols?: string[],
  signature = 0
): Playing {
  const beats = [...new Set(notes.map((n) => n.startBeat))].sort((a, b) => a - b)
  const groups = beats.map((b) => notes.filter((n) => n.startBeat === b))
  return { type: 'play', notes, groups, ranges, clef, symbols, signature }
}

function line(
  midis: number[],
  range: [number, number],
  clef: Clef = 'treble',
  symbols?: string[],
  signature = 0
) {
  return play(
    midis.map((midi, i) => ({
      id: 'lesson-' + i,
      midi,
      startBeat: i,
      duration: 1,
      clef,
      hand: clef === 'treble' ? 'right' : 'left',
      accidentalPref: signature < 0 ? 'flat' : 'sharp',
    })),
    [range],
    clef,
    symbols,
    signature
  )
}

function extract(id: string, offset: number) {
  return getSongById(id)
    .notes.filter((n) => n.startBeat >= offset && n.startBeat < offset + 8)
    .map(({ midi, hand, clef, startBeat, duration, id }) => ({
      id,
      midi,
      hand,
      clef,
      startBeat: startBeat - offset,
      duration,
    }))
}

function sound(midi: number, velocity: number, at: number, seconds = 0.48): Sound {
  return { midi, velocity, at, seconds }
}

function chord(midis: number[], at: number, seconds: number) {
  return midis.map((m) => sound(m, 0.65, at, seconds))
}

function hearing(
  choices: string[],
  build: (i: number, answer: number) => Omit<ListeningQuestion, 'answer'>
): Listening {
  // The order varies independently of pitch or root.
  const answers = [0, 1, Math.floor(Math.random() * 2), Math.floor(Math.random() * 2)]
  for (let i = answers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[answers[i], answers[j]] = [answers[j], answers[i]]
  }
  return { type: 'listen', choices, questions: answers.map((answer, i) => ({ answer, ...build(i, answer) })) }
}

export function buildChallenge(id: string, variant = 0, previous?: Challenge): Challenge {
  const pick = <T>(items: T[]) => items[variant % items.length]
  switch (id) {
    case 's0-l1':
      return hearing(['第一个更响', '第二个更响'], (i, a) => {
        const key = [64, 60, 67, 62][i]
        return {
          events: [sound(key, a === 0 ? 0.86 : 0.31, 0), sound(key, a === 1 ? 0.86 : 0.31, 850)],
          reason: '两个音高度相同，注意落键时的强弱。',
        }
      })
    case 's0-l2': {
      const order = pick([
        [60, 48, 72],
        [72, 60, 48],
        [48, 72, 60],
        [60, 72, 48],
      ])
      return line(
        order,
        [48, 76],
        'treble',
        order.map((m) => getPitchInfo(m).displayName)
      )
    }
    case 's0-l3': {
      const fingers = pick([
        [1, 2, 3, 5, 4, 3, 2, 1],
        [5, 4, 3, 1, 2, 3, 4, 5],
        [1, 3, 2, 4, 3, 5, 4, 2],
      ])
      return line(
        fingers.map((i) => [60, 62, 64, 65, 67][i - 1]),
        [60, 72],
        'treble',
        fingers.map((i) => i + ' 指')
      )
    }
    case 's0-l4':
      return play(extract('ode-to-joy', pick([0, 8, 24])), [[60, 72]], 'treble')
    case 's1-l1':
      return line(
        pick([
          [67, 65, 64, 65],
          [72, 71, 69, 67],
          [60, 64, 67, 69],
          [67, 69, 71, 72],
        ]),
        [60, 72]
      )
    case 's1-l2':
      return {
        type: 'rhythm',
        slots: pick([
          [0, 1, 3, 4, 6],
          [0, 2, 3, 5, 6],
          [0, 1, 3, 5, 6],
        ]),
      }
    case 's1-l3':
      return line(
        pick([
          [53, 55, 53, 52],
          [48, 50, 52, 53],
          [60, 59, 57, 55],
          [53, 50, 48, 52],
        ]),
        [48, 60],
        'bass'
      )
    case 's1-l4':
      return play(extract('morning-breeze', pick([0, 8, 4])), [
        [41, 53],
        [60, 72],
      ])
    case 's2-l1':
      return play(extract('canon-pop', pick([0, 8, 4])), [
        [40, 52],
        [65, 77],
      ])
    case 's2-l2':
      return hearing(['大三和弦', '小三和弦'], (i, a) => {
        const root = [60, 65, 55, 57][(i + variant) % 4]
        return {
          events: [sound(root, 0.68, 0), ...chord([root, root + 4 - a, root + 7], 750, 1.1)],
          reason: getPitchInfo(root).letter + ' 到三音相隔 ' + (4 - a) + ' 个半音。',
        }
      })
    case 's2-l3': {
      const degrees = pick([
        [1, 5, 6, 4],
        [6, 4, 1, 5],
        [4, 1, 5, 6],
        [5, 6, 4, 1],
      ])
      const roots: Record<number, number> = { 1: 48, 5: 43, 6: 45, 4: 41 }
      return line(
        degrees.map((d) => roots[d]),
        [40, 52],
        'bass',
        degrees.map((d) => d + ' 级')
      )
    }
    case 's2-l4':
      return hearing(['旧和弦已收住', '旧和弦持续重叠'], (i, a) => {
        const shift = [0, 2, -3, 5][(i + variant) % 4]
        const events = [
          ...chord([48, 60, 64, 67], 0, a ? 2.25 : 1.04),
          ...chord([43, 59, 62, 67], 1000, 1.35),
        ]
        return {
          events: events.map((e) => ({ ...e, midi: e.midi + shift })),
          reason: a ? '新低音响起后，原来的低音仍在延续。' : '最低音换了，原来的低音很快停止。',
        }
      })
    case 's3-l1':
      return variant % 2 === 0
        ? line([67, 66, 65, 65, 66, 67, 69, 67], [60, 72], 'treble', undefined, 1)
        : line([69, 70, 71, 71, 70, 69, 67, 65], [60, 72], 'treble', undefined, -1)
    case 's3-l2':
      return hearing(['高音旋律突出', '低音伴奏突出'], (i, a) => {
        const melody = [
          [76, 75, 76, 74],
          [69, 71, 72, 71],
          [67, 69, 71, 72],
          [74, 72, 71, 69],
        ][i]
        const bass = [
          [45, 52, 57, 52],
          [41, 48, 53, 48],
          [48, 55, 52, 55],
          [43, 50, 55, 50],
        ][i]
        const events = melody.flatMap((m, j) => [
          sound(m, a ? 0.31 : 0.9, j * 450, 0.45),
          sound(bass[j], a ? 0.9 : 0.31, j * 450, 0.45),
        ])
        return { events, reason: a ? '低音较响，试着哼出被盖住的高声部。' : '高音较响，低音轻轻托着旋律。' }
      })
    case 's4-l1': {
      const prior = previous?.type === 'play' ? previous.notes.filter((n) => n.hand === 'right') : []
      const melody = makePhrase(prior)
      const bass = melody
        .filter((n) => n.startBeat % 4 === 0)
        .map((n) => ({
          id: 'bass-' + n.startBeat,
          hand: 'left' as const,
          clef: 'bass' as const,
          startBeat: n.startBeat,
          duration: 4,
          midi: n.midi === 62 ? 43 : n.midi === 65 ? 41 : 48,
        }))
      return play(
        [...melody, ...bass],
        [
          [41, 53],
          [60, 72],
        ]
      )
    }
    default:
      throw new Error('No lesson activity for ' + id)
  }
}

export function assessGroup(group: NoteEvent[], played: Strike[], index: number): Check {
  const pitches = played.map((p) => p.midi)
  const matched = group.length === pitches.length && group.every((n) => pitches.includes(n.midi))
  const delay = played.length ? Math.round(played.at(-1)!.ms - played[0].ms) : 0
  const together = delay <= 250
  const flat = group.some((n) => n.accidentalPref === 'flat')
  const actual = pitches.map((m) => getPitchInfo(m, flat ? 'flat' : 'sharp').displayName).join(' + ')
  const expected = group.map((n) => getPitchInfo(n.midi, n.accidentalPref).displayName).join(' + ')
  return {
    label: '第 ' + (index + 1) + ' 组',
    correct: matched && together,
    detail: !matched
      ? '应弹 ' + expected + '，弹了 ' + actual + '。'
      : !together
        ? '音高正确，两手相差 ' + delay + ' 毫秒。先把两手都放到位再一起弹。'
        : expected,
  }
}

export const HALF_BEAT_MS = 400
export const SLOT_LABELS = ['一', '和', '二', '和', '三', '和', '四', '和']

// Give a missed note its musical context. Keep the original rests and the two
// voices in sync, rather than replaying each MIDI input as a separate step.
export function correction(activity: Challenge, index: number) {
  if (activity.type === 'listen') return { label: '重听这一题', events: activity.questions[index].events }
  if (activity.type === 'rhythm')
    return { label: '听标准节奏', events: activity.slots.map((s) => sound(64, 0.74, s * HALF_BEAT_MS, 0.14)) }
  const start = Math.max(0, index - 1)
  const end = Math.min(activity.groups.length, index + 2)
  const offset = activity.groups[start][0].startBeat
  const beatMs = 650
  const events = activity.groups
    .slice(start, end)
    .flat()
    .map((n) =>
      sound(
        n.midi,
        n.hand === 'left' && !activity.clef ? 0.55 : 0.74,
        (n.startBeat - offset) * beatMs,
        n.duration * (beatMs / 1000) * 0.9
      )
    )
  return { label: '听第 ' + (start + 1) + '–' + end + ' 组', events }
}
export function assessTaps(slots: number[], times: number[]): Check[] {
  const pending = [...times]
  const result = slots.map((slot) => {
    const target = slot * HALF_BEAT_MS
    const [closest] = pending
      .map((ms, i) => ({ i, delta: Math.round(ms - target) }))
      .sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))
    const label = '第 ' + (slot + 1) + ' 格'
    if (!closest || Math.abs(closest.delta) >= HALF_BEAT_MS / 2)
      return { label, correct: false, detail: '这里漏拍了。' }
    pending.splice(closest.i, 1)
    return {
      label,
      correct: Math.abs(closest.delta) <= 150,
      detail: (closest.delta < 0 ? '提前 ' : '延后 ') + Math.abs(closest.delta) + ' 毫秒。',
    }
  })
  return [
    ...result,
    ...pending.map((ms) => ({
      label: '多拍',
      correct: false,
      detail: '第 ' + Math.min(8, Math.round(ms / HALF_BEAT_MS) + 1) + ' 格附近多拍了一下。',
    })),
  ]
}

export function qualifies(checks: Check[]) {
  return checks.length > 0 && checks.every((c) => c.correct)
}
