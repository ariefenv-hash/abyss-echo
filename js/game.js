/* ============================================================
 * 游戏核心 - 状态机 / 生态带 / 噪音事件 / 三选一升级 / Boss / 氧气 / 存档
 * 状态: menu → playing → upgrade(三选一) → diving → ... → over
 * 随机全部走 window.AE.rng 的子流，同种子同输入可复现。
 * ============================================================ */
(function () {
  'use strict';

  var CFG = window.CFG, U = window.Util, T = CFG.TILE;
  var SPECS = window.SPECS, TILES = SPECS.TILES;

  function litTargets(G) {
    var arr = G.monsters.slice();
    if (G.hatch) arr.push(G.hatch);
    return arr;
  }

  function pickObjective(G, level) {
    if (level === 1) return SPECS.OBJECTIVES[0];
    var r = G.rng.fork('objective/l' + level);
    var pool = SPECS.OBJECTIVES.filter(function (o) { return o.id !== G.lastObjective; });
    return r.pick(pool);
  }

  function pickBiome(G, level) {
    var r = G.rng.fork('biome/l' + level);
    if (level === 1) return SPECS.BIOME_TABLE[0];
    var pool = SPECS.BIOME_TABLE.filter(function (b) { return b.id !== G.lastBiome; });
    return r.pick(pool);
  }

  function buildLevel(G, level, silent) {
    G.level = level;
    var biome = pickBiome(G, level);
    G.lastBiome = biome.id;
    G.biome = biome;
    var objective = pickObjective(G, level);
    G.lastObjective = objective.id;
    G.objective = objective;
    G.coreTarget = objective.id === 'collect' ? Math.max(1, Math.round(biome.cores * objective.coresMul)) : 0;
    G.objectiveT = 0; G.silentPenaltyT = 0;
    G.world = window.World.generate(level, G.rng, biome);
    var keepMemory = !!G.upgrades.memory;
    G.sonar = window.Sonar.create(G.world);
    if (keepMemory) { /* 永不相忘：把上一层的记忆按比例迁移（同尺寸时逐格） */
      var prev = G.prevMemory;
      if (prev && prev.length === G.sonar.memory.length) G.sonar.memory.set(prev);
    }
    G.sonar.glintCb = function (x, y) { window.FX.glint(x, y); };
    G.player = window.Entities.makePlayer(G.world);
    if (G.upgrades.ballast) G.player.oxygen = CFG.OXYGEN_MAX * 1.3;
    G.monsters = window.Entities.makeMonsters(G.world, level);
    G.cores = [];
    for (var i = 0; i < G.world.coreTiles.length; i++) {
      var t = G.world.coreTiles[i];
      G.cores.push({ x: (t.c + 0.5) * T, y: (t.r + 0.5) * T, taken: false, phase: U.rand(0, Math.PI * 2) });
    }
    var ex = G.world.exitTile;
    G.hatch = { x: (ex.c + 0.5) * T, y: (ex.r + 0.5) * T,
      active: !!objective.hatchAtStart, lit: 0, beaconT: 0 };
    G.coresGot = 0;
    G.cam.x = U.clamp(G.player.x - CFG.VIEW_W / 2, 0, Math.max(0, G.world.pxW - CFG.VIEW_W));
    G.cam.y = U.clamp(G.player.y - CFG.VIEW_H / 2, 0, Math.max(0, G.world.pxH - CFG.VIEW_H));
    G.danger = 0; G.hbT = 0; G.hbPulse = 0; G.shake = 0; G.dmgFlash = 0;
    G.lowEnergyT = 0; G.decoys = CFG.DECOY_BASE + (G.upgrades.pouch ? 2 : 0);
    G.sonarSpec = SPECS.SONAR_SPECS[0];
    G.shieldUsed = false;
    /* R4 探索点：从世界的种子化布点生成实体 */
    G.monoliths = G.world.monolithTiles.map(function (t) {
      return { x: (t.c + 0.5) * T, y: (t.r + 0.5) * T, phase: t.phase,
        taken: false, revealed: 0, dimT: 0 };
    });
    G.batteries = G.world.batteryTiles.map(function (t) {
      return { x: (t.c + 0.5) * T, y: (t.r + 0.5) * T, phase: t.phase, taken: false };
    });
    G.breath = CFG.BREATH_MAX; G.breathOn = false; G.passiveT = 0; G.relicT = 0;
    window.World.refield(G.world, G.world.startTile.c, G.world.startTile.r, 0);

    /* 出生声呐：只照亮，不发声（不吸引猎手） */
    window.Sonar.addRing(G.sonar, {
      kind: 'ping', x: G.player.x, y: G.player.y,
      spec: { maxR: CFG.PING_MAX_R * 0.7, speed: CFG.PING_SPEED, angular: Math.PI * 2, decayMul: 1 }, id: ++G.sonar.pingSeq
    });
    if (!silent && G.hooks.onLevelText) G.hooks.onLevelText(G.level * CFG.DEPTH_PER_LEVEL, biome, objective);
  }

  function create(hooks, opts) {
    opts = opts || {};
    var seed = opts.seed == null ? (Math.random() * 0xffffffff) >>> 0 : (opts.seed >>> 0);
    var rng = window.RNG.make(seed);
    window.AE = { rng: rng, ai: rng.fork('ai'), fx: rng.fork('fx'), seed: seed };
    var G = {
      state: 'menu', level: 1, hearts: CFG.HEARTS, coresGot: 0,
      best: window.Save.bestDepth(), seed: seed, daily: !!opts.daily, rng: rng,
      world: null, sonar: null, player: null, monsters: [], cores: [], hatch: null,
      cam: { x: 0, y: 0 }, time: 0, shake: 0, dmgFlash: 0,
      danger: 0, hbT: 0, hbPulse: 0, autoPingT: 800, divT: 0, snowT: 0, lowEnergyT: 0,
      upgrades: {}, upgradeMask: opts.upgradeMask || 0, offer: [], prevMemory: null,
      objective: SPECS.OBJECTIVES[0], coreTarget: CFG.CORES_PER_LEVEL,
      objectiveT: 0, silentPenaltyT: 0, lastObjective: null,
      decoys: CFG.DECOY_BASE, sonarSpec: SPECS.SONAR_SPECS[0],
      hooks: hooks || {}, stats: { pings: 0, decoys: 0, cores: 0, hits: 0 },
      tideT: 0, tideNoise: 1, tidePhase: SPECS.TIDE_PHASES[0], tideFrac: 0,
      breath: CFG.BREATH_MAX, breathOn: false,
      monoliths: [], batteries: [], passiveT: 0, relicT: 0
    };
    applyMask(G, opts.upgradeMask || 0);
    buildLevel(G, 1, true);
    return G;
  }

  function applyMask(G, mask) {
    var ups = SPECS.UPGRADES;
    for (var i = 0; i < ups.length && i < 32; i++) if (mask & (1 << i)) G.upgrades[ups[i].id] = true;
  }
  function maskOf(G) {
    var m = 0, ups = SPECS.UPGRADES;
    for (var i = 0; i < ups.length && i < 32; i++) if (G.upgrades[ups[i].id]) m |= (1 << i);
    return m >>> 0;
  }

  function start(G, opts) {
    opts = opts || {};
    if (opts.seed != null) {
      G.seed = opts.seed >>> 0; G.daily = !!opts.daily;
      G.rng = window.RNG.make(G.seed);
      window.AE = { rng: G.rng, ai: G.rng.fork('ai'), fx: G.rng.fork('fx'), seed: G.seed };
    }
    if (opts.upgradeMask != null) { G.upgrades = {}; G.upgradeMask = opts.upgradeMask; applyMask(G, opts.upgradeMask); }
    G.hearts = CFG.HEARTS; G.stats = { pings: 0, decoys: 0, cores: 0, hits: 0 };
    G.prevMemory = null; G.lastBiome = null; G.lastObjective = null;
    G.tideT = 0; G.tideNoise = 1; G.tidePhase = SPECS.TIDE_PHASES[0];
    window.FX.clearAll();
    buildLevel(G, opts.level || 1, false);
    G.state = 'playing';
  }

  /* —— 主动声呐：按波型 —— */
  function tryPing(G, specId, angle) {
    if (G.state !== 'playing' || !G.player) return false;
    var p = G.player, spec = SPECS.sonar(specId || G.sonarSpec.id);
    if (p.pingCd > 0) return false;
    var cost = spec.cost * (G.upgrades.array && spec.id === 'beam' ? 0.5 : 1);
    if (p.energy < cost) {
      if (G.lowEnergyT <= 0) {
        window.FX.addText(p.x, p.y - 22, '能量匮乏', [255, 170, 120], 13);
        window.Snackbar.show('声呐能量不足 · 静候回充');
        G.lowEnergyT = 900;
      }
      return false;
    }
    p.energy -= cost;
    p.pingCd = spec.cooldownMs;
    G.sonarSpec = spec;
    var ang = angle == null ? p.ang : angle;
    var angular = spec.angular * (G.upgrades.array && spec.id === 'beam' ? 2 : 1);
    window.Sonar.emit(G, {
      x: p.x, y: p.y, kind: 'ping', spec: spec,
      audible: spec.audible, aiRadius: spec.aiRadius,
      angular: angular, angle: ang,
      rangeMul: ((G.upgrades.resonator && spec.id === 'low') ? 1.25 : 1) *
        (spec.reveal && G.breathOn ? CFG.BREATH_PASSIVE_MUL : 1)
    });
    G.stats.pings++;
    /* 被动监听开一扇 2.5 秒的方位窗；主动声呐反把声纹碑抹暗 4 秒 */
    if (spec.reveal) {
      G.passiveT = CFG.PASSIVE_WINDOW_MS;
    } else {
      for (var mi = 0; mi < G.monoliths.length; mi++) {
        var mo = G.monoliths[mi];
        if (!mo.taken && U.hyp(mo.x - p.x, mo.y - p.y) < spec.maxR) mo.dimT = CFG.MONOLITH_DIM_MS;
      }
    }
    if (G.objective && G.objective.silent && spec.id !== 'passive') {
      G.silentPenaltyT = 3000;
      G.hatch.active = false;
      window.FX.addText(p.x, p.y - 34, '静默已破', [255, 140, 120], 14);
      window.Snackbar.show('破静发声 · 信标隐灭 3 秒');
    }
    return true;
  }

  /* —— 移动噪音：听感与 AI 半径分离 —— */
  function onStep(G, x, y) {
    var gait = G.inputGait || 'walk';
    var n = SPECS.NOISE_SPECS[gait] || SPECS.NOISE_SPECS.walk;
    var quiet = G.upgrades.bone ? 0.65 : 1;
    if (gait === 'run' && G.upgrades.fin) quiet *= 0.5;
    window.Sonar.emit(G, {
      x: x, y: y, kind: 'step', spec: { maxR: n.ringR || 150, speed: 300, angular: Math.PI * 2, decayMul: 1 },
      audible: n.audible, aiRadius: n.aiRadius * quiet, jitter: 60,
      silentVisual: n.ringR === 0
    });
    window.FX.bubble(x, y);
    window.FX.bubble(x + U.rand(-6, 6), y + U.rand(-6, 6), 1.6);
  }

  /* —— 回声诱饵 —— */
  function throwDecoy(G) {
    if (G.state !== 'playing' || G.decoys <= 0) return false;
    var p = G.player;
    G.decoys--; G.stats.decoys++;
    var x = p.x + Math.cos(p.ang) * 120, y = p.y + Math.sin(p.ang) * 120;
    if (window.Entities.circleHitsRock(G.world, x, y, 10)) { x = p.x + Math.cos(p.ang) * 46; y = p.y + Math.sin(p.ang) * 46; }
    var n = SPECS.NOISE_SPECS.decoy;
    var phantom = !!G.upgrades.phantom;
    window.FX.decoy(x, y);
    window.FX.addText(x, y - 16, phantom ? '伪声源' : '回声诱饵', [150, 246, 226], 13);
    /* 落地延迟（诱饵袋缩短） */
    var fuse = CFG.DECOY_FUSE_MS * (G.upgrades.pouch ? 0.5 : 1);
    G.pendingDecoys = G.pendingDecoys || [];
    G.pendingDecoys.push({ x: x, y: y, t: fuse, phantom: phantom, n: n });
    window.Snackbar.show('诱饵已投 · 猎手将循声改道');
    return true;
  }
  function updateDecoys(G, dtMs) {
    if (!G.pendingDecoys) return;
    for (var i = G.pendingDecoys.length - 1; i >= 0; i--) {
      var d = G.pendingDecoys[i]; d.t -= dtMs;
      if (d.t > 0) continue;
      G.pendingDecoys.splice(i, 1);
      window.Sonar.emit(G, {
        x: d.x, y: d.y, kind: 'decoy',
        spec: { maxR: d.n.ringR, speed: 320, angular: Math.PI * 2, decayMul: 1 },
        audible: d.phantom ? 0 : d.n.audible, aiRadius: d.n.aiRadius,
        jitter: 24, silentVisual: !!d.phantom, decoy: true
      });
    }
  }

  function hitPlayer(G, m) {
    if (G.upgrades.chamber && !G.shieldUsed && G.biome.id === 'resonance') {
      G.shieldUsed = true; window.FX.addText(G.player.x, G.player.y - 24, '谐振护盾', [182, 168, 255], 15);
      m.homeT = 6000; return;
    }
    G.hearts--; G.stats.hits++;
    G.player.invulnT = CFG.INVULN_MS * (G.upgrades.pulseGuard ? 1.4 : 1);
    m.retreatT = 1400; m.homeT = CFG.RETREAT_MS; m.state = 'wander';
    window.AudioFX.screech();
    G.shake = 14; G.dmgFlash = 500;
    window.FX.burst(G.player.x, G.player.y, [255, 90, 100], 26, 1.4);
    window.FX.addText(G.player.x, G.player.y - 24, '艇体 -1', [255, 110, 120], 15);
    if (G.hooks.onHurt) G.hooks.onHurt(G);
    if (G.hearts <= 0) gameOver(G);
  }

  function gameOver(G) {
    G.state = 'over';
    var depth = G.level * CFG.DEPTH_PER_LEVEL;
    if (depth > G.best) { G.best = depth; window.Save.saveBest(depth); }
    window.AudioFX.over();
    window.Save.clearRun();
    if (G.hooks.onOver) G.hooks.onOver(G);
  }

  /* 层完成 → 三选一 → 下潜 */
  function completeLevel(G) {
    window.AudioFX.dive();
    G.hearts = Math.min(CFG.HEARTS, G.hearts + 1);
    G.prevMemory = G.sonar.memory.slice();
    var ups = SPECS.UPGRADES.filter(function (u) { return !G.upgrades[u.id]; });
    var r = G.rng.fork('upgrade/l' + G.level);
    G.offer = [];
    var pool = ups.slice();
    while (G.offer.length < 3 && pool.length) G.offer.push(pool.splice(r.int(0, pool.length - 1), 1)[0]);
    if (G.offer.length) {
      G.state = 'upgrade';
      if (G.hooks.onUpgrade) G.hooks.onUpgrade(G.offer, G);
    } else { beginDive(G); }
  }

  function chooseUpgrade(G, id) {
    if (G.state !== 'upgrade') return false;
    if (id) {
      G.upgrades[id] = true;
      G.upgradeMask = maskOf(G);
      window.Snackbar.show('已装配 · ' + (SPECS.UPGRADES.filter(function (u) { return u.id === id; })[0] || {}).name);
    }
    beginDive(G);
    return true;
  }
  function beginDive(G) {
    G.level += 1;
    G.state = 'diving'; G.divT = CFG.DIVING_MS;
    window.Save.saveRun({ seed: G.seed, level: G.level, hearts: G.hearts,
      upgradeMask: maskOf(G), best: G.best, flags: G.daily ? 1 : 0 });
    if (G.hooks.onDive) G.hooks.onDive(G.level * CFG.DEPTH_PER_LEVEL, G);
  }

  function pause(G) { if (G.state === 'playing') G.state = 'paused'; }
  function resume(G) { if (G.state === 'paused') G.state = 'playing'; }

  function update(G, dtMs, input) {
    G.time += dtMs;
    var dt = dtMs / 1000;
    if (G.state === 'paused' || G.state === 'upgrade') return;
    G.inputGait = input.gait || 'walk';
    if (input.upgradeFin) G.player && (G.player.finBoost = true);

    if (G.state === 'menu') { menuUpdate(G, dtMs, dt); return; }

    if (G.state === 'diving') {
      G.divT -= dtMs;
      window.Sonar.update(G.sonar, G.world, dt, litTargets(G));
      window.FX.update(dt);
      G.shake = Math.max(0, G.shake - dtMs * 0.02);
      if (G.divT <= 0) { buildLevel(G, G.level, false); G.state = 'playing'; }
      return;
    }
    if (G.state === 'over') {
      window.Entities.updateMonsters(G.world, G.monsters, G.player, dt, false);
      window.Sonar.update(G.sonar, G.world, dt, litTargets(G));
      window.FX.update(dt);
      G.shake = Math.max(0, G.shake - dtMs * 0.02);
      return;
    }

    /* ------- playing ------- */
    stepTide(G, dtMs);
    stepBreath(G, input, dt);
    /* 屏息：停航、静默、被动耳更远；只把输入清零，不改玩家状态机 */
    var pin = G.breathOn ? { x: 0, y: 0, gait: 'creep', upgradeFin: false } : input;
    window.Entities.updatePlayer(G.world, G.player, pin, dt, function (x, y) { onStep(G, x, y); });
    if (G.breathOn) G.player.energy = Math.min(CFG.ENERGY_MAX,
      G.player.energy + CFG.ENERGY_REGEN * (CFG.BREATH_ENERGY_MUL - 1) * dt);
    window.Entities.updateMonsters(G.world, G.monsters, G.player, dt, true);
    updateDecoys(G, dtMs);
    var p = G.player;
    G.lowEnergyT = Math.max(0, G.lowEnergyT - dtMs);

    /* 目标推进：屏息待潮 / 静默违约恢复 */
    var obj = G.objective;
    if (obj.id === 'survive' && !G.hatch.active) {
      G.objectiveT += dtMs;
      if (G.objectiveT >= obj.durationMs) {
        G.hatch.active = true; window.AudioFX.hatch();
        window.FX.addText(G.hatch.x, G.hatch.y - 26, '潮息退散 · 信标初明', [125, 255, 168], 15);
        window.Snackbar.show('险潮已过 · 请赴绿色信标');
      }
    }
    if (G.silentPenaltyT > 0) {
      G.silentPenaltyT = Math.max(0, G.silentPenaltyT - dtMs);
      if (G.silentPenaltyT === 0 && obj.silent) {
        G.hatch.active = true;
        window.Snackbar.show('重归寂静 · 信标复明');
      }
    }

    /* 回声方位窗 + 探索点 */
    G.passiveT = Math.max(0, G.passiveT - dtMs);
    stepRelics(G, dtMs);

    /* 氧气：生态带系数 + 压载舱 + 屏息代价 */
    var drain = CFG.OXYGEN_DRAIN / (G.biome.oxygen || 1) * (G.upgrades.ballast ? 0.8 : 1) *
      (G.breathOn ? CFG.BREATH_OXY_MUL : 1);
    p.oxygen = Math.max(0, p.oxygen - drain * dt);
    if (p.oxygen <= 0) {
      p.oxygen = CFG.OXYGEN_MAX * 0.35;
      G.hearts--; window.FX.addText(p.x, p.y - 30, '氧气告罄', [255, 140, 120], 15);
      window.Snackbar.show('幽闭缺氧 · 艇体受创');
      if (G.hearts <= 0) { gameOver(G); return; }
    }

    /* 利维坦咆哮：自己也发声波，用回声照亮玩家 */
    for (var z = 0; z < G.monsters.length; z++) {
      var lm = G.monsters[z];
      if (lm.typeId === 'leviathan' && lm.roarT <= 0) {
        lm.roarT = 7.5;
        var n = SPECS.NOISE_SPECS.leviathan;
        window.Sonar.emit(G, {
          x: lm.x, y: lm.y, kind: 'leviathan',
          spec: { maxR: n.ringR, speed: 330, angular: Math.PI * 2, decayMul: 0.8 },
          audible: n.audible, aiRadius: 0, jitter: 0
        });
        window.FX.addText(lm.x, lm.y - 36, '利维坦咆哮', [255, 120, 140], 14);
        window.Snackbar.show('巨物低鸣 · 它正循回声寻你');
      }
    }

    /* 核心拾取 */
    for (var i = 0; i < G.cores.length; i++) {
      var c = G.cores[i];
      if (c.taken || G.objective.id !== 'collect') continue;
      if (U.hyp(c.x - p.x, c.y - p.y) < 20) {
        c.taken = true; G.coresGot++; G.stats.cores++;
        window.AudioFX.chime();
        window.FX.burst(c.x, c.y, [255, 208, 128], 22, 1.1);
        window.FX.addText(c.x, c.y - 16, '+ 能量核心 ' + G.coresGot + '/' + G.coreTarget, [255, 216, 150], 14);
        window.Sonar.emit(G, { x: c.x, y: c.y, kind: 'beacon',
          spec: { maxR: 220, speed: 280, angular: Math.PI * 2, decayMul: 1 },
          audible: 0.3, aiRadius: 0, silentVisual: false });
        if (G.upgrades.echoMap) {
          window.Sonar.addRing(G.sonar, { kind: 'ping', x: c.x, y: c.y,
            spec: { maxR: 300, speed: 500, angular: Math.PI * 2, decayMul: 1 }, id: ++G.sonar.pingSeq });
        }
        if (G.coresGot >= G.coreTarget) {
          G.hatch.active = true; window.AudioFX.hatch();
          window.FX.addText(G.hatch.x, G.hatch.y - 26, '撤离信标已启', [125, 255, 168], 16);
          window.Snackbar.show('核心既备 · 请赴绿色信标');
        }
      }
    }

    if (G.hatch.active) {
      G.hatch.beaconT += dtMs;
      if (G.hatch.beaconT >= 2400) {
        G.hatch.beaconT = 0;
        window.Sonar.addRing(G.sonar, { kind: 'beacon', x: G.hatch.x, y: G.hatch.y,
          spec: { maxR: 280, speed: 300, angular: Math.PI * 2, decayMul: 1 }, id: ++G.sonar.pingSeq });
      }
    }
    if (G.hatch.active && U.hyp(G.hatch.x - p.x, G.hatch.y - p.y) < 26) { completeLevel(G); return; }

    for (var k = 0; k < G.monsters.length; k++) {
      var m = G.monsters[k];
      if (p.invulnT <= 0 && m.retreatT <= 0 && m.homeT <= 0 && U.hyp(m.x - p.x, m.y - p.y) < m.r + p.r) {
        hitPlayer(G, m);
        if (G.state !== 'playing') return;
      }
    }

    var nearest = 1e9;
    for (var q = 0; q < G.monsters.length; q++) nearest = Math.min(nearest, U.hyp(G.monsters[q].x - p.x, G.monsters[q].y - p.y));
    G.danger = U.clamp(1 - (nearest - CFG.MONSTER_SENSE) / (CFG.MONSTER_DANGER_NEAR - CFG.MONSTER_SENSE), 0, 1);
    if (G.upgrades.bone) G.danger = Math.min(1, G.danger * 1.25);
    if (G.danger > 0.08) {
      G.hbT -= dtMs;
      if (G.hbT <= 0) { window.AudioFX.heartbeat(G.danger); G.hbPulse = 1; G.hbT = 1600 - G.danger * 1100; }
    }
    G.hbPulse = Math.max(0, G.hbPulse - dt * 2.2);

    window.Sonar.update(G.sonar, G.world, dt, litTargets(G));
    window.FX.update(dt);

    G.snowT += dtMs;
    if (G.snowT >= 180) {
      G.snowT = 0;
      window.FX.snow(G.cam.x + U.rand(0, CFG.VIEW_W), G.cam.y - 10);
      window.FX.snow(G.cam.x + U.rand(0, CFG.VIEW_W), G.cam.y - 10);
    }

    /* 洋流推移：压载舱减半 */
    if (G.world.tileAt((p.x / T) | 0, (p.y / T) | 0) === TILES.CURRENT) {
      var cf = (G.upgrades.ballast ? 0.5 : 1) * G.tideNoise;
      window.Entities.moveCircle(G.world, p, Math.cos(G.time / 900) * 22 * dt * cf, Math.sin(G.time / 700) * 18 * dt * cf);
    }

    var tx = U.clamp(p.x - CFG.VIEW_W / 2, 0, Math.max(0, G.world.pxW - CFG.VIEW_W));
    var ty = U.clamp(p.y - CFG.VIEW_H / 2, 0, Math.max(0, G.world.pxH - CFG.VIEW_H));
    var k2 = 1 - Math.pow(0.86, dtMs / 16.6);
    G.cam.x += (tx - G.cam.x) * k2; G.cam.y += (ty - G.cam.y) * k2;
    G.shake = Math.max(0, G.shake - dtMs * 0.02);
    G.dmgFlash = Math.max(0, G.dmgFlash - dtMs);
  }

  function menuUpdate(G, dtMs, dt) {
    stepTide(G, dtMs);
    G.autoPingT -= dtMs;
    if (G.autoPingT <= 0) {
      G.autoPingT = 2600;
      window.Sonar.emit(G, { x: G.player.x, y: G.player.y, kind: 'ping',
        spec: SPECS.SONAR_SPECS[0], audible: 0, aiRadius: 0, silentVisual: false });
    }
    window.Entities.updateMonsters(G.world, G.monsters, G.player, dt, false);
    window.Sonar.update(G.sonar, G.world, dt, litTargets(G));
    window.FX.update(dt);
    G.snowT += dtMs;
    if (G.snowT >= 180) { G.snowT = 0; window.FX.snow(G.cam.x + U.rand(0, CFG.VIEW_W), G.cam.y - 10); }
  }

  /* —— 潮汐四相：噪声传播与暗流强度随相位呼吸 —— */
  function stepTide(G, dtMs) {
    G.tideT = (G.tideT + dtMs) % CFG.TIDE_MS;
    var q = G.tideT / (CFG.TIDE_MS / 4), i = Math.floor(q);
    G.tideFrac = q - i;
    var a = SPECS.tidePhase(i), b = SPECS.tidePhase(i + 1);
    G.tidePhase = a;
    G.tideNoise = U.lerp(a.noise, b.noise, G.tideFrac);
  }

  /* —— 屏息：储量按住消耗、松开回满 —— */
  function stepBreath(G, input, dt) {
    var want = !!input.breath && G.breath > 0.02;
    G.breathOn = want;
    if (want) G.breath = Math.max(0, G.breath - dt);
    else G.breath = Math.min(CFG.BREATH_MAX, G.breath + dt * CFG.BREATH_REGEN);
  }

  /* —— 声纹碑 / 琥珀电池：显形、隐灭、拓印 —— */
  function stepRelics(G, dtMs) {
    var p = G.player, passive = G.sonarSpec && G.sonarSpec.reveal;
    var dt = dtMs / 1000;
    for (var i = 0; i < G.monoliths.length; i++) {
      var m = G.monoliths[i];
      if (m.taken) continue;
      m.dimT = Math.max(0, m.dimT - dtMs);
      var d = U.hyp(m.x - p.x, m.y - p.y);
      var want = m.dimT <= 0 && (d < 62 || (passive && d < CFG.MONOLITH_REVEAL_R));
      m.revealed = U.clamp(m.revealed + (want ? dt * 3 : -dt * 2), 0, 1);
      if (d < CFG.MONOLITH_PICK_R) {
        m.taken = true;
        p.energy = Math.min(CFG.ENERGY_MAX, p.energy + CFG.MONOLITH_ENERGY);
        p.oxygen = Math.min(CFG.OXYGEN_MAX * (G.upgrades.ballast ? 1.3 : 1), p.oxygen + CFG.MONOLITH_OXY);
        G.decoys = Math.min(CFG.DECOY_MAX, G.decoys + 1);
        window.AudioFX.chime();
        window.FX.burst(m.x, m.y, [150, 246, 226], 20, 1.1);
        window.FX.addText(m.x, m.y - 20, '声纹拓印', [150, 246, 226], 14);
        window.Snackbar.show('碑上无声 · 能量与氧气回充');
      }
    }
    for (var j = 0; j < G.batteries.length; j++) {
      var b = G.batteries[j];
      if (b.taken) continue;
      if (U.hyp(b.x - p.x, b.y - p.y) < 20) {
        b.taken = true;
        p.energy = Math.min(CFG.ENERGY_MAX, p.energy + CFG.BATTERY_ENERGY);
        p.oxygen = Math.min(CFG.OXYGEN_MAX * (G.upgrades.ballast ? 1.3 : 1), p.oxygen + CFG.BATTERY_OXY);
        window.AudioFX.chime();
        window.FX.burst(b.x, b.y, [255, 208, 128], 18, 1.0);
        window.FX.addText(b.x, b.y - 18, '琥珀余温', [255, 216, 150], 13);
        window.Snackbar.show('琥珀电池 · 余温尚存');
      }
    }
  }

  window.Game = {
    create: create, start: start, update: update, tryPing: tryPing,
    stepTide: stepTide, stepBreath: stepBreath, stepRelics: stepRelics,
    throwDecoy: throwDecoy, chooseUpgrade: chooseUpgrade,
    pause: pause, resume: resume, maskOf: maskOf
  };
})();
