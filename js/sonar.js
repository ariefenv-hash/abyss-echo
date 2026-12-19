/* ============================================================
 * 声呐系统 - 回声环扩散 + 岩壁余辉 + 记忆小地图 + 噪音事件总线
 * emit() 是全项目唯一“发声”出口：视觉 / 听觉 / AI 听觉三面同一事实。
 * 波型参数取自 SPECS.SONAR_SPECS；遮挡用网格 DDA 声线（参考 DouglasOrr/FAD）。
 * ============================================================ */
(function () {
  'use strict';

  var CFG = window.CFG, T = CFG.TILE, U = window.Util;
  var SPECS = window.SPECS, TILES = SPECS.TILES;

  function create(world) {
    var mem = document.createElement('canvas');
    mem.width = world.W; mem.height = world.H;
    return {
      light: new Float32Array(world.W * world.H),
      memory: new Uint8Array(world.W * world.H),
      lastPing: new Uint32Array(world.W * world.H),
      rings: [],
      memCanvas: mem, memCtx: mem.getContext('2d'),
      glintCb: null, pingSeq: 0, noiseLog: [], fieldT: 0
    };
  }

  function reset(s, world, keepMemory) {
    s.light = new Float32Array(world.W * world.H);
    if (!keepMemory) s.memory = new Uint8Array(world.W * world.H);
    s.lastPing = new Uint32Array(world.W * world.H);
    s.rings.length = 0;
    s.memCanvas.width = world.W; s.memCanvas.height = world.H;
    s.memCtx.clearRect(0, 0, world.W, world.H);
    if (keepMemory) paintAllMemory(s, world);
  }

  function paintAllMemory(s, world) {
    for (var r = 0; r < world.H; r++) for (var c = 0; c < world.W; c++) {
      if (s.memory[r * world.W + c]) paintMemory(s, world, c, r);
    }
  }

  /* opts: kind / x / y / spec / angle / id / delayMs / silentVisual */
  function addRing(s, opts) {
    if (s.rings.length > 18) s.rings.shift();
    var spec = opts.spec || SPECS.SONAR_SPECS[0];
    s.rings.push({
      kind: opts.kind || 'ping', x: opts.x, y: opts.y,
      r: 1, prevR: 0, maxR: spec.maxR * (opts.rangeMul || 1),
      speed: spec.speed, angular: opts.angular == null ? spec.angular : opts.angular,
      angle: opts.angle == null ? -Math.PI / 2 : opts.angle,
      penetrate: !!spec.penetrate, decayMul: spec.decayMul,
      reveal: !!spec.reveal, id: opts.id || ++s.pingSeq,
      delayMs: opts.delayMs || 0,
      color: opts.color || null
    });
  }

  /* 网格 DDA 声线：声源 → 目标格是否穿岩（FAD 式步长，不做真实声学） */
  function lineOfSound(world, x0, y0, x1, y1) {
    var d = U.hyp(x1 - x0, y1 - y0), steps = Math.ceil(d / (T * 0.55));
    if (steps <= 1) return true;
    for (var i = 1; i < steps; i++) {
      var t = i / steps, c = ((x0 + (x1 - x0) * t) / T) | 0, r = ((y0 + (y1 - y0) * t) / T) | 0;
      if (world.isRock(c, r)) return false;
    }
    return true;
  }

  function inBeam(ring, cx, cy) {
    if (ring.angular >= Math.PI * 2 - 0.001) return true;
    var a = Math.atan2(cy - ring.y, cx - ring.x), d = a - ring.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) <= ring.angular / 2;
  }

  function band(s, world, ring, dtSec) {
    var W = world.W, H = world.H;
    var c0 = Math.max(0, ((ring.x - ring.r) / T | 0) - 1);
    var c1 = Math.min(W - 1, ((ring.x + ring.r) / T | 0) + 1);
    var r0 = Math.max(0, ((ring.y - ring.r) / T | 0) - 1);
    var r1 = Math.min(H - 1, ((ring.y + ring.r) / T | 0) + 1);
    var strength = ring.kind === 'step' ? 0.8 : 1;

    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        var cx = (c + 0.5) * T, cy = (r + 0.5) * T;
        var d = U.hyp(cx - ring.x, cy - ring.y);
        if (d <= ring.prevR || d > ring.r) continue;
        if (!inBeam(ring, cx, cy)) continue;
        var i = r * W + c;
        if (ring.reveal) continue;                       // 被动监听不点亮地形
        if (ring.kind === 'ping' && s.lastPing[i] === ring.id) continue;  // 脉冲去重
        if (!ring.penetrate && !lineOfSound(world, ring.x, ring.y, cx, cy)) continue;
        var tile = world.grid[i];
        if (tile === TILES.ROCK) {
          if (ring.kind === 'ping') s.lastPing[i] = ring.id;
          s.light[i] = Math.max(s.light[i], strength * (tile === TILES.WRECK ? 1.25 : 1));
          if (!s.memory[i]) {
            s.memory[i] = 1; paintMemory(s, world, c, r);
            if (s.glintCb && Math.random() < 0.04) s.glintCb(cx, cy);
          }
        } else {
          s.light[i] = Math.max(s.light[i], CFG.OPEN_LIGHT * strength * (tile ? 1.5 : 1));
        }
      }
    }
  }

  function paintMemory(s, world, c, r) {
    var t = world.grid[r * world.W + c];
    s.memCtx.fillStyle = t === TILES.ROCK ? 'rgba(88, 176, 168, 0.62)'
      : (t ? 'rgba(96, 150, 176, 0.55)' : 'rgba(26, 46, 64, 0.5)');
    s.memCtx.fillRect(c, r, 1, 1);
  }

  function update(s, world, dtSec, litTargets) {
    for (var k = s.rings.length - 1; k >= 0; k--) {
      var ring = s.rings[k];
      if (ring.delayMs > 0) { ring.delayMs -= dtSec * 1000; continue; }
      ring.prevR = ring.r;
      ring.r += ring.speed * dtSec;
      band(s, world, ring, dtSec);
      if (ring.r >= ring.maxR) s.rings.splice(k, 1);
    }

    for (var t = 0; t < litTargets.length; t++) {
      var e = litTargets[t];
      if (e.lit == null) continue;
      for (var q = 0; q < s.rings.length; q++) {
        var rg = s.rings[q];
        if (rg.delayMs > 0) continue;
        var d = U.hyp(e.x - rg.x, e.y - rg.y);
        if (d > rg.prevR && d <= rg.r && inBeam(rg, e.x, e.y) &&
            (rg.reveal || rg.penetrate || lineOfSound(world, rg.x, rg.y, e.x, e.y))) {
          e.lit = Math.max(e.lit, rg.kind === 'step' ? 0.55 : (rg.reveal ? 0.8 : 1));
        }
      }
      e.lit = Math.max(0, e.lit - CFG.ENTITY_LIT_DECAY * dtSec);
    }

    var decay = CFG.LIGHT_DECAY * dtSec;
    for (var i = 0; i < s.light.length; i++) if (s.light[i] > 0) s.light[i] = Math.max(0, s.light[i] - decay);
    s.fieldT = Math.max(0, s.fieldT - dtSec * 1000);
  }

  /* —— 统一发声出口 ——
   * opts: { x, y, kind, spec, audible, aiRadius, pan, sourceId, angle, ringR,
   *         jitter, silentVisual, rangeMul, decoy } */
  function emit(G, opts) {
    var s = G.sonar, world = G.world;
    var kind = opts.kind || 'ping';
    var spec = opts.spec || SPECS.SONAR_SPECS[0];
    var id = ++s.pingSeq;
    var aiR = (opts.aiRadius || 0) * (world.biome ? world.biome.noiseMul : 1) * (G.tideNoise || 1);
    /* 热液喷口掩蔽：发声点落在 VENT 格则半径再打折 */
    var tc = (opts.x / T) | 0, tr = (opts.y / T) | 0;
    if (world.tileAt(tc, tr) === TILES.VENT) aiR *= 0.45;

    /* 1) 视觉：回声环（被动监听无环） */
    if (!opts.silentVisual && !spec.reveal) {
      addRing(s, { kind: kind, x: opts.x, y: opts.y, spec: spec,
        angle: opts.angle, angular: opts.angular, id: id, rangeMul: opts.rangeMul,
        delayMs: 0 });
      /* 共振腔：追加一道迟到的副回声 */
      if (world.biome && world.biome.id === 'resonance' && kind === 'ping') {
        addRing(s, { kind: 'echo', x: opts.x, y: opts.y, spec: spec,
          angle: opts.angle, angular: opts.angular, id: id,
          delayMs: 420, rangeMul: 0.72 });
      }
    } else if (spec.reveal) {
      addRing(s, { kind: 'passive', x: opts.x, y: opts.y, spec: spec, id: id,
        rangeMul: opts.rangeMul || 1 });
    }

    /* 2) 听觉：玩家听感（audible 与 aiRadius 分离） */
    var pan = opts.pan == null ? U.clamp((opts.x - (G.cam.x + CFG.VIEW_W / 2)) / (CFG.VIEW_W / 2), -1, 1) : opts.pan;
    window.AudioFX.emit(kind, { audible: opts.audible == null ? 0.6 : opts.audible, pan: pan, spec: spec });

    /* 3) AI 听觉：按掠食者类型乘 pingMul，只订阅同一事件 */
    if (aiR > 0) {
      window.Entities.hearMonsters(G.monsters, opts.x, opts.y, aiR,
        opts.jitter == null ? 34 : opts.jitter, id, opts.decoy ? 1 : 0);
      /* 带 sourceId 的距离场：诱饵一爆就改道；节流防每帧 BFS */
      if (s.fieldT <= 0) {
        window.World.refield(world, tc, tr, id);
        s.fieldT = CFG.FIELD_RECALC_MS;
      }
      s.noiseLog.push({ x: opts.x, y: opts.y, r: aiR, t: 0, kind: kind });
      if (s.noiseLog.length > 12) s.noiseLog.shift();
    }
    return id;
  }

  window.Sonar = {
    create: create, reset: reset, addRing: addRing, update: update,
    emit: emit, lineOfSound: lineOfSound, inBeam: inBeam
  };
})();
