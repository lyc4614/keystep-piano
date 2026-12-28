import type { Stage } from '../types/music'

export const CURRICULUM: Stage[] = [
  {
    id: 'stage-0',
    index: 0,
    code: 'Stage 0',
    title: '认识琴键',
    timeframe: '第 1 周',
    subtitle: '从坐姿到第一段五指旋律',
    outcome: '找到中央 C，弹出《欢乐颂》的前两小节。',
    accent: '#11634f',
    lessons: [
      {
        id: 's0-l1',
        stageId: 'stage-0',
        order: 1,
        title: '坐好，试着弹一个音',
        durationMin: 4,
        summary: '让手自然垂下，再把前臂抬到琴键的高度。试着保留刚才放松的弧度。',
        goals: ['调整坐距', '听见轻重变化'],
        blocks: [
          {
            type: 'text',
            heading: '先听一听，手指落下后能不能放松',
            paragraphs: [
              '用中指轻轻按下一个白键，听它慢慢消失。再试一次，把声音弹得稍响一点。',
              '轻和响取决于琴槌击弦的速度。第一次慢慢落键，第二次让手指稍快一些，声音响起后再压琴键不会让它更响。',
              '还没有琴时，可以在桌面轻点两下，再用下方的键盘认音。普通电脑键盘无法测量你的下键力度。',
            ],
          },
          {
            type: 'checklist',
            title: '弹之前，检查这四件事',
            items: [
              { title: '坐在键盘中间', detail: '在琴凳前半部坐稳，双脚有支撑，身体能向两侧活动。' },
              { title: '让前臂接近水平', detail: '调整琴凳高度，让肘部自然下垂，肩膀放松。' },
              { title: '让手指自然弯曲', detail: '手掌轻轻拱起，指尖触键。拇指用侧面接触琴键。' },
              { title: '听到琴声后松开多余的力', detail: '保持按键，看看手腕能否轻微活动。再把手放回膝盖。' },
            ],
          },
          {
            type: 'keyboard-demo',
            range: [60, 67],
            highlightMidis: [64],
            title: '听一听，试着按下 E4',
            description: '试听轻、响两个音，再按电脑键 E、点亮起的白键或弹 MIDI 琴。',
          },
        ],
      },
      {
        id: 's0-l2',
        stageId: 'stage-0',
        order: 2,
        title: '在黑键旁找到三个 C',
        durationMin: 5,
        summary: '先看黑键的分组。双黑键左边的白键是 C，三黑键左边的白键是 F。',
        goals: ['定位中央 C', '分辨三个不同音高的 C'],
        blocks: [
          {
            type: 'text',
            heading: '中央 C 在哪里',
            paragraphs: [
              '标准 88 键钢琴上，从左数第四个 C 就是中央 C，记作 C4。',
              '向左跳一组是 C3，向右跳一组是 C5。相邻两个 C 相隔一个八度。',
              '先把手放在双黑键上。左侧白键是 C，夹在中间的是 D，右侧白键是 E。开始时可以先摸出形状，再低头验证。',
            ],
          },
          {
            type: 'keyboard-demo',
            title: '找出 C3、C4 和 C5',
            description: '看每组双黑键左侧的白键。可以点琴键、按对应字母或用 MIDI 电钢琴。',
            range: [48, 76],
            highlightMidis: [60],
            targetMidis: [48, 60, 72],
            prompt: '找出 C3、C4（中央 C）和 C5',
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '唱一唱',
            content: '按固定唱名法，C、D、E、F、G、A、B 依次唱作 Do、Re、Mi、Fa、Sol、La、Si。',
          },
        ],
      },
      {
        id: 's0-l3',
        stageId: 'stage-0',
        order: 3,
        title: '五根手指，五个白键',
        durationMin: 6,
        summary: '看懂谱面的小数字，再用右手从中央 C 向上走五个白键。',
        goals: ['分清指号与音高', '弹出 C4–G4'],
        blocks: [
          {
            type: 'text',
            heading: '同一个指号，能弹不同的音',
            paragraphs: [
              '从拇指到小指依次数 1、2、3、4、5。左右手的指号相同。',
              '看到指号 3，就用中指弹音符指定的琴键。手的位置变了，中指弹的音也会变。',
            ],
          },
          {
            type: 'hand-diagram',
            caption: '对照图示，分别动一动两只手的 2 指和 4 指。',
          },
          {
            type: 'keyboard-demo',
            title: '从 C4 弹到 G4',
            description:
              '先弹 1、2、3，再弹 3、4、5。把两组接起来，从左到右弹五个白键，再倒着弹回来。电脑键盘用 Q W E R T。',
            range: [55, 72],
            highlightMidis: [60, 62, 64, 65, 67],
          },
        ],
      },
      {
        id: 's0-l4',
        stageId: 'stage-0',
        order: 4,
        title: '弹出《欢乐颂》开头',
        durationMin: 8,
        summary: '一个小节数四拍。先听两小节，再照着谱弹出同样的八个音。',
        goals: ['区分音符时值', '独立读两个小节'],
        blocks: [
          {
            type: 'staff-demo',
            title: '第一小节，先找相同的音',
            description:
              '高音谱表有五条线，从下往上数。最下面那条线是 E4，往上走到线间是 F4，再上一条线是 G4。前两个音在同一高度，第二次要抬指再弹。',
            clef: 'treble',
            notes: [
              { midi: 64, clef: 'treble', label: 'Mi · 3 指' },
              { midi: 64, clef: 'treble', label: 'Mi · 再弹一次' },
              { midi: 65, clef: 'treble', label: 'Fa · 4 指' },
              { midi: 67, clef: 'treble', label: 'Sol · 5 指' },
            ],
          },
          {
            type: 'checklist',
            title: '在 4/4 拍里，每小节有四个四分音符的时值',
            items: [
              { title: '四分音符 · 1 拍', detail: '实心符头加符干，没有符尾。每数一下弹一个音。' },
              { title: '二分音符 · 2 拍', detail: '空心符头加符干，按住琴键数两下。' },
              { title: '全音符 · 4 拍', detail: '没有符干的空心符头，持续整小节。' },
              {
                title: '附点四分音符 · 1 拍半',
                detail: '符头右边的点让时值多出一半。试着在第 4 小节找到它。',
              },
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '先听再弹',
            content:
              '第 1 小节是 Mi、Mi、Fa、Sol，每个音各一拍。第 2 小节从 Sol 回到 Re。两小节都弹顺后，换一段没听过的旋律试试。',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'ode-to-joy',
          label: '试弹前两小节',
        },
      },
    ],
  },
  {
    id: 'stage-1',
    index: 1,
    code: 'Stage 1',
    title: '从单音读到双手',
    timeframe: '第 2–4 周',
    subtitle: '用熟悉的地标推算相邻音',
    outcome: '能读出高低音谱表的常用音，把两手对准同一拍。',
    accent: '#287362',
    lessons: [
      {
        id: 's1-l1',
        stageId: 'stage-1',
        order: 1,
        title: '高音谱表的三个地标',
        durationMin: 8,
        summary: '从下往上数线和间。找到中央 C、G4 和 C5，再读它们旁边的音。',
        goals: ['识别 C4、G4、C5', '试读一段新谱'],
        blocks: [
          {
            type: 'text',
            heading: '从 G4 往下走',
            paragraphs: [
              '高音谱号的圆圈围住第二线的 G4。以 C 大调白键为例，从线到相邻的间，或从间到相邻的线，手指走到相邻白键。',
              '从 G4 往下一格是第一间的 F4。再往下一格，第一线上的音就是 E4。',
              '从 G4 往上是第二间的 A4，接着是第三线的 B4 和第三间的 C5。两个相邻的线音之间，琴上会隔一个白键。',
            ],
          },
          {
            type: 'staff-demo',
            title: '点音符听一听',
            description: '先找到三个地标，再唱出 E4，最后点它验证。',
            clef: 'treble',
            notes: [
              { midi: 60, clef: 'treble', label: '中央 C4（下加一线）', isLandmark: true },
              { midi: 64, clef: 'treble', label: 'E4（第一线）' },
              { midi: 67, clef: 'treble', label: '高音 G4（谱号卷住的第二线）', isLandmark: true },
              { midi: 72, clef: 'treble', label: '高音 C5（第三间）', isLandmark: true },
            ],
          },
          {
            type: 'tip',
            variant: 'info',
            title: '少看一个提示',
            content: '在工作台切到地标模式，遇到没有标记的音，试着从相邻地标推算。熟悉后再做一次纯谱小测。',
          },
        ],
        practiceLink: {
          type: 'drill',
          drill: 'sight',
          label: '练习认音',
        },
      },
      {
        id: 's1-l2',
        stageId: 'stage-1',
        order: 2,
        title: '八分音符和切分节奏',
        durationMin: 6,
        summary: '把一拍分成两半，试着在两拍之间准确落下一个音。',
        goals: ['数出半拍', '辨别抢拍与拖拍'],
        blocks: [
          {
            type: 'text',
            heading: '先数整拍，再加入半拍',
            paragraphs: [
              '用四分音符作一拍，两个八分音符就占一拍。匀速念「一 和 二 和 三 和 四 和」，把每一个“和”放在两拍正中间。',
              '在“一”的“和”上弹一个音，让它延续越过第二拍。这个重心落在弱位的节奏，就是一种切分。',
              '先试四拍。第一拍弹两下，第二拍的正拍不弹，在“和”上再弹，第三拍和第四拍各弹一下。数到整拍时保持节拍不变。',
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '给自己四拍准备',
            content: '听完四拍，跟着圆点按空格。偏早就放松等一等，偏晚就提前看下一拍。',
          },
        ],
        practiceLink: {
          type: 'drill',
          drill: 'rhythm',
          label: '打开节奏练习',
        },
      },
      {
        id: 's1-l3',
        stageId: 'stage-1',
        order: 3,
        title: '低音谱表里的 F',
        durationMin: 8,
        summary: '看低音谱号右边的两个点，它们夹住的第四线就是 F3。',
        goals: ['找到 C3、F3、C4', '读出左手谱'],
        blocks: [
          {
            type: 'text',
            heading: '两个谱表，共用一个中央 C',
            paragraphs: [
              '高音谱表的下加一线和低音谱表的上加一线，都表示中央 C4。',
              '低音谱表第四线是 F3，往上一格就是 G3。试着先找到 F3，再算出 G3。',
              '在右边两点之间找到 F3，向下走三格，依次是 E3、D3、C3。注意低音谱表的第二线是 B2，高音谱表的第二线才是 G4。',
            ],
          },
          {
            type: 'staff-demo',
            title: '听一遍低音谱表',
            description: '依次点按 C3、F3、G3、C4，再试着用左手找到它们。',
            clef: 'bass',
            notes: [
              { midi: 48, clef: 'bass', label: '低音 C3（第二间）', isLandmark: true },
              { midi: 53, clef: 'bass', label: '低音 F3（两点夹住的第四线）', isLandmark: true },
              { midi: 55, clef: 'bass', label: 'G3（第四间）' },
              { midi: 60, clef: 'bass', label: '中央 C4（上加一线）', isLandmark: true },
            ],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'starlight-relay',
          label: '练《星光接力》左手',
        },
      },
      {
        id: 's1-l4',
        stageId: 'stage-1',
        order: 4,
        title: '《晴空微风》第一次合手',
        durationMin: 12,
        summary: '让左手的长音托住右手旋律。先分手练习，再把两手的起音对齐。',
        goals: ['保持左手长音', '双手同步落键'],
        blocks: [
          {
            type: 'text',
            heading: '先把第一小节缩成两件事',
            paragraphs: [
              '从上到下看第一列，上方的 E4 和下方的 C3 同时弹。接下来，只有上方的 G4、E4、C4 在移动。',
              '在桌面上让左手按住一个点，右手敲四下。第一下两手一起落下，数到四之后才一起放开，再移到琴上。',
            ],
          },
          {
            type: 'checklist',
            title: '以开头四小节为例',
            items: [
              { title: '右手唱出旋律', detail: '先弹右手，留意第 2 小节的 Mi 要保持两拍。' },
              { title: '左手弹四个低音', detail: '每小节第一拍换音。前四个低音是 C3、G2、A2、F2。' },
              { title: '把第一拍对齐', detail: '前四小节的左手各按四拍。第 7 小节有变化，第 3 拍就要换音。' },
            ],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'morning-breeze',
          label: '先练《晴空微风》右手',
        },
      },
    ],
  },
  {
    id: 'stage-2',
    index: 2,
    code: 'Stage 2',
    title: '流行和弦与伴奏',
    timeframe: '第 2–3 个月',
    subtitle: '从长音到柱式和分解伴奏',
    outcome: '辨别大、小三和弦，给一段旋律配上左手。',
    accent: '#996133',
    lessons: [
      {
        id: 's2-l1',
        stageId: 'stage-2',
        order: 1,
        title: '《卡农》的两拍一换',
        durationMin: 10,
        summary: '先找到两手同时发声的拍点，再连接每一次换和弦。',
        goals: ['读出同时发声的音', '慢练两小节'],
        blocks: [
          {
            type: 'text',
            heading: '盯住第一拍和第三拍',
            paragraphs: [
              '《卡农》这个版本的开头，每两拍换一个和弦。跟着数一、二、三、四，只在一和三落键。',
              '第 1 小节先一起弹 C3 和 E5，再一起弹 G2 和 D5。数第二拍、第四拍时，手指继续按住。',
              '第 2 小节的两组是 A2 与 C5、E2 与 B4。右手一直在往下走，左手的跳进更大。先看左手要移到哪里，再用余光看右手。',
            ],
          },
          {
            type: 'tip',
            variant: 'warning',
            title: '接上下一小节',
            content: '先练两小节，再从第 2 小节接到第 3 小节。开启节拍跟弹后，从 60% 速度开始。',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'canon-pop',
          label: '慢练《卡农》开头',
        },
      },
      {
        id: 's2-l2',
        stageId: 'stage-2',
        order: 2,
        title: '大三和弦与小三和弦',
        durationMin: 8,
        summary: '从同一个根音出发，把中间的音降低半音，听听声音发生了什么变化。',
        goals: ['听辨大三与小三和弦', '找出不同的音'],
        blocks: [
          {
            type: 'text',
            heading: '试试把 E 降低半音',
            paragraphs: [
              '一起按 C、E、G 得到 C 大三和弦。把中间的 E 换成 E♭，保留另外两个音，就得到 C 小三和弦。',
              '在 C 大调的白键上，用隔一个白键取一个音的方法，可以弹出 C、F、G 三个大三和弦，Dm、Em、Am 三个小三和弦，还有一个 B 减三和弦。',
            ],
          },
          {
            type: 'chord-compare',
            title: '先听 C 和 Cm，再比较 F 和 Fm',
            description: '点卡片试听。注意哪些琴键亮起，有些和弦把音换了八度以方便连接。',
            items: [
              {
                name: 'C',
                label: 'C 大三和弦（1 级）',
                mood: '阳光、安定、像回到家',
                midis: [60, 64, 67],
                bassMidi: 48,
              },
              {
                name: 'Cm',
                label: 'C 小三和弦',
                mood: '听中间的 E 降为 E♭',
                midis: [60, 63, 67],
                bassMidi: 48,
              },
              {
                name: 'Am',
                label: 'A 小三和弦（6 级）',
                mood: '与 C 和弦共用 C、E 两音',
                midis: [60, 64, 69],
                bassMidi: 45,
              },
              {
                name: 'F',
                label: 'F 大三和弦（4 级）',
                mood: '开阔、温暖、故事展开',
                midis: [60, 65, 69],
                bassMidi: 41,
              },
              { name: 'Fm', label: 'F 小三和弦', mood: '把 A 降为 A♭', midis: [60, 65, 68], bassMidi: 41 },
              {
                name: 'G',
                label: 'G 大三和弦（5 级）',
                mood: '有推力、想迫切回到 C',
                midis: [59, 62, 67],
                bassMidi: 43,
              },
            ],
          },
        ],
        practiceLink: {
          type: 'drill',
          drill: 'chord',
          label: '打开和弦工坊',
        },
      },
      {
        id: 's2-l3',
        stageId: 'stage-2',
        order: 3,
        title: '和弦进行里的重复规律',
        durationMin: 10,
        summary: '听一遍 C、G、Am、F，再到曲子里找相同的和弦进行。',
        goals: ['跟唱低音', '读出和弦级数'],
        blocks: [
          {
            type: 'text',
            heading: '先在低音区找到四个根音',
            paragraphs: [
              '这里的数字表示音阶级数。把 C 大调的 C、D、E、F、G、A、B 依次记作 1 至 7。C、G、Am、F 的根音就是 1、5、6、4。',
              '左手从 C3 开始。往左找到 G2，再往右一步到 A2，最后往左找到 F2。先让四个音的间隔一样长。',
            ],
          },
          {
            type: 'progression-demo',
            title: '1–5–6–4 在 C 大调里怎么弹',
            description: '数字对应音阶的级数。先跟着弹每个和弦最低的一个音，再听完整和声。',
            chords: [
              { symbol: 'C', roman: '1 (I)', leftMidis: [48, 55], rightMidis: [60, 64, 67] },
              { symbol: 'G', roman: '5 (V)', leftMidis: [43, 50], rightMidis: [59, 62, 67] },
              { symbol: 'Am', roman: '6 (vi)', leftMidis: [45, 52], rightMidis: [60, 64, 69] },
              { symbol: 'F', roman: '4 (IV)', leftMidis: [41, 48], rightMidis: [60, 65, 69] },
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '从和弦到伴奏',
            content: '听《盛夏午后》左手同时落下的音，再听《雨后窗台》怎样把和弦里的音拆开弹。',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'summer-afternoon',
          label: '练《盛夏午后》左手',
        },
      },
      {
        id: 's2-l4',
        stageId: 'stage-2',
        order: 4,
        title: '换指与延音踏板',
        durationMin: 10,
        summary: '在 C 大调音阶中换指，再试着让两个和弦既连贯又清晰。',
        goals: ['右手穿指与跨指', '听辨换踏板的时机'],
        blocks: [
          {
            type: 'keyboard-demo',
            title: '把换指缩到四个音',
            description:
              '先用右手 2、3、1、2 指弹 D、E、F、G。听 E 和 F 之间有没有停顿。再用 2、1、3、2 指原路返回。',
            range: [60, 72],
            highlightMidis: [62, 64, 65, 67],
          },
          {
            type: 'checklist',
            title: '在真琴上试三次',
            items: [
              {
                title: '右手上行',
                detail: '用 1、2、3 指弹 C、D、E，拇指自然从掌下移到 F。再用 2、3、4、5 指弹 G、A、B、C。',
              },
              { title: '右手下行', detail: '从高音 C 往回弹，到 F 后让中指越过拇指接 E，继续弹 D、C。' },
              {
                title: '换和弦时换踏板',
                detail:
                  '新和弦落键后，保持手指按下，抬起右踏板清掉旧和声，再踩下。慢慢试，听两个和弦是否清楚。',
              },
            ],
          },
          {
            type: 'tip',
            variant: 'info',
            title: '在工作台练踏板',
            content: '使用电脑时按住 Shift 延音，松开即可清掉余音。连接电钢琴后也可以用 MIDI 延音踏板。',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'rain-window',
          label: '练《雨后窗台》',
        },
      },
    ],
  },
  {
    id: 'stage-3',
    index: 3,
    code: 'Stage 3',
    title: '调号与乐句',
    timeframe: '第 4–6 个月',
    subtitle: '走出 C 大调，听见旋律的起伏',
    outcome: '看清升降与还原记号，让旋律和伴奏有层次。',
    accent: '#83643f',
    lessons: [
      {
        id: 's3-l1',
        stageId: 'stage-3',
        order: 1,
        title: '升号、降号与还原号',
        durationMin: 8,
        summary: '调号写在谱号之后。临时变音记号则写在具体的音符前。',
        goals: ['认识 G 大调与 F 大调', '判断临时变音的范围'],
        blocks: [
          {
            type: 'text',
            heading: '先看调号，再看小节内的变化',
            paragraphs: [
              '调号有一个升号时，默认各个八度的 F 都升为 F♯，例如 G 大调。一个降号时则默认把 B 弹成 B♭，例如 F 大调。',
              '临时升降号通常管同一小节、同一谱表、同一八度的同名音，遇到新的变音记号时改变。♮ 表示还原为本位音。',
              '升高半音就是移到右边紧邻的琴键，降低半音则向左。G 大调里，若 F♯ 遇到还原号，后面同一小节、同一八度的 F 也按白键。跨过小节线后重新按 F♯。',
            ],
          },
          {
            type: 'keyboard-demo',
            title: '听 G 大调上行音阶',
            description: '从 G4 弹到 G5，第七个音是 F♯5，位置在白键 F5 和 G5 之间。',
            range: [60, 81],
            highlightMidis: [67, 69, 71, 72, 74, 76, 78, 79],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'night-voyage',
          label: '练《夜航星光》',
        },
      },
      {
        id: 's3-l2',
        stageId: 'stage-3',
        order: 2,
        title: '旋律和伴奏的层次',
        durationMin: 10,
        summary: '听《致爱丽丝》开头的两个相邻音，再留意左手加入后旋律是否仍然清楚。',
        goals: ['控制左右手音量', '找到还原记号'],
        blocks: [
          {
            type: 'text',
            heading: '先让一只手唱出来',
            paragraphs: [
              '把右手的旋律哼一遍。弹的时候先只加左手每小节第一个音，让左手贴着键面慢一点落下，右手保持原来的力度。',
              '再把左手其余音加回来。如果旋律有一个音听不清，单独练这个位置的两手落键，逐渐减轻下面的声音。',
            ],
          },
          {
            type: 'checklist',
            title: '听三个细节',
            items: [
              {
                title: '第 2 小节的 D',
                detail: '开头出现 D♯5，第 3 拍的 D5 前有还原号，手指从黑键回到白键。',
              },
              {
                title: '第 3 小节的低音',
                detail: '左手依次弹 A2、E3、A3。先轻一点弹左手，听听右手旋律能否连起来。',
              },
              {
                title: '最后一个长音',
                detail: '数满三拍，听和声怎样落稳。用真琴或支持力度的电钢琴试试不同的收尾。',
              },
            ],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'fur-elise',
          label: '读《致爱丽丝》开头',
        },
      },
    ],
  },
  {
    id: 'stage-4',
    index: 4,
    code: 'Stage 4',
    title: '独立读谱',
    timeframe: '6 个月+',
    subtitle: '练习一首没听过的新曲',
    outcome: '读谱、分段、慢练，再录下自己的演奏。',
    accent: '#24635c',
    lessons: [
      {
        id: 's4-l1',
        stageId: 'stage-4',
        order: 1,
        title: '给一首新曲安排七天',
        durationMin: 10,
        summary: '挑一段自己喜欢的新谱。每天只解决一个问题，最后录音回听。',
        goals: ['分段慢练', '回听后确定下次练什么'],
        blocks: [
          {
            type: 'text',
            heading: '新谱到手，先静看十秒',
            paragraphs: [
              '沿谱面横着看，找重复的形状。再竖着看，找需要两手一起落下的位置。轻拍一个能让最难那一拍也弹稳的速度。',
              '第一次弹奏中途出错，先保持脉搏走到句尾。第二次只取错音和前后各一个音。等这三个音稳定，再从上一小节接过来。',
            ],
          },
          {
            type: 'checklist',
            title: '按自己的进度调整天数',
            items: [
              { title: '第 1 天 · 读谱', detail: '先标出拍号、调号和重复的乐句。读一小段，再听示范。' },
              { title: '第 2–3 天 · 分手', detail: '一次只练两到四小节，各自弹顺后再试合手。' },
              { title: '第 4–5 天 · 连接', detail: '选最难的两小节，慢练后把它们和前后小节连接起来。' },
              { title: '第 6 天 · 提速', detail: '能稳定弹完再稍微提速，逐渐加入踏板与强弱。' },
              {
                title: '第 7 天 · 回听',
                detail: '用手机录一次完整演奏。挑出一个想改善的地方，安排在下次练习的开头。',
              },
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '换一段新乐句',
            content: '在没有唱名与琴键提示的情况下读一段新谱，看看哪些音还需要复习。',
          },
        ],
        practiceLink: { type: 'drill', drill: 'transfer', label: '试读一段新谱' },
      },
    ],
  },
]

export const ALL_LESSONS = CURRICULUM.flatMap((s) => s.lessons)
