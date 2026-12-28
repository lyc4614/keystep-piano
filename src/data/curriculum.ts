import type { Stage } from '../types/music'

export const CURRICULUM: Stage[] = [
  {
    id: 'stage-0',
    index: 0,
    code: 'Stage 0',
    title: '零基础破冰与手型认知',
    timeframe: '第 1 周',
    subtitle: '买琴前后都能立刻上手，消除对 88 个琴键的陌生感',
    outcome: '建立正确放松手型，10 秒定位任意音名，单手弹下人生第一首旋律',
    accent: '#3652d9',
    lessons: [
      {
        id: 's0-l1',
        stageId: 'stage-0',
        order: 1,
        title: '坐姿、手型与防踩坑自检',
        durationMin: 8,
        summary: '成人自学最容易“手腕发酸”或“折指”，花 5 分钟建立正确习惯，后面省下几个月纠错时间。',
        goals: ['掌握自然拱起的手型（像轻握一颗苹果）', '学会用指尖站立而非平躺按压', '调整正确的琴凳高度与坐距'],
        blocks: [
          {
            type: 'text',
            heading: '先记住第一原则：钢琴是“掉下去”的，不是“死命摁下去”的',
            paragraphs: [
              '很多零基础朋友刚上琴会不自觉耸肩、手腕死死压低或者手指僵硬打直。其实弹钢琴依靠的是手臂自然的重量顺着指尖“落”在琴键上，发力后手掌内部应当保持松弛。',
              '现在即使电钢琴还没到货，你也可以把手轻轻搭在书桌边沿，感受自然放松的状态。',
            ],
          },
          {
            type: 'checklist',
            title: '练琴前 30 秒姿势自检清单',
            items: [
              { title: '坐琴凳前半段，对齐中央 C', detail: '不要整个人陷进椅子里，双脚自然踩稳地面，身体正对键盘正中偏左一点的“中央 C”。' },
              { title: '小臂与琴键基本水平', detail: '调整琴凳高度，让手肘略高于白键平面约 1–2 厘米；绝不要把手放在很高的普通书桌上耸肩弹。' },
              { title: '手掌像虚握一颗小苹果', detail: '掌关节（指根）自然拱起，第一关节站稳不向内塌陷（防“折指”），大拇指外侧轻轻触键。' },
              { title: '肩膀下沉，随时能自由晃动手腕', detail: '按住一个键后试着轻轻左右晃动手腕——如果晃不动，说明用力过猛了，马上松开肩膀。' },
            ],
          },
          {
            type: 'tip',
            variant: 'info',
            title: '买琴前的过渡提示',
            content: '在你的电钢琴还没买回来之前，完全可以先用笔记本电脑在本网站学习识谱、认键规律、节奏和和弦——这些都属于“大脑反应速度”，提前刷熟练，真琴一到立刻起飞！',
          },
        ],
      },
      {
        id: 's0-l2',
        stageId: 'stage-0',
        order: 2,
        title: '88 键规律：用黑键 10 秒找遍所有琴键',
        durationMin: 10,
        summary: '钢琴虽然有 88 个键，但其实只是“12 个键的不断复制粘贴”。靠黑键分组，看一眼就能瞬间定位。',
        goals: ['看懂“2 黑键 + 3 黑键”循环规律', '瞬间找到任意八度的 C（Do）和 F（Fa）', '认识中央 C（C4）的位置'],
        blocks: [
          {
            type: 'text',
            heading: '只看白键会眼花，真正的路标是黑键！',
            paragraphs: [
              '观察下面的钢琴键盘，黑键永远是「2 个一组、3 个一组」交替排列的：',
              '• 2 个黑键左边紧挨着的白键，永远是 C（Do）；\n• 3 个黑键左边紧挨着的白键，永远是 F（Fa）。',
              '整台 88 键钢琴正中间的那个 C（从左数第 4 个 C），就是最重要的地标——「中央 C（C4）」。',
            ],
          },
          {
            type: 'keyboard-demo',
            title: '动手试一试：找出键盘上的 3 个 C（C3、中央 C4、C5）',
            description: '先观察每个“2 黑键”左侧的白键，用鼠标或电脑键盘逐个点击找出全部 3 个 C 键！',
            range: [48, 72],
            highlightMidis: [60],
            targetMidis: [48, 60, 72],
            prompt: '找出 C3、C4（中央 C）和 C5',
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '字母音名 vs 唱名（C D E vs Do Re Mi）',
            content: '以后弹流行歌看和弦（比如 C、G、Am、F）用的都是字母音名，而哼旋律习惯用 Do Re Mi。对照表只需记一次：C=Do、D=Re、E=Mi、F=Fa、G=Sol、A=La、B=Si。',
          },
        ],
      },
      {
        id: 's0-l3',
        stageId: 'stage-0',
        order: 3,
        title: '指法编号（1–5）与中央 C 五指位',
        durationMin: 10,
        summary: '钢琴谱上的小数字 1–5 不是简谱，而是告诉你用哪根手指弹！',
        goals: ['牢记左右手镜像对称的 1–5 指法编号', '熟悉右手中央 C 五指位（C4–G4）'],
        blocks: [
          {
            type: 'text',
            heading: '切记：五线谱音符上方的 1 2 3 4 5 是“手指编号”',
            paragraphs: [
              '无论是左手还是右手，大拇指永远是 1 指，食指是 2 指，中指是 3 指，无名指是 4 指，小拇指是 5 指。',
              '很多刚接触钢琴的同学会误把谱子上的“3”当成简谱的 Mi，其实它表示“用中指去弹这个音”！',
            ],
          },
          {
            type: 'hand-diagram',
            caption: '左右手镜像编号：两个大拇指都是 1 指，两个小拇指都是 5 指',
          },
          {
            type: 'keyboard-demo',
            title: '听听右手五指位：C4 → D4 → E4 → F4 → G4',
            description: '依次点击高亮的 5 个白键（电脑键盘对应 Q W E R T），感受 1→2→3→4→5 指顺阶上行的声音。',
            range: [55, 72],
            highlightMidis: [60, 62, 64, 65, 67],
          },
        ],
      },
      {
        id: 's0-l4',
        stageId: 'stage-0',
        order: 4,
        title: '基础节拍与人生第一首旋律',
        durationMin: 12,
        summary: '花 2 分钟认识 4/4 拍和三种最常见音符时值，马上进工作台弹下《欢乐颂》！',
        goals: ['分清全音符（4拍）、二分音符（2拍）、四分音符（1拍）', '体验工作台的等待模式跟弹'],
        blocks: [
          {
            type: 'checklist',
            title: '3 种音符形状一眼分清',
            items: [
              { title: '实心黑符头 + 符干 = 四分音符（1 拍）', detail: '像走路一样均匀的一步一拍：哒、哒、哒、哒。' },
              { title: '空心白符头 + 符干 = 二分音符（2 拍）', detail: '按下去保持两拍的长度：哒—二。' },
              { title: '空心大圆圈（无符干）= 全音符（4 拍）', detail: '占满一整个 4/4 小节：哒—二—三—四。' },
              { title: '音符右边多一个小黑点（附点）', detail: '代表延长自身时值的一半！比如附点四分音符 = 1.5 拍。' },
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '立刻收获第一次成就感！',
            content: '点击下方按钮直接进入跟弹工作台，选择「等待模式 + 新手全提示」，用鼠标、电脑键盘（Q W E R T）或电钢弹下你的第一首完整片段《欢乐颂》。',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'ode-to-joy',
          label: '进入工作台：弹奏《欢乐颂》五指版',
        },
      },
    ],
  },
  {
    id: 'stage-1',
    index: 1,
    code: 'Stage 1',
    title: '地标识谱法与单手独立',
    timeframe: '第 2–4 周',
    subtitle: '告别痛苦死背口诀，用“锚点 + 相对位置”轻松读懂五线谱',
    outcome: '不靠数线间，能自然看懂高音与低音谱表，左右手各自稳定跟拍',
    accent: '#25855a',
    lessons: [
      {
        id: 's1-l1',
        stageId: 'stage-1',
        order: 1,
        title: '高音谱号地标识谱法（核心突破）',
        durationMin: 12,
        summary: '专业琴童和成人高效自学者都不背“下加一线是Do”长口诀，而是只记 3 个地标锚点！',
        goals: ['牢记高音谱表 3 个核心锚点：中央 C4、二线 G4、三间 C5', '学会用“相邻一格（级进）”瞬间推出其他音'],
        blocks: [
          {
            type: 'text',
            heading: '为什么死背口诀越看越慢？',
            paragraphs: [
              '五线谱本质是一张“音高坐标图”：音符越往上画，琴键越往右移；每走一格（线→间，或间→线），在白键上就紧挨着走 1 个键！',
              '高音谱号本身其实是一个花体的字母「G」，它中间圆圈紧紧包住的第二条线，就是 G4（Sol）。只要牢记 中央 C4、二线 G4、三间 C5 这三个锚点，其他任何音离它们最多只差 1–2 格！',
            ],
          },
          {
            type: 'staff-demo',
            title: '高音谱表 3 大地标（点击音符听音高）',
            description: '记住这 3 个最显眼的位置，看谱速度立刻翻倍：',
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
            title: '网站专属「脱拐训练」用法',
            content: '练熟以后，在跟弹工作台把辅助轮从「新手全提示」切到「Lv.2 地标锚点」——系统只给你标出这几个锚点，逼着大脑按相对位置读谱，一周就能明显脱拐！',
          },
        ],
        practiceLink: {
          type: 'drill',
          drill: 'sight',
          label: '去「识谱闪电战」刷 3 分钟高音地标',
        },
      },
      {
        id: 's1-l2',
        stageId: 'stage-1',
        order: 2,
        title: '八分音符、流行切分与稳拍感',
        durationMin: 10,
        summary: '流行歌好听的秘诀一半在节奏！学会把一拍拆成“哒-哒”两半，跟着节拍器不抢拍。',
        goals: ['认识带小尾巴的八分音符（半拍）', '学会内心默数“1-and-2-and-3-and-4-and”'],
        blocks: [
          {
            type: 'text',
            heading: '流行钢琴最怕节奏忽快忽慢',
            paragraphs: [
              '一个四分音符（1 拍）一分为二，就是两个八分音符（各占 0.5 拍）。心里默数「一 哒、二 哒、三 哒、四 哒」，就能稳稳卡住半拍的位置。',
              '成人自学者初期容易遇到简单的地方越弹越快、遇到难的地方突然刹车。养成**慢速 + 开节拍器**的习惯，比盲目弹快 10 倍更重要。',
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '每天花 2 分钟刷「节奏拍打」',
            content: '不需要真琴，用笔记本空格键就能练！系统会实时告诉你自己是习惯性“抢拍（偏早）”还是“拖拍（偏晚）”。',
          },
        ],
        practiceLink: {
          type: 'drill',
          drill: 'rhythm',
          label: '去「节奏拍打训练」测试你的稳拍度',
        },
      },
      {
        id: 's1-l3',
        stageId: 'stage-1',
        order: 3,
        title: '低音谱号地标法：搞定左手谱',
        durationMin: 12,
        summary: '别被低音谱号吓到！它其实是一个变形的「F」，上下两个点正好夹住低音 F3。',
        goals: ['牢记低音谱表 3 大地标：中央 C4（上加一线）、四线 F3、二间 C3', '消除对左手谱的恐惧'],
        blocks: [
          {
            type: 'text',
            heading: '高音谱号找 G，低音谱号找 F，上下完美对称！',
            paragraphs: [
              '观察低音谱号（𝄢）右边的两个小黑点：它们夹住的第四条线，就是「低音 F3」。',
              '而且你会发现一个神奇的对称关系：高音谱表“下加一线”是中央 C4，低音谱表“上加一线”也是中央 C4！大谱表其实是两张紧紧挨在一起的连续画布。',
            ],
          },
          {
            type: 'staff-demo',
            title: '低音谱表 3 大地标（点击音符听音高）',
            description: '记住低音 C3、低音 F3 和中央 C4，左手伴奏立刻清晰：',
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
          label: '实战演练：《星光接力》高低音交替曲',
        },
      },
      {
        id: 's1-l4',
        stageId: 'stage-1',
        order: 4,
        title: '第一首双手流行曲：《晴空微风》',
        durationMin: 15,
        summary: '把单手独立成果验收一下：左手每小节只弹一个长音，右手唱出温柔流行旋律。',
        goals: ['感受左右手同时落键的协调感', '学会先单手练熟再合手的标准流程'],
        blocks: [
          {
            type: 'checklist',
            title: '合手前的 3 步标准 SOP',
            items: [
              { title: '第 1 步：仅练右手（开左手自动伴奏）', detail: '用工作台的「仅练右手」模式，先专心把旋律和指法走顺。' },
              { title: '第 2 步：仅练左手 2 遍', detail: '看准每小节第 1 拍的低音根音：C3 → G2 → A2 → F2。' },
              { title: '第 3 步：降速到 75% 开启双手等待模式', detail: '在每小节第 1 拍让左右手同时稳稳落下，其余 3 拍左手安稳按住不动！' },
            ],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'morning-breeze',
          label: '去工作台弹奏：《晴空微风》',
        },
      },
    ],
  },
  {
    id: 'stage-2',
    index: 2,
    code: 'Stage 2',
    title: '双手配合与流行和弦密码',
    timeframe: '第 2–3 个月',
    subtitle: '突破“双手打架”瓶颈，解锁流行、影视纯音乐的万能伴奏逻辑',
    outcome: '懂大/小三和弦，能用柱式和简单分解伴奏弹下完整流行与卡农曲目',
    accent: '#c87424',
    lessons: [
      {
        id: 's2-l1',
        stageId: 'stage-2',
        order: 1,
        title: '攻克双手打架：合手进阶三步法',
        durationMin: 12,
        summary: '双手配合不是靠“一心二用”，而是把左手变成规律的“自动驾驶模板”。',
        goals: ['理解合手的本质是垂直对齐节拍点', '掌握长音 → 柱式 → 分解三层伴奏阶梯'],
        blocks: [
          {
            type: 'text',
            heading: '为什么左手一动，右手就跟着乱？',
            paragraphs: [
              '大脑很难同时实时微操两只手。高手弹流行歌的秘密在于：左手弹的往往是极有规律的固定伴奏型（比如每拍柱式和弦，或者固定的 1-5-8 分解）。',
              '只要把左手练到“闭眼肌肉记忆”，大脑 80% 的注意力就能全部解放给右手旋律！合手时千万别横着看两行谱，而要**竖着看哪些音是同一拍一起落下去的**。',
            ],
          },
          {
            type: 'tip',
            variant: 'warning',
            title: '绝招：慢速 + 2 小节循环',
            content: '遇到卡壳的合手段落，不要从头弹到尾！在工作台点一下 A-B 循环锁定卡住的那 2 个小节，降速到 60% 连续弹对 5 遍，神经连接瞬间打通。',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'canon-pop',
          label: '合手实战：《卡农 · 抒情流行版》',
        },
      },
      {
        id: 's2-l2',
        stageId: 'stage-2',
        order: 2,
        title: '流行音乐密码：大三和弦与小三和弦',
        durationMin: 12,
        summary: '听懂和弦的情绪色彩，你就不再是机械按琴键，而是真正听懂了流行歌的骨架。',
        goals: ['听辨大三和弦（阳光）与小三和弦（温柔/忧郁）的色彩差异', '认识 C 大调顺阶最常用的 6 个和弦'],
        blocks: [
          {
            type: 'text',
            heading: '隔一个白键按三个音，就是三和弦！',
            paragraphs: [
              '在 C 大调全白键里，随便找一个白键作为起点，每隔一个白键按下去（1-3-5），你就按出了一个标准三和弦！',
              '其中 C、F、G 是明亮开阔的**大三和弦**；Dm、Em、Am 是细腻深情的**小三和弦**（字母后面带一个小写 m）。点一点下面直接听听它们的性格差别：',
            ],
          },
          {
            type: 'chord-compare',
            title: '点按对比：大三和弦 vs 小三和弦的情绪差异',
            description: '点击任意卡片试听和弦，注意观察它们在键盘上的构成：',
            items: [
              { name: 'C', label: 'C 大三和弦（1 级）', mood: '阳光、安定、像回到家', midis: [60, 64, 67], bassMidi: 48 },
              { name: 'Am', label: 'A 小三和弦（6 级）', mood: '温柔、略带感伤、流行最爱', midis: [60, 64, 69], bassMidi: 45 },
              { name: 'F', label: 'F 大三和弦（4 级）', mood: '开阔、温暖、故事展开', midis: [60, 65, 69], bassMidi: 41 },
              { name: 'G', label: 'G 大三和弦（5 级）', mood: '有推力、想迫切回到 C', midis: [59, 62, 67], bassMidi: 43 },
            ],
          },
        ],
        practiceLink: {
          type: 'drill',
          drill: 'chord',
          label: '去「和弦工坊」探索更多流行七和弦',
        },
      },
      {
        id: 's2-l3',
        stageId: 'stage-2',
        order: 3,
        title: '万能流行和弦走向（1-5-6-4 与 4-5-3-6）',
        durationMin: 14,
        summary: '为什么很多好听的流行歌听起来很耳熟？因为它们共享少数几个黄金和弦走向。',
        goals: ['听熟 1-5-6-4 和 4-5-3-6-2-5-1 走向', '能在工作台里把柱式与分解和弦用进实战曲目'],
        blocks: [
          {
            type: 'progression-demo',
            title: '一键试听：华语/欧美流行黄金走向（1 - 5 - 6 - 4）',
            description: '点击逐个和弦或「自动连播」，听听是不是瞬间有副歌的画面感？',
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
            title: '立刻上手两首流行代表作',
            content: '《盛夏午后》练 1-5-6-4 柱式伴奏，《雨后窗台》练 4-5-3-6 日系分解和弦——拿下这两首，你的流行钢琴就真正入门了！',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'summer-afternoon',
          label: '实战弹奏：《盛夏午后》1-5-6-4 流行曲',
        },
      },
      {
        id: 's2-l4',
        stageId: 'stage-2',
        order: 4,
        title: '穿指、跨指与延音踏板的“音后踩法”',
        durationMin: 12,
        summary: '只有 5 根手指怎么流畅弹完 8 个音？以及如何踩右踏板让声音通透不浑浊。',
        goals: ['掌握上行穿指（1指从3指下穿过）与下行跨指', '掌握流行钢琴灵魂：换和弦时的“音后踏板”'],
        blocks: [
          {
            type: 'checklist',
            title: '穿指与延音踏板两大黄金法则',
            items: [
              { title: '上行穿指（弹 C 大调音阶）', detail: '右手弹 C(1) D(2) E(3) 时，提前让大拇指悄悄钻进掌心下方准备，顺滑接上 F(1) G(2) A(3) B(4) C(5)，手腕不要猛抬。' },
              { title: '下行跨指', detail: '反过来下山时，弹到 F(1) 后，用中指（3指）自然从大拇指上方跨过去接 E(3)。' },
              { title: '延音踏板（右踏板）口诀：落键 → 抬起 → 马上踩下', detail: '千万不要新和弦还没换完就一直死踩不放，声音会糊成一团！记住：新和弦的音落下去的瞬间，脚尖快速抬起清掉旧声音，立刻再踩回去。' },
            ],
          },
          {
            type: 'tip',
            variant: 'info',
            title: '电钢接电脑也能试踏板',
            content: '你的电钢连接 USB-MIDI 后，踩下实体延音踏板（CC64），本网站的钢琴音源也会同步响应真实的延音与放音效果！',
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'rain-window',
          label: '进阶挑战：《雨后窗台》抒情分解和弦',
        },
      },
    ],
  },
  {
    id: 'stage-3',
    index: 3,
    code: 'Stage 3',
    title: '调性、表现力与风格分流',
    timeframe: '第 4–6 个月',
    subtitle: '走出全白键 C 大调，弹出强弱呼吸与个人曲风',
    outcome: '能读懂常见升降调号，在流行独奏、弹唱与精选古典之间自由切换',
    accent: '#7c3aed',
    lessons: [
      {
        id: 's3-l1',
        stageId: 'stage-3',
        order: 1,
        title: '黑键不可怕：认识升降号与 G 大调 / F 大调',
        durationMin: 12,
        summary: '很多好听的流行歌都不在 C 大调。学会看谱首的调号，你就解锁了 80% 的流行谱库。',
        goals: ['区分临时升降号与谱首调号', '掌握最常见的 1 个升号（G 大调：逢 F 升 F♯）'],
        blocks: [
          {
            type: 'text',
            heading: '谱首调号 = 贴在墙上的“全局规则”',
            paragraphs: [
              '如果在每行五线谱最左边的谱号旁边看到一个 ♯ 写在 F 线上，那就表示这首曲子是 G 大调（或 e 小调）：整首曲子里无论高音还是低音，只要遇到 F，一律弹成它右边的黑键 F♯！',
              '同样地，如果谱首有一个 ♭ 写在 B 线上，则是 F 大调（逢 B 降 B♭）。千万别怕黑键——黑键其实更凸起好找，能帮你定位手型。',
            ],
          },
          {
            type: 'keyboard-demo',
            title: '听听 G 大调音阶（唯一的黑键是 F♯）',
            description: '从 G4 到 G5，把白键 F4 换成黑键 F♯4，听起来是不是和 C 大调一样明亮和谐？',
            range: [60, 81],
            highlightMidis: [67, 69, 71, 72, 74, 76, 78, 79],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'night-voyage',
          label: 'G 大调实战：《夜航星光》流行进阶',
        },
      },
      {
        id: 's3-l2',
        stageId: 'stage-3',
        order: 2,
        title: '流行左手进阶织体 & 古典经典触键',
        durationMin: 12,
        summary: '把单调的伴奏变高级：1-5-8 跨八度流动织体 + 古典小品的连断音对比。',
        goals: ['掌握流行万金油左手 1-5-8（根音-五音-八度）手型', '学会用强弱对比（右手突出、左手柔和）弹出音乐性'],
        blocks: [
          {
            type: 'checklist',
            title: '立刻让琴声“像唱片一样好听”的 3 个细节',
            items: [
              { title: '主次分明（Voicing）', detail: '流行独奏里，右手旋律永远是“主唱”，左手伴奏是“乐队”，右手音量要清晰地盖过左手。' },
              { title: '乐句有“呼吸”', detail: '不要从头到尾像机器人一样同样响度！通常旋律往上走时微微渐强，乐句结尾最后两个音温柔收轻。' },
              { title: '古典小品练手指颗粒感', detail: '哪怕你偏爱流行，穿插练 30% 的经典古典（如《致爱丽丝》、巴赫小前奏曲）会让你的指尖清晰度和节奏控制力甩开纯流行玩家一大截。' },
            ],
          },
        ],
        practiceLink: {
          type: 'song',
          songId: 'fur-elise',
          label: '古典经典检验：《致爱丽丝》主题精选',
        },
      },
    ],
  },
  {
    id: 'stage-4',
    index: 4,
    code: 'Stage 4',
    title: '独立自学与科学啃谱 SOP',
    timeframe: '6 个月+',
    subtitle: '脱离保姆级引导，拿到任何喜欢的新谱子都能自己一步步练下来',
    outcome: '建立属于自己的科学练琴系统，向中级流行即兴与自由视奏迈进',
    accent: '#0f766e',
    lessons: [
      {
        id: 's4-l1',
        stageId: 'stage-4',
        order: 1,
        title: '7 天啃下一首新曲子的科学练琴法',
        durationMin: 10,
        summary: '高效练琴 20 分钟胜过无效从头弹到尾 2 小时。这是一套可复用一辈子的练琴框架。',
        goals: ['建立“分段 → 分手 → 降速 → 难点循环 → 录音复盘”的完整习惯'],
        blocks: [
          {
            type: 'checklist',
            title: '科学练琴 5 步黄金流程',
            items: [
              { title: 'Day 1：通听原曲 + 标结构与指法', detail: '先找出重复段落（流行歌主歌/副歌往往大量重复，实际要新练的只有一半！），在易卡壳的地方用铅笔标好指法。' },
              { title: 'Day 2–3：分手慢练，一次只啃 4–8 小节', detail: '不要贪多！确保单手在 60% 速度下零错音、节奏稳如节拍器。' },
              { title: 'Day 4–5：难点小节单独合手循环', detail: '把最难的 2 小节单独拎出来慢速循环 10 遍，再和前后小节拼接。' },
              { title: 'Day 6：逐步提速 + 加入踏板与强弱', detail: '60% → 75% → 90% → 原速，最后才加踏板（别用踏板掩盖不连贯的错音）。' },
              { title: 'Day 7：用手机录一遍完整演奏给自己听', detail: '录音是最诚实的老师！听回放时你立刻就能发现哪里抢拍、哪里左手太吵。' },
            ],
          },
          {
            type: 'tip',
            variant: 'pop',
            title: '恭喜你走完完整自学地图！',
            content: '把工作台的辅助轮切到「Lv.3 纯五线谱实战」，关掉琴键提示，选一首曲子完整弹下来——那一刻你就已经真正推开了钢琴世界的大门。',
          },
        ],
      },
    ],
  },
]

export const ALL_LESSONS = CURRICULUM.flatMap((s) => s.lessons)
