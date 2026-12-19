/* ============================================================
 * 渲染器 - 黑暗中的声呐视觉（主题色贯穿 + AOSP17 真源矢量）
 * 所有颜色取自 window.AETheme.palette()（由 M3 HCT 管线派生）。
 * 实体改用 Vectors 的 Path2D 矢量：官方 landroid 飞船 / 盲眼掠食者 / 核心 / 信标。
 * ============================================================ */
(function () {
  'use strict';

  var CFG = window.CFG, T = CFG.TILE, U = window.Util;
  var VIEW_W = CFG.VIEW_W, VIEW_H = CFG.VIEW_H, SPECS = window.SPECS, V = window.Vectors;

  function create(canvas, minimapCanvas) {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW_W * dpr); canvas.height = Math.round(VIEW_H * dpr);
    return { canvas: canvas, ctx: canvas.getContext('2d'), mm: minimapCanvas,
      mmCtx: minimapCanvas.getContext('2d'), mmWorldW: 0,
      vignette: null, vignetteKey: '', dpr: dpr };
  }
  function P() { return window.AETheme ? window.AETheme.palette() : null; }
  function hexRgb(h) {
    var s = String(h).replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return [parseInt(s.slice(0, 2), 16) || 0, parseInt(s.slice(2, 4), 16) || 0, parseInt(s.slice(4, 6), 16) || 0];
  }
  function mix(a, b, t) {
    var x = hexRgb(a), y = hexRgb(b);
    return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' +
      Math.round(x[2] + (y[2] - x[2]) * t) + ')';
  }
  function rgba(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  function render(R, G, input) {
    var ctx = R.ctx, world = G.world, s = G.sonar, cam = G.cam, p = P();
    ctx.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
    ctx.fillStyle = p ? p.bg : '#04070d';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    var shx = 0, shy = 0;
    if (G.shake > 0.3 && !(window.AETheme && window.AETheme.prefs().reduceMotion)) {
      shx = (Math.random() * 2 - 1) * G.shake;
      shy = (Math.random() * 2 - 1) * G.shake;
    }
    ctx.save(); ctx.translate(-cam.x + shx, -cam.y + shy);

    drawGrid(ctx, cam, p);
    drawTiles(ctx, world, s, cam, p, G);
    drawNoiseZones(ctx, s, p);
    drawRings(ctx, s, p, G);
    drawBearings(ctx, G, p);
    drawRelics(ctx, G, p);
    drawHatch(ctx, G, p);
    drawCores(ctx, G, p);
    drawMonsters(ctx, G, p);
    drawPlayer(ctx, G, p);
    window.FX.draw(ctx, cam, p);
    ctx.restore();
    drawVignette(R, ctx, G, p);
    drawTideCompass(ctx, G, p);
    drawFrameTicks(ctx, G, p);
    if (input && input.joy.active) drawJoystick(ctx, input.joy, p);
    drawMinimap(R, G, p);
  }

  function drawTiles(ctx, world, s, cam, p, G) {
    var W = world.W, biome = world.biome;
    var c0 = Math.max(0, (cam.x / T | 0)), c1 = Math.min(W - 1, ((cam.x + VIEW_W) / T | 0) + 1);
    var r0 = Math.max(0, (cam.y / T | 0)), r1 = Math.min(world.H - 1, ((cam.y + VIEW_H) / T | 0) + 1);
    var rockBase = p ? p.rock : '#5ACCBE', waterBase = p ? p.water : '#162E40';
    var memMul = G.upgrades && G.upgrades.memory ? 2 : 1;

    for (var r = r0; r <= r1; r++) for (var c = c0; c <= c1; c++) {
      var i = r * W + c, li = s.light[i], mem = s.memory[i];
      var tile = world.grid[i], rock = tile === SPECS.TILES.ROCK;
      var x = c * T, y = r * T;
      if (rock) {
        if (li > 0.02) {
          var shade = 0.45 + world.noise[i] * 0.5;
          ctx.globalAlpha = Math.min(1, li * 1.15);
          ctx.fillStyle = mix(p ? p.bg : '#04070d', rockBase, shade * (biome ? biome.decayMul > 1 ? 0.95 : 0.8 : 0.85));
          ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
        } else if (mem) {
          ctx.globalAlpha = 0.12 * memMul;
          ctx.fillStyle = p ? p.memory : '#428888';
          ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
        }
      } else if (li > 0.02) {
        ctx.globalAlpha = Math.min(0.5, li * 1.4);
        ctx.fillStyle = tile ? mix(waterBase, rockBase, 0.25) : waterBase;
        ctx.fillRect(x, y, T, T);
      }
      /* 生态带常驻微光：荧光藻 / 热液 / 共振腔，不发声也能看见一小片海 */
      if (tile === SPECS.TILES.BLOOM || tile === SPECS.TILES.VENT || tile === SPECS.TILES.CHAMBER) {
        var col = tile === SPECS.TILES.BLOOM ? (p ? p.wave2 : '#C6FF9E')
          : tile === SPECS.TILES.VENT ? '#FFC38A' : (p ? p.tertiary : '#D6B8FF');
        ctx.globalAlpha = 0.16 + 0.06 * Math.sin(G.time / 620 + i);
        ctx.fillStyle = col;
        ctx.fillRect(x + 6, y + 6, T - 12, T - 12);
      } else if (tile === SPECS.TILES.WRECK) {
        ctx.globalAlpha = 0.16; ctx.strokeStyle = '#FFE0A3'; ctx.lineWidth = 1;
        ctx.strokeRect(x + 4, y + 4, T - 8, T - 8);
      } else if (tile === SPECS.TILES.CURRENT) {
        ctx.globalAlpha = 0.14; ctx.strokeStyle = p ? p.wave : '#96F6E2'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x + 3, y + T / 2); ctx.lineTo(x + T - 3, y + T / 2); ctx.stroke();
      }
    }
    /* 岩壁矢量剖面：斜线刻痕 + 亮边，让岩石质感不靠位图也不靠渐变 */
    ctx.globalAlpha = 1;
    if (p) {
      ctx.save();
      ctx.strokeStyle = rgba(p.rock, 0.30); ctx.lineWidth = 1;
      ctx.beginPath();
      for (var hr = r0; hr <= r1; hr++) for (var hc = c0; hc <= c1; hc++) {
        var hi = hr * W + hc;
        if (s.light[hi] < 0.28) continue;
        if (world.grid[hi] !== SPECS.TILES.ROCK) continue;
        var hx = hc * T, hy = hr * T;
        ctx.moveTo(hx + 3, hy + T - 5); ctx.lineTo(hx + T - 5, hy + 3);
        if (!world.isRock(hc, hr - 1)) { ctx.moveTo(hx, hy + 1); ctx.lineTo(hx + T, hy + 1); }
      }
      ctx.stroke(); ctx.restore();
    }
  }

  /* 声呐台矢量网格：与相机对齐的 1px 细线，透明度极低，只作质感底 */
  function drawGrid(ctx, cam, p) {
    if (!p) return;
    var step = T * 2, ox = -(cam.x % step), oy = -(cam.y % step);
    ctx.save();
    ctx.strokeStyle = rgba(p.wave, 0.035); ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = ox; x < VIEW_W + step; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); }
    for (var y = oy; y < VIEW_H + step; y += step) { ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); }
    ctx.stroke();
    ctx.strokeStyle = rgba(p.wave, 0.06);
    ctx.beginPath();
    var bx = -(cam.x % (step * 4)), by = -(cam.y % (step * 4));
    for (x = bx; x < VIEW_W + step * 4; x += step * 4) { ctx.moveTo(x, 0); ctx.lineTo(x, VIEW_H); }
    for (y = by; y < VIEW_H + step * 4; y += step * 4) { ctx.moveTo(0, y); ctx.lineTo(VIEW_W, y); }
    ctx.stroke(); ctx.restore();
  }

  /* 噪音可听半径：虚线环，把“声音即危险”画出来 */
  function drawNoiseZones(ctx, s, p) {
    if (!s.noiseLog) return;
    for (var i = 0; i < s.noiseLog.length; i++) {
      var n = s.noiseLog[i];
      var a = Math.max(0, 0.34 - n.t * 0.16);
      if (a <= 0) { s.noiseLog.splice(i, 1); i--; continue; }
      ctx.save();
      ctx.setLineDash([6, 9]); ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(n.kind === 'decoy' ? (p ? p.wave2 : '#96F6E2') : (p ? p.error : '#FF6B7D'), a);
      ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      n.t += 0.016;
    }
  }

  function drawRings(ctx, s, p, G) {
    var col = p ? p.wave : '#96F6E2', col2 = p ? p.wave2 : '#5ACCBE';
    for (var k = 0; k < s.rings.length; k++) {
      var ring = s.rings[k];
      if (ring.delayMs > 0) continue;
      var prog = ring.r / ring.maxR;
      var a = (1 - prog) * (ring.kind === 'ping' ? 0.85 : 0.45);
      if (a <= 0.01 || ring.r <= 0 || ring.reveal) continue;
      ctx.save();
      ctx.strokeStyle = rgba(ring.kind === 'leviathan' ? (p ? p.error : '#FF6B7D') : col, a);
      ctx.lineWidth = ring.kind === 'ping' ? 2.5 : 1.6;
      ctx.shadowColor = rgba(col, 0.9); ctx.shadowBlur = 10;
      ctx.beginPath();
      if (ring.angular < Math.PI * 2 - 0.001) {
        ctx.arc(ring.x, ring.y, ring.r, ring.angle - ring.angular / 2, ring.angle + ring.angular / 2);
        ctx.lineTo(ring.x, ring.y);
        ctx.closePath();
      } else ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = rgba(col2, a * 0.3); ctx.lineWidth = 1;
      ctx.beginPath();
      if (ring.angular < Math.PI * 2 - 0.001) ctx.arc(ring.x, ring.y, Math.max(1, ring.r * 0.88),
        ring.angle - ring.angular / 2, ring.angle + ring.angular / 2);
      else ctx.arc(ring.x, ring.y, Math.max(1, ring.r * 0.88), 0, Math.PI * 2);
      ctx.stroke();
      /* 扇区刻度：每隔 15° 一道短刻线，把「波型」画成可读的仪表 */
      if (ring.kind === 'ping' && ring.r > 60) {
        ctx.strokeStyle = rgba(col, a * 0.4); ctx.lineWidth = 1;
        ctx.beginPath();
        var a0 = ring.angle - ring.angular / 2, span = ring.angular;
        for (var ti = 0; ti <= 12; ti++) {
          var ta = a0 + span * ti / 12, ri = ring.r;
          ctx.moveTo(ring.x + Math.cos(ta) * (ri - (ti % 3 === 0 ? 9 : 5)),
                     ring.y + Math.sin(ta) * (ri - (ti % 3 === 0 ? 9 : 5)));
          ctx.lineTo(ring.x + Math.cos(ta) * ri, ring.y + Math.sin(ta) * ri);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* 回声方位线：被动监听后的 2.5 秒，把最近三处声源描成细虚线 */
  function drawBearings(ctx, G, p) {
    if (!G.passiveT || !p || !G.player) return;
    var pl = G.player, c = p ? p.predator : '#FF6B7D', lim = CFG.PASSIVE_LINE_R;
    var cand = [];
    for (var i = 0; i < G.monsters.length; i++) {
      var m = G.monsters[i], d = U.hyp(m.x - pl.x, m.y - pl.y);
      if (d < lim) cand.push({ x: m.x, y: m.y, d: d });
    }
    cand.sort(function (a, b) { return a.d - b.d; });
    cand = cand.slice(0, CFG.PASSIVE_LINE_MAX);
    var fade = Math.min(1, G.passiveT / 600);
    ctx.save();
    ctx.setLineDash([3, 7]); ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba(c, 0.42 * fade);
    for (var j = 0; j < cand.length; j++) {
      var q = cand[j], a = Math.atan2(q.y - pl.y, q.x - pl.x);
      var L = Math.min(190, q.d * 0.72);
      ctx.beginPath();
      ctx.moveTo(pl.x + Math.cos(a) * 16, pl.y + Math.sin(a) * 16);
      ctx.lineTo(pl.x + Math.cos(a) * L, pl.y + Math.sin(a) * L);
      ctx.stroke();
      ctx.save(); ctx.setLineDash([]);
      ctx.translate(pl.x + Math.cos(a) * L, pl.y + Math.sin(a) * L); ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = rgba(c, 0.7 * fade);
      ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
    }
    ctx.restore();
  }

  /* 声纹碑与琥珀电池：矢量六边碑 / 电池壳 + 声纹弧，显形度驱动 */
  function drawRelics(ctx, G, p) {
    if (!G.monoliths) return;
    var wave = p ? p.wave2 : '#96F6E2', amber = p ? p.core : '#FFD08A';
    for (var i = 0; i < G.monoliths.length; i++) {
      var m = G.monoliths[i];
      if (m.taken) continue;
      var a = Math.max(0.07, m.revealed) * (m.dimT > 0 ? 0.18 : 1);
      ctx.save(); ctx.translate(m.x, m.y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = wave; ctx.lineWidth = 1.5;
      V.drawGlyph(ctx, 'diamond', 2.1, rgba(wave, 0.10), wave);
      /* 六边碑身 */
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var ang = -Math.PI / 2 + k * Math.PI / 3;
        var px = Math.cos(ang) * 15, py = Math.sin(ang) * 15;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      /* 三道声纹拓印 */
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var q = 0; q < 3; q++) {
        var yy = -5 + q * 5;
        ctx.moveTo(-8, yy); ctx.quadraticCurveTo(0, yy - 4 + Math.sin(G.time / 620 + m.phase + q) * 2, 8, yy);
      }
      ctx.stroke();
      ctx.globalAlpha = a * (0.2 + 0.12 * Math.sin(G.time / 500 + m.phase));
      ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    for (var j = 0; j < (G.batteries || []).length; j++) {
      var b = G.batteries[j];
      if (b.taken) continue;
      ctx.save(); ctx.translate(b.x, b.y);
      ctx.rotate(Math.sin(G.time / 1400 + b.phase) * 0.12);
      ctx.globalAlpha = 0.65 + 0.2 * Math.sin(G.time / 420 + b.phase);
      ctx.strokeStyle = amber; ctx.fillStyle = rgba(amber, 0.14); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.rect(-7, -11, 14, 22); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, -14); ctx.lineTo(3, -14);
      ctx.moveTo(-4, -5); ctx.lineTo(4, -5); ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
      ctx.moveTo(-4, 5); ctx.lineTo(4, 5); ctx.stroke();
      ctx.restore();
    }
  }

  function drawCores(ctx, G, p) {
    var col = p ? p.core : '#FFD08A';
    for (var i = 0; i < G.cores.length; i++) {
      var c = G.cores[i];
      if (c.taken) continue;
      var pulse = 1 + Math.sin(G.time / 380 + c.phase) * 0.08;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(G.time / 2400 + c.phase);
      ctx.globalAlpha = 0.9; V.drawGlyph(ctx, 'core', 1.05 * pulse, col, rgba(col, 0.55));
      ctx.globalAlpha = 0.28; V.drawGlyph(ctx, 'core', 1.7 * pulse, col, null);
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  function drawHatch(ctx, G, p) {
    var h = G.hatch; if (!h) return;
    var col = p ? p.beacon : '#7DFFA8';
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.globalAlpha = h.active ? 0.9 : 0.35 + h.lit * 0.5;
    V.drawGlyph(ctx, 'beacon', 1.25 + Math.sin(G.time / 500) * 0.06, col, rgba(col, 0.7));
    if (h.active) {
      ctx.globalAlpha = 0.28 + h.lit * 0.3;
      ctx.strokeStyle = col; ctx.setLineDash([4, 6]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(G.time / 420) * 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawMonsters(ctx, G, p) {
    for (var i = 0; i < G.monsters.length; i++) {
      var m = G.monsters[i], lit = Math.max(m.lit, m.typeId === 'leviathan' ? 0.22 : 0);
      if (lit <= 0.02) continue;
      var col = m.type.color || (p ? p.predator : '#FF6B7D');
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.ang);
      ctx.globalAlpha = Math.min(0.95, lit * 0.9);
      var sc = m.typeId === 'leviathan' ? 1.5 : 0.72;
      V.drawGlyph(ctx, 'predator', sc, col, rgba(p ? p.bg : '#04070d', 0.6));
      /* 盲眼标记：三道横纹替代眼睛 */
      ctx.globalAlpha = Math.min(0.8, lit);
      ctx.strokeStyle = rgba(p ? p.bg : '#04070d', 0.75); ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2, -5); ctx.lineTo(4, -5); ctx.moveTo(-2, 0); ctx.lineTo(4, 0);
      ctx.moveTo(-2, 5); ctx.lineTo(4, 5); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
  }

  function drawPlayer(ctx, G, p) {
    var pl = G.player; if (!pl) return;
    var col = p ? p.player : '#D9F7FF';
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(pl.ang);
    if (pl.invulnT > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(G.time / 90);
    V.drawShip(ctx, 1.15, col, rgba(p ? p.bg : '#04070d', 0.7));
    /* 航向声束指示 */
    ctx.globalAlpha = 0.42;
    ctx.strokeStyle = p ? p.wave : '#96F6E2'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(26, 0); ctx.stroke();
    /* 屏息：艇体周围一圈静默刻度环 */
    if (G.breathOn) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = p ? p.wave2 : '#96F6E2'; ctx.lineWidth = 1;
      ctx.setLineDash([2, 5]);
      ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(G.time / 420) * 1.5, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      for (var bt = 0; bt < 12; bt++) {
        var ba = bt * Math.PI / 6;
        ctx.moveTo(Math.cos(ba) * 26, Math.sin(ba) * 26);
        ctx.lineTo(Math.cos(ba) * (bt % 3 === 0 ? 31 : 28.5), Math.sin(ba) * (bt % 3 === 0 ? 31 : 28.5));
      }
      ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawVignette(R, ctx, G, p) {
    var key = (p ? p.bg : '#04070d');
    if (!R.vignette || R.vignetteKey !== key) {
      var g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
      g.addColorStop(0, rgba(key, 0)); g.addColorStop(1, rgba(key, 0.9));
      R.vignette = g; R.vignetteKey = key;
    }
    ctx.fillStyle = R.vignette; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    var dm = G.upgrades && G.upgrades.pulseGuard ? 0.5 : 1;
    if (G.danger > 0.05) {
      var a = (0.10 * G.danger + 0.32 * G.danger * G.hbPulse) * dm;
      var col = p ? p.danger : '#5A0A12';
      var g2 = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.25, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.7);
      g2.addColorStop(0, rgba(col, 0)); g2.addColorStop(1, rgba(col, Math.min(0.5, a)));
      ctx.fillStyle = g2; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (G.dmgFlash > 0) { ctx.fillStyle = rgba(p ? p.error : '#FF2837', G.dmgFlash / 500 * 0.4); ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
    if (G.state === 'diving') { ctx.fillStyle = rgba(p ? p.bg : '#020409', 0.62); ctx.fillRect(0, 0, VIEW_W, VIEW_H); }
  }

  /* 潮汐罗盘：屏幕右下角的同心刻度与相位指针，纯矢量 */
  function drawTideCompass(ctx, G, p) {
    if (!p) return;
    var cx = 46, cy = VIEW_H - 46, col = p.wave, dim = p.line;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = dim; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6;
      ctx.moveTo(cx + Math.cos(a) * (i % 3 === 0 ? 20 : 22), cy + Math.sin(a) * (i % 3 === 0 ? 20 : 22));
      ctx.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
    }
    ctx.stroke();
    /* 相位弧：从正上方顺时针到当前相位 */
    var t = (G.tideT || 0) / CFG.TIDE_MS, a2 = -Math.PI / 2 + t * Math.PI * 2;
    ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(cx, cy, 20, -Math.PI / 2, a2); ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a2) * 24, cy + Math.sin(a2) * 24); ctx.stroke();
    ctx.globalAlpha = 0.75; ctx.fillStyle = col;
    ctx.font = '600 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(G.tidePhase ? G.tidePhase.name : '潮', cx, cy);
    ctx.restore();
  }

  /* 声呐台四角 bracket：细线不遮画面，只立起仪表的框 */
  function drawFrameTicks(ctx, G, p) {
    if (!p) return;
    var c = rgba(p.wave, 0.42), L = 22, m = 12;
    ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(m, m + L); ctx.lineTo(m, m); ctx.lineTo(m + L, m);
    ctx.moveTo(VIEW_W - m - L, m); ctx.lineTo(VIEW_W - m, m); ctx.lineTo(VIEW_W - m, m + L);
    ctx.moveTo(m, VIEW_H - m - L); ctx.lineTo(m, VIEW_H - m); ctx.lineTo(m + L, VIEW_H - m);
    ctx.moveTo(VIEW_W - m - L, VIEW_H - m); ctx.lineTo(VIEW_W - m, VIEW_H - m); ctx.lineTo(VIEW_W - m, VIEW_H - m - L);
    ctx.stroke(); ctx.restore();
  }

  function drawJoystick(ctx, joy, p) {
    var c = p ? p.wave : '#96DCED';
    ctx.strokeStyle = rgba(c, 0.35); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(joy.anchorX, joy.anchorY, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = rgba(c, 0.35);
    ctx.beginPath(); ctx.arc(joy.knobX, joy.knobY, 15, 0, Math.PI * 2); ctx.fill();
  }

  function drawMinimap(R, G, p) {
    var world = G.world;
    if (R.mmWorldW !== world.W) { R.mm.width = world.W; R.mm.height = world.H; R.mmWorldW = world.W; }
    var ctx = R.mmCtx;
    ctx.clearRect(0, 0, world.W, world.H);
    ctx.drawImage(G.sonar.memCanvas, 0, 0);
    for (var i = 0; i < G.cores.length; i++) {
      var c = G.cores[i]; if (c.taken) continue;
      var tc = c.x / T | 0, tr = c.y / T | 0;
      if (!G.sonar.memory[tr * world.W + tc]) continue;
      ctx.fillStyle = p ? p.core : '#FFCF7A';
      ctx.save(); ctx.translate(tc, tr); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-1.6, -1.6, 3.2, 3.2); ctx.restore();
    }
    if (G.hatch && G.hatch.active) {
      ctx.strokeStyle = p ? p.beacon : '#7DFFA8'; ctx.lineWidth = 1;
      ctx.save(); ctx.translate(G.hatch.x / T, G.hatch.y / T);
      ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(3, 0); ctx.lineTo(0, 3); ctx.lineTo(-3, 0);
      ctx.closePath(); ctx.stroke(); ctx.restore();
    }
    /* 声源方位：噪音事件在小地图上留痕 */
    if (G.sonar.noiseLog) for (var q = 0; q < G.sonar.noiseLog.length; q++) {
      var n = G.sonar.noiseLog[q];
      ctx.strokeStyle = rgba(p ? p.wave2 : '#96F6E2', 0.35); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(n.x / T, n.y / T, 3, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = p ? p.player : '#D9F7FF';
    ctx.save(); ctx.translate(G.player.x / T, G.player.y / T); ctx.rotate(G.player.ang);
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-3, -3); ctx.lineTo(-1, 0); ctx.lineTo(-3, 3);
    ctx.closePath(); ctx.fill(); ctx.restore();
    /* 声纹碑拓印点 */
    if (G.monoliths) for (var mi = 0; mi < G.monoliths.length; mi++) {
      var mm = G.monoliths[mi];
      if (mm.taken || mm.revealed < 0.3) continue;
      ctx.strokeStyle = rgba(p ? p.wave2 : '#96F6E2', 0.8); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(mm.x / T, mm.y / T, 2.4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  window.Renderer = { create: create, render: render };
})();
