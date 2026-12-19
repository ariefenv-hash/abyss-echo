/* ============================================================
 * 表驱动配置 - 五张冻结表
 * SONAR_SPECS / NOISE_SPECS / BIOME_TABLE / UPGRADES / PREDATOR_TYPES
 * 所有数值只在此处改；运行期只读，保证同种子同输入可复现。
 * 字段语义参考：Barotrauma 主动/被动/定向声呐四分法、Deep End zone/upgrade 表、
 *               VISION32 director 威胁值；实现形态参考实验田 md3e-try 的 spec 表。
 * ============================================================ */
(function () {
  'use strict';

  /* 地形枚举：0 海水 / 1 岩壁，2+ 为可通行但带语义的水体 */
  var TILES = Object.freeze({
    WATER: 0, ROCK: 1, CURRENT: 2, VENT: 3, BLOOM: 4, CHAMBER: 5, WRECK: 6
  });

  /* 声呐波型：共用环形扩散 + Float32Array 余辉，仅参数不同 */
  var SONAR_SPECS = Object.freeze([
    Object.freeze({
      id: 'pulse', name: '全向脉冲', key: '1', glyph: '◉',
      hint: '环形声波向四野荡开，掠过之处岩壁微明',
      maxR: 620, speed: 440, cost: 26, cooldownMs: 320,
      aiRadius: 480, audible: 0.85, angular: Math.PI * 2,
      penetrate: false, decayMul: 1, reveal: false, chain: 0
    }),
    Object.freeze({
      id: 'beam', name: '定向窄束', key: '2', glyph: '◁',
      hint: '沿航向投出扇形窄束，探幽极远而惊扰甚微',
      maxR: 880, speed: 620, cost: 18, cooldownMs: 240,
      aiRadius: 210, audible: 0.34, angular: 0.62,
      penetrate: false, decayMul: 1.35, reveal: false, chain: 0
    }),
    Object.freeze({
      id: 'low', name: '广域低频', key: '3', glyph: '◎',
      hint: '穿岩透壁的沉缓长波，可窥墙后轮廓，却令整片海为之震颤',
      maxR: 760, speed: 250, cost: 42, cooldownMs: 720,
      aiRadius: 760, audible: 1, angular: Math.PI * 2,
      penetrate: true, decayMul: 0.7, reveal: false, chain: 0
    }),
    Object.freeze({
      id: 'passive', name: '被动监听', key: '4', glyph: '◌',
      hint: '缄默无声，仅辨近处声源与游弋黑影，绝不惊动深渊',
      maxR: 520, speed: 900, cost: 8, cooldownMs: 500,
      aiRadius: 0, audible: 0, angular: Math.PI * 2,
      penetrate: false, decayMul: 1, reveal: true, chain: 0
    })
  ]);

  /* 玩家听感 audibleGain 与 AI 可听半径 aiRadius 必须是两个字段 */
  var NOISE_SPECS = Object.freeze({
    creep:   Object.freeze({ audible: 0.10, aiRadius: 0,   ringR: 0,   tag: '潜行' }),
    walk:    Object.freeze({ audible: 0.22, aiRadius: 170, ringR: 150, tag: '划水' }),
    run:     Object.freeze({ audible: 0.55, aiRadius: 330, ringR: 210, tag: '急推' }),
    ping:    Object.freeze({ audible: 0.85, aiRadius: 480, ringR: 620, tag: '全向脉冲' }),
    decoy:   Object.freeze({ audible: 0.95, aiRadius: 620, ringR: 300, tag: '回声诱饵' }),
    beacon:  Object.freeze({ audible: 0.40, aiRadius: 0,   ringR: 280, tag: '信标' }),
    leviathan: Object.freeze({ audible: 0.90, aiRadius: 900, ringR: 680, tag: '利维坦咆哮' })
  });

  /* 深度带：每层按种子抽一条，无尽但不重复 */
  var BIOME_TABLE = Object.freeze([
    Object.freeze({
      id: 'shelf', name: '大陆架残响', verse: '浅层回声尚有余温',
      density: 0.455, smooth: 4, noiseMul: 1, decayMul: 1, cores: 3,
      wall: '#5ACCBE', accent: '#96F6E2',
      monsterWeights: { drifter: 5, listener: 2, stalker: 1, leviathan: 0 },
      special: 0, oxygen: 1, desc: '海窟常形，回声清越明晰'
    }),
    Object.freeze({
      id: 'vent', name: '热液喷口', verse: '沸流替你掩去航迹',
      density: 0.47, smooth: 4, noiseMul: 0.45, decayMul: 1.1, cores: 3,
      wall: '#7CC8C0', accent: '#FFC38A',
      monsterWeights: { drifter: 3, listener: 2, stalker: 2, leviathan: 0 },
      special: TILES.VENT, oxygen: 0.9, desc: '喷口周遭，声噪半径减半'
    }),
    Object.freeze({
      id: 'bloom', name: '荧光藻带', verse: '不发声，亦能窥见一隅幽海',
      density: 0.44, smooth: 3, noiseMul: 1, decayMul: 1.4, cores: 3,
      wall: '#8FD9B6', accent: '#C6FF9E',
      monsterWeights: { drifter: 4, listener: 3, stalker: 1, leviathan: 0 },
      special: TILES.BLOOM, oxygen: 1.15, desc: '荧光藻群常驻微光，回声余辉绵延更久'
    }),
    Object.freeze({
      id: 'resonance', name: '共振腔', verse: '一声落下，两声归来',
      density: 0.43, smooth: 5, noiseMul: 1.2, decayMul: 1.8, cores: 4,
      wall: '#9BB8F0', accent: '#D6B8FF',
      monsterWeights: { drifter: 2, listener: 4, stalker: 2, leviathan: 0 },
      special: TILES.CHAMBER, oxygen: 0.95, desc: '每次脉冲，皆生一道迟来的副回声'
    }),
    Object.freeze({
      id: 'wreck', name: '沉船带', verse: '锈铁将回声磨得锋利',
      density: 0.49, smooth: 4, noiseMul: 1, decayMul: 0.85, cores: 3,
      wall: '#B9C6D6', accent: '#FFE0A3',
      monsterWeights: { drifter: 2, listener: 2, stalker: 3, leviathan: 0 },
      special: TILES.WRECK, oxygen: 0.9, desc: '残骸铁壁回波锐亮，而余辉消散尤速'
    }),
    Object.freeze({
      id: 'abyss', name: '无光深渊', verse: '连回声，也不愿在此久留',
      density: 0.465, smooth: 4, noiseMul: 1.15, decayMul: 0.62, cores: 4,
      wall: '#7E8FC0', accent: '#B9A8FF',
      monsterWeights: { drifter: 2, listener: 2, stalker: 4, leviathan: 0 },
      special: TILES.CURRENT, oxygen: 0.8, desc: '暗流推涌，余辉骤熄，猎手成群游弋'
    })
  ]);

  /* 掠食者：全部盲眼，靠声音狩猎；差异化在“怎么听”而非“看多远” */
  var PREDATOR_TYPES = Object.freeze([
    Object.freeze({
      id: 'drifter', name: '浮游盲鳗', r: 11, speedMul: 0.9,
      senseMul: 1, pingMul: 0.8, wanderBias: 0.35,
      glyph: '~', color: '#FF8A9B', desc: '随暗流飘荡，仅对近处扰动有所感应'
    }),
    Object.freeze({
      id: 'listener', name: '听潮者', r: 12, speedMul: 1.05,
      senseMul: 0.8, pingMul: 1.6, wanderBias: 0.15,
      glyph: '◌', color: '#FFC38A', desc: '对主动声呐极度敏锐，一声鸣响便闻风而动'
    }),
    Object.freeze({
      id: 'stalker', name: '循声猎手', r: 12, speedMul: 1.2,
      senseMul: 1.5, pingMul: 1.1, wanderBias: 0.05,
      glyph: '◇', color: '#FF6B7D', desc: '能顺着回声绕开岩壁，直扑声源所在'
    }),
    Object.freeze({
      id: 'leviathan', name: '利维坦', r: 30, speedMul: 0.75,
      senseMul: 1.2, pingMul: 1.4, wanderBias: 0,
      glyph: '◈', color: '#FF5C7A', desc: '自行发出声波，以回声将你照亮'
    })
  ]);

  /* 三选一升级：改造全部改“你怎么听” */
  var UPGRADES = Object.freeze([
    Object.freeze({ id: 'passiveEar', name: '被动耳', glyph: '◌', desc: '被动监听半径 +40%，且缄默不耗能', tag: '听' }),
    Object.freeze({ id: 'bone', name: '骨传导', glyph: '≋', desc: '巡航声噪半径 -35%，危急预警感应更远', tag: '静' }),
    Object.freeze({ id: 'resonator', name: '共鸣囊', glyph: '◎', desc: '低频长波穿岩范围 +25%，回声余辉延展 +30%', tag: '响' }),
    Object.freeze({ id: 'memory', name: '永不相忘', glyph: '▦', desc: '声呐残影常驻亮度翻倍，潜入新层亦不湮灭', tag: '记' }),
    Object.freeze({ id: 'fin', name: '静音鳍', glyph: '⌁', desc: '潜航速度 +18%，全速推进不再平添声噪', tag: '行' }),
    Object.freeze({ id: 'phantom', name: '伪声源', glyph: '◈', desc: '诱饵无形无波，只在掠食者耳畔悄然响起', tag: '诈' }),
    Object.freeze({ id: 'array', name: '宽频阵列', glyph: '◁', desc: '定向窄束扇面张角翻倍，能耗减半', tag: '束' }),
    Object.freeze({ id: 'pouch', name: '诱饵袋', glyph: '✦', desc: '诱饵携行上限 +2，投出后更快落地鸣响', tag: '诈' }),
    Object.freeze({ id: 'ballast', name: '压载舱', glyph: '▽', desc: '储氧上限 +30%，受暗流推挤之势减半', tag: '潜' }),
    Object.freeze({ id: 'echoMap', name: '回声测绘', glyph: '▤', desc: '拾取核心之际，无声映出周遭一圈地形', tag: '记' }),
    Object.freeze({ id: 'pulseGuard', name: '心率抑制', glyph: '♡', desc: '濒危红晕干扰减半，受创后的安全缓冲 +40%', tag: '护' }),
    Object.freeze({ id: 'chamber', name: '谐振护盾', glyph: '⬡', desc: '于共振腔内可抵御一次触碰，潜入新层即重置', tag: '护' })
  ]);

  /* 目标类型：不再是唯一的“核心→信标”，按层与种子抽取（调研报告 §六） */
  var OBJECTIVES = Object.freeze([
    Object.freeze({
      id: 'collect', name: '拾取回声', glyph: '✦',
      hint: '集齐散落的能量核心，以点亮绿色信标',
      verse: '琥珀微光隐于暗处，替你记下归途',
      coresMul: 1, hatchAtStart: false, durationMs: 0, silent: false
    }),
    Object.freeze({
      id: 'silent', name: '静默穿越', glyph: '◌',
      hint: '信标初时便已明澈；若发主动声呐，则熄灭 3 秒',
      verse: '不点灯，亦可抵达；一经开口，便须重来',
      coresMul: 0, hatchAtStart: true, durationMs: 0, silent: true
    }),
    Object.freeze({
      id: 'survive', name: '屏息待潮', glyph: '◈',
      hint: '坚守 24 秒，待猎手如潮退去，信标自明',
      verse: '且待这一阵回声散尽，深海才肯让路',
      coresMul: 0, hatchAtStart: false, durationMs: 24000, silent: false
    })
  ]);

  /* R4 机制表：全局节律 / 主动代价 / 探索点 / 深度带器物 / 被动可视化。
   * 全部只描述「怎么听」的延伸，不改三类目标与波型数值。 */
  var TIDE_PHASES = Object.freeze([
    Object.freeze({ id: 'flood', name: '涨潮', glyph: '◒', hint: '声行渐远', noise: 1.02 }),
    Object.freeze({ id: 'high', name: '满潮', glyph: '●', hint: '一鸣皆闻', noise: 1.20 }),
    Object.freeze({ id: 'ebb', name: '退潮', glyph: '◓', hint: '暗流回卷', noise: 1.02 }),
    Object.freeze({ id: 'low', name: '枯潮', glyph: '○', hint: '海暂屏息', noise: 0.85 })
  ]);
  var MECHANICS = Object.freeze([
    Object.freeze({ id: 'tide', name: '潮汐四相', glyph: '◒', tag: '律',
      hint: '每 24 秒一周期：涨潮、满潮、退潮、枯潮',
      verse: '潮满则声远，潮枯则海静',
      lore: '深水并非恒静。每二十四秒，整片海缓慢吸满又吐空。满潮时一声鸣响能传到极远，枯潮里连自己的划水声都显得近。老潜航员不看表，只看回声走了多远。' }),
    Object.freeze({ id: 'breath', name: '屏息', glyph: '◌', tag: '静', key: 'X',
      hint: '按住 X：停航、不生噪音、被动监听更远；氧气消耗更快',
      verse: '万籁退远，只余心跳',
      lore: '关掉推进，收住螺旋桨，让艇体随水悬停。此时海不再被你惊动，被动耳能听见更远处的游弋；代价是舱内氧气烧得格外快。屏息有储量，松开方缓缓回满。' }),
    Object.freeze({ id: 'monolith', name: '声纹碑', glyph: '⬡', tag: '记',
      hint: '被动监听令其显形；主动声呐反使其隐灭 4 秒；拓印可得补给',
      verse: '以沉默换取刻痕',
      lore: '历代潜航员在岩间立下无字碑，只在被动耳里显形。一旦发出主动声呐，碑上的声纹便如被呵气抹去，须再等四秒。靠近拓印，可得能量、氧气与一枚诱饵。' }),
    Object.freeze({ id: 'battery', name: '琥珀电池', glyph: '▤', tag: '器',
      hint: '沉船带残骸间偶存，拾取补氧气与能量',
      verse: '旧式声呐遗落的余温',
      lore: '断裂舱骸间常卡着旧式声呐的琥珀电池，至今仍在暗处微微发烫。它不回答任何叩问，只把最后一点余温交给后来者。' }),
    Object.freeze({ id: 'bearing', name: '回声方位线', glyph: '⌁', tag: '听',
      hint: '被动监听后 2.5 秒内，画面浮出最近三处声源的方位虚线',
      verse: '不点灯，也能读出方向',
      lore: '被动耳不照亮岩壁，却把声源的方向一笔一笔描在黑水之上。三道细线，各自通向一种正在靠近的东西。' })
  ]);

  /* 回声档案：叙事层文案（D 层二创，不进 AOSP 基准） */
  var LORE = Object.freeze({
    shelf: Object.freeze({ title: '大陆架残响', verse: '浅层回声尚有余温',
      lore: '第一次下潜时，声呐还衔着海面阳光的余温。岩壁将那一声完整送还，宛如远方有人轻声应和。后来才渐渐明白，茫茫深海之中，回应你的从来只有自己的回音。' }),
    vent: Object.freeze({ title: '热液喷口', verse: '沸流替你掩去航迹',
      lore: '喷口将海水煮得翻涌不息，也把螺旋桨的细碎杂音揉散在滚烫的白噪里。老潜航员将此称作“借海藏身”——只是代价同样沉重：你也将听不见黑暗中正有什么悄然逼近。' }),
    bloom: Object.freeze({ title: '荧光藻带', verse: '不发声，亦能窥见一隅幽海',
      lore: '整片藻带缓缓呼吸，明灭一次恰需七秒。它从不回答声呐的叩问，只是静静地亮着。在这无光深渊里，这是唯一不求交换的微薄善意。' }),
    resonance: Object.freeze({ title: '共振腔', verse: '一声落下，两声归来',
      lore: '幽闭的腔壁将每一声脉冲悄然拓印，隔着四百二十毫秒再度送回。曾有人循着那迟来的回音，听见了并不存在的第二艘潜航器——此后，便再未浮出水面。' }),
    wreck: Object.freeze({ title: '沉船带', verse: '锈铁将回声磨得锋利',
      lore: '沉没的铁甲将声波折映得又快又亮，余辉却转瞬即逝。断裂的舱骸间，常卡着旧式声呐遗落的琥珀电池，至今仍在暗处微微发烫。' }),
    abyss: Object.freeze({ title: '无光深渊', verse: '连回声，也不愿在此久留',
      lore: '潜至这一水层，声波传出便如石沉黑海，被深渊一口吞没。余辉只剩须臾，掠食者却已学会成群守候。暗流从不问归途方向，只管将孤舟推向更深之处。' }),
    predators: Object.freeze({
      drifter: '随暗流漫无目的地漂浮，仅对咫尺之内的水波扰动有所感应。它生而无目，亦无所求。',
      listener: '对主动声呐有着近乎偏执的敏锐。你曾用以照亮岩壁的那一声，它会在暗处铭记许久。',
      stalker: '最谙熟水下地形的狩猎者，能借回声绕开重重岩壁，直扑声源所在。',
      leviathan: '它本身便会吐出声波，以回声将你照出。每下潜五重水层，这片海都会亲自前来寻你一次。'
    }),
    archiveIntro: '在无光深渊，没有东西被看见，只有东西被听见。以下是历次下潜留下的回声记录。',
    mechanicsIntro: '海有自己的节律。以下五则，是潜航员在回声之外学会的事。'
  });

  window.SPECS = {
    TILES: TILES,
    SONAR_SPECS: SONAR_SPECS,
    NOISE_SPECS: NOISE_SPECS,
    BIOME_TABLE: BIOME_TABLE,
    PREDATOR_TYPES: PREDATOR_TYPES,
    UPGRADES: UPGRADES, OBJECTIVES: OBJECTIVES, LORE: LORE,
    TIDE_PHASES: TIDE_PHASES, MECHANICS: MECHANICS,
    tidePhase: function (i) { return TIDE_PHASES[((i % 4) + 4) % 4]; },
    sonar: function (id) { for (var i = 0; i < SONAR_SPECS.length; i++) if (SONAR_SPECS[i].id === id) return SONAR_SPECS[i]; return SONAR_SPECS[0]; },
    predator: function (id) { for (var i = 0; i < PREDATOR_TYPES.length; i++) if (PREDATOR_TYPES[i].id === id) return PREDATOR_TYPES[i]; return PREDATOR_TYPES[0]; },
    biome: function (id) { for (var i = 0; i < BIOME_TABLE.length; i++) if (BIOME_TABLE[i].id === id) return BIOME_TABLE[i]; return BIOME_TABLE[0]; },
    objective: function (id) { for (var i = 0; i < OBJECTIVES.length; i++) if (OBJECTIVES[i].id === id) return OBJECTIVES[i]; return OBJECTIVES[0]; }
  };
})();
