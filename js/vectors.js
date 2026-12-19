/* ============================================================
 * 矢量层 - AOSP17 landroid 官方路径 + 深渊声呐几何
 * 真源：packages/EasterEgg/.../landroid/Assets.kt（spaceshipPath / spaceshipLegs）
 *       core/res/res/drawable-nodpi/platlogo.xml（17 颗星场菱形语义）
 * 本层只做矢量重绘与几何组合，不引入图片、不引入渐变、不引入依赖。
 * ============================================================ */
(function () {
  'use strict';

  var TRUE_PATHS = {
    spaceship: "M11.853 0 C11.853 -4.418 8.374 -8 4.083 -8 L-5.5 -8 C-6.328 -8 -7 -7.328 -7 -6.5 C-7 -5.672 -6.328 -5 -5.5 -5 L-2.917 -5 C-1.26 -5 0.083 -3.657 0.083 -2 L0.083 2 C0.083 3.657 -1.26 5 -2.917 5 L-5.5 5 C-6.328 5 -7 5.672 -7 6.5 C-7 7.328 -6.328 8 -5.5 8 L4.083 8 C8.374 8 11.853 4.418 11.853 0 Z",
    spaceshipLegs: "M-7 -6.5 l-3.5 0 l-1 -2 l 0 4 l 1 -2 Z M-7 6.5 l-3.5 0 l-1 -2 l 0 4 l 1 -2 Z"
  };

  /* 盲眼掠食者：流线型头 + 无眼窝 + 侧鳍 + 分叉尾（纯几何路径） */
  var BLIND_PREDATOR = 'M0 -18 C9 -18 16 -10 17 0 C16 8 10 15 2 18 L-2 13 L-9 17 L-7 9 L-14 6 L-9 1 L-14 -5 L-7 -9 L-2 -14 Z';
  var CORE_GLYPH = 'M0 -12 L8.5 -8.5 L12 0 L8.5 8.5 L0 12 L-8.5 8.5 L-12 0 L-8.5 -8.5 Z M0 -5 L4 0 L0 5 L-4 0 Z';
  var BEACON_GLYPH = 'M0 -14 L10 0 L0 14 L-10 0 Z M0 -6 L4 0 L0 6 L-4 0 Z';
  var DECOY_GLYPH = 'M0 -10 L6 -3 L11 -6 L8 2 L12 8 L3 6 L-2 12 L-4 4 L-12 2 L-5 -3 L-6 -9 Z';
  var DIAMOND = 'M0 -6 L6 0 L0 6 L-6 0 Z';

  /* R4 矢量字形：统一 24×24 域，纯描边，可缩放不失真 */
  var HUD_GLYPHS = {
    depth:    'M12 3 L12 21 M8 7 L12 3 L16 7 M8 17 L12 21 L16 17',
    hull:     'M12 3 L20 8 L20 16 L12 21 L4 16 L4 8 Z M12 3 L12 21',
    core:     'M12 3 L19 7.5 L19 16.5 L12 21 L5 16.5 L5 7.5 Z M12 8.5 L15 12 L12 15.5 L9 12 Z',
    energy:   'M2 14 Q5 9 8 14 T14 14 T20 14 M2 18 Q5 13 8 18 T14 18 T20 18',
    oxygen:   'M12 3 A7 7 0 0 1 19 10 A7 7 0 0 1 12 17 A7 7 0 0 1 5 10 A7 7 0 0 1 12 3 Z M12 10 L16 7',
    biome:    'M3 17 Q7 11 11 17 T19 17 M3 12 Q7 6 11 12 T19 12 M12 3 L12 20',
    objective:'M12 2 L12 6 M12 18 L12 22 M2 12 L6 12 M18 12 L22 12 M12 8 A4 4 0 1 0 12 16 A4 4 0 1 0 12 8',
    tide:     'M3 13 Q7 9 11 13 T19 13 M3 17 Q7 13 11 17 T19 17 M12 3 A9 9 0 0 1 21 12',
    breath:   'M12 5 A7 7 0 0 1 19 12 M12 9 A3 3 0 0 1 15 12 M5 12 A7 7 0 0 0 12 19 M9 12 A3 3 0 0 0 12 15',
    monolith: 'M12 2 L20 7 L20 17 L12 22 L4 17 L4 7 Z M8 9 Q12 6 16 9 M8 13 Q12 10 16 13 M8 17 Q12 14 16 17',
    battery:  'M7 4 L17 4 L17 20 L7 20 Z M10 2 L14 2 M9 9 L15 9 M9 14 L15 14',
    bearing:  'M12 12 L21 4 M12 12 L20 20 M12 12 L3 16 M12 9 A3 3 0 1 0 12 15 A3 3 0 1 0 12 9',
    sonar:    'M12 4 A8 8 0 0 1 20 12 M12 8 A4 4 0 0 1 16 12 M12 11 A1 1 0 0 1 13 12',
    beam:     'M3 12 L20 5 L20 19 Z M8 12 L17 9',
    low:      'M3 12 A9 9 0 0 1 21 12 M7 12 A5 5 0 0 1 17 12 M11 12 A1 1 0 0 1 13 12',
    passive:  'M5 12 A7 7 0 0 1 19 12 M9 12 A3 3 0 0 1 15 12 M12 12 L12 12',
    decoy:    'M12 2 L14 8 L21 7 L16 12 L20 19 L12 16 L5 20 L8 12 L3 7 L10 8 Z',
    beacon:   'M12 2 L20 12 L12 22 L4 12 Z M12 8 L15 12 L12 16 L9 12 Z',
    predator: 'M3 12 Q9 4 21 12 Q9 20 3 12 Z M7 10 L11 10 M7 14 L11 14',
    compass:  'M12 2 A10 10 0 1 0 12 22 A10 10 0 1 0 12 2 M12 6 L15 12 L12 18 L9 12 Z',
    echo:     'M12 12 A5 5 0 0 1 17 17 M12 12 A9 9 0 0 1 21 21 M12 12 A1 1 0 0 1 13 13'
  };

  var PATHS = {
    spaceship: TRUE_PATHS.spaceship,
    spaceshipLegs: TRUE_PATHS.spaceshipLegs,
    predator: BLIND_PREDATOR,
    core: CORE_GLYPH,
    beacon: BEACON_GLYPH,
    decoy: DECOY_GLYPH,
    diamond: DIAMOND
  };

  var cache = {};
  function path(key) {
    if (!cache[key]) cache[key] = new Path2D(PATHS[key] || PATHS.diamond);
    return cache[key];
  }
  function hasPath2D() { return typeof Path2D !== 'undefined'; }

  /* 用官方路径在 ctx 当前变换下画潜航器（坐标域约 -11..12） */
  function drawShip(ctx, scale, color, rim) {
    ctx.save(); ctx.scale(scale, scale);
    ctx.fillStyle = color; ctx.strokeStyle = rim; ctx.lineWidth = 1.2 / scale;
    if (hasPath2D()) { ctx.fill(path('spaceship')); ctx.stroke(path('spaceship')); ctx.fill(path('spaceshipLegs')); }
    else { ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  function drawGlyph(ctx, key, scale, color, rim) {
    ctx.save(); ctx.scale(scale, scale);
    ctx.fillStyle = color; ctx.strokeStyle = rim || color; ctx.lineWidth = 1.1 / scale;
    if (hasPath2D()) { ctx.fill(path(key)); if (rim) ctx.stroke(path(key)); }
    else { ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  /* 17 颗星场菱形（platlogo.xml starfield 语义：均匀分布在环带） */
  function starPoints(cx, cy, inner, outer, n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / n;
      var r = inner + (i % 3) * (outer - inner) / 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2 + (i % 4)]);
    }
    return pts;
  }

  /* 主视觉徽章：声波同心环 + 官方飞船 + 盲眼掠食者 + 17 星场
   * 纯色分层、无渐变，一眼即读出“用声音看见黑暗”。 */
  function emblemSVG(c) {
    c = c || {};
    var bg = c.bg || '#04070d', wave = c.wave || '#5ACCBE', wave2 = c.wave2 || '#96F6E2',
        ship = c.ship || '#D9F7FF', danger = c.danger || '#FF6B7D',
        star = c.star || '#8FA6C8', amber = c.amber || '#FFD08A';
    var rings = '';
    var radii = [76, 116, 156, 196, 232];
    for (var i = 0; i < radii.length; i++) {
      rings += '<circle cx="200" cy="200" r="' + radii[i] + '" fill="none" stroke="' + (i % 2 ? wave : wave2) +
        '" stroke-width="' + (i === 0 ? 2.4 : 1.5) + '" opacity="' + (0.72 - i * 0.11).toFixed(2) + '"/>';
    }
    var stars = starPoints(200, 200, 210, 244, 17).map(function (p) {
      return '<path d="M' + p[0].toFixed(1) + ' ' + (p[1] - p[2]).toFixed(1) +
             ' L' + (p[0] + p[2] * 0.6).toFixed(1) + ' ' + p[1].toFixed(1) +
             ' L' + p[0].toFixed(1) + ' ' + (p[1] + p[2]).toFixed(1) +
             ' L' + (p[0] - p[2] * 0.6).toFixed(1) + ' ' + p[1].toFixed(1) +
             ' Z" fill="' + star + '" opacity="0.7"/>';
    }).join('');
    var ticks = '';
    for (var t = 0; t < 24; t++) {
      var a = t * Math.PI * 2 / 24;
      var x1 = 200 + Math.cos(a) * 250, y1 = 200 + Math.sin(a) * 250;
      var x2 = 200 + Math.cos(a) * (t % 6 === 0 ? 262 : 256), y2 = 200 + Math.sin(a) * (t % 6 === 0 ? 262 : 256);
      ticks += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) +
               '" y2="' + y2.toFixed(1) + '" stroke="' + wave + '" stroke-width="' + (t % 6 === 0 ? 2 : 1) + '" opacity="0.5"/>';
    }
    return '<svg viewBox="-60 -60 520 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="深渊回声：声波环中的潜航器与盲眼掠食者">' +
      '<circle cx="200" cy="200" r="248" fill="' + bg + '"/>' +
      ticks + stars + rings +
      /* 等深线：三条不规则闭合线，纯色描边分层 */
      '<path d="M200 78 C268 82 322 128 326 200 C330 272 276 322 200 326 C124 322 72 270 76 200 C80 130 132 82 200 78 Z" fill="none" stroke="' + wave + '" stroke-width="1" opacity="0.26"/>' +
      '<path d="M200 116 C246 120 288 158 290 200 C292 246 250 288 200 290 C152 288 110 248 112 200 C114 156 154 120 200 116 Z" fill="none" stroke="' + wave2 + '" stroke-width="1" opacity="0.20"/>' +
      '<path d="M200 150 C228 152 252 174 253 200 C254 228 230 250 200 251 C172 250 148 228 149 200 C150 174 174 152 200 150 Z" fill="none" stroke="' + wave + '" stroke-width="1" opacity="0.16"/>' +
      /* 声呐扇区：两条射线 + 一道弧，明示「以回声看黑暗」 */
      '<path d="M200 200 L318 96 M200 200 L330 168 M200 44 A156 156 0 0 1 330 92" fill="none" stroke="' + wave2 + '" stroke-width="1.2" opacity="0.38"/>' +
      /* 深度刻度：沿外环的短刻线（path，不改变 line 计数） */
      '<path d="M200 12 L200 20 M200 380 L200 388 M12 200 L20 200 M380 200 L388 200 M334 66 L340 60 M66 334 L60 340 M334 334 L340 340 M66 66 L60 60" fill="none" stroke="' + wave + '" stroke-width="2" opacity="0.55"/>' +
      /* 声纹碑：环带内一枚小六边碑，与游戏内探索点同一字形 */
      '<g transform="translate(112,128) scale(1.35)"><path d="M0 -10 L9 -5 L9 5 L0 10 L-9 5 L-9 -5 Z M-5 -3 Q0 -6 5 -3 M-5 1 Q0 -2 5 1 M-5 5 Q0 2 5 5" fill="none" stroke="' + amber + '" stroke-width="1.1" opacity="0.8"/></g>' +
      '<circle cx="200" cy="200" r="8" fill="none" stroke="' + wave2 + '" stroke-width="1.2" opacity="0.5"/>' +
      '<circle cx="200" cy="200" r="34" fill="none" stroke="' + wave + '" stroke-width="1" opacity="0.22"/>' +
      /* 声波扫过的一段弧：echo 显形语义 */
      '<path d="M200 44 A156 156 0 0 1 356 200" fill="none" stroke="' + wave2 + '" stroke-width="7" opacity="0.85" stroke-linecap="round"/>' +
      '<path d="M200 84 A116 116 0 0 0 84 200" fill="none" stroke="' + wave + '" stroke-width="4" opacity="0.6" stroke-linecap="round"/>' +
      /* 盲眼掠食者：右下方从环外探入 */
      '<g transform="translate(288,252) rotate(148) scale(1.55)">' +
        '<path d="' + BLIND_PREDATOR + '" fill="' + danger + '" opacity="0.92"/>' +
        '<path d="M-3 -6 L3 -6 M-3 0 L3 0 M-3 6 L3 6" stroke="' + bg + '" stroke-width="1.6" opacity="0.55"/>' +
      '</g>' +
      /* 官方 landroid 飞船：中央偏左 */
      '<g transform="translate(178,186) rotate(-24) scale(2.45)">' +
        '<path d="' + TRUE_PATHS.spaceship + '" fill="' + ship + '"/>' +
        '<path d="' + TRUE_PATHS.spaceshipLegs + '" fill="' + ship + '" opacity="0.8"/>' +
        '<path d="' + TRUE_PATHS.spaceship + '" fill="none" stroke="' + bg + '" stroke-width="0.7" opacity="0.6"/>' +
      '</g>' +
      /* 三枚能量核心 */
      '<g transform="translate(126,280) scale(0.9)"><path d="' + CORE_GLYPH + '" fill="' + amber + '"/></g>' +
      '<g transform="translate(150,306) scale(0.6)"><path d="' + CORE_GLYPH + '" fill="' + amber + '" opacity="0.8"/></g>' +
      '<g transform="translate(102,300) scale(0.45)"><path d="' + CORE_GLYPH + '" fill="' + amber + '" opacity="0.6"/></g>' +
      /* 诱饵星芒 */
      '<g transform="translate(258,116) scale(0.85)"><path d="' + DECOY_GLYPH + '" fill="' + wave2 + '" opacity="0.9"/></g>' +
      '</svg>';
  }

  function iconSVG(name, color, size) {
    var s = size || 20, c = color || '#96F6E2';
    var d = { sonar: 'M10 2 A8 8 0 0 1 18 10 M10 5 A5 5 0 0 1 15 10 M10 8 A2 2 0 0 1 12 10',
              beam: 'M3 10 L17 4 L17 16 Z',
              low: 'M2 10 A8 8 0 0 1 18 10 M6 10 A4 4 0 0 1 14 10',
              passive: 'M4 10 A6 6 0 0 1 16 10 M10 10 L10 10',
              decoy: 'M10 1 L12 7 L18 6 L13 11 L17 17 L10 14 L4 18 L6 11 L2 7 L8 8 Z',
              core: CORE_GLYPH, beacon: BEACON_GLYPH, predator: BLIND_PREDATOR,
              heart: 'M10 17 L3 10 A4 4 0 0 1 10 6 A4 4 0 0 1 17 10 Z',
              tide: 'M3 13 Q7 9 11 13 T17 13 M3 17 Q7 13 11 17 T17 17',
              monolith: 'M10 2 L17 6 L17 14 L10 18 L3 14 L3 6 Z M6 8 Q10 6 14 8',
              battery: 'M6 3 L14 3 L14 17 L6 17 Z M8 1 L12 1',
              breath: 'M10 4 A6 6 0 0 1 16 10 M10 7 A3 3 0 0 1 13 10' }[name] || DIAMOND;
    var vb = ['core','beacon','predator'].indexOf(name) >= 0 ? '-20 -20 40 40' : '0 0 20 20';
    return '<svg width="' + s + '" height="' + s + '" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  /* DOM 矢量字形：24×24 域、纯描边、无渐变；替代字符 glyph 与 CSS 圆点 */
  function hudSVG(name, color, size, sw) {
    var d = HUD_GLYPHS[name] || HUD_GLYPHS.echo;
    var s = size || 20, c = color || 'currentColor', w = sw || 1.5;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s +
      '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w +
      '" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  /* 潮汐相位环：外环 + 四相刻度 + 当前相位扇形指针（由 main.js 每帧写入） */
  function phaseRingSVG(color, dim, size) {
    var s = size || 40, c = color || '#96F6E2', d = dim || '#3A4848';
    var ticks = '';
    for (var i = 0; i < 16; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 8;
      var x1 = 22 + Math.cos(a) * 16, y1 = 22 + Math.sin(a) * 16;
      var x2 = 22 + Math.cos(a) * (i % 4 === 0 ? 20 : 18.5), y2 = 22 + Math.sin(a) * (i % 4 === 0 ? 20 : 18.5);
      ticks += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) +
        '" y2="' + y2.toFixed(1) + '" stroke="' + d + '" stroke-width="' + (i % 4 === 0 ? 1.6 : 1) + '"/>';
    }
    return '<svg id="tide-ring" viewBox="0 0 44 44" width="' + s + '" height="' + s +
      '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<circle cx="22" cy="22" r="14" fill="none" stroke="' + d + '" stroke-width="1"/>' + ticks +
      '<path id="tide-arc" d="" fill="none" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<line id="tide-hand" x1="22" y1="22" x2="22" y2="6" stroke="' + c + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="22" cy="22" r="2.2" fill="' + c + '"/></svg>';
  }

  window.Vectors = {
    PATHS: PATHS, TRUE_PATHS: TRUE_PATHS, HUD_GLYPHS: HUD_GLYPHS, path: path,
    drawShip: drawShip, drawGlyph: drawGlyph,
    emblemSVG: emblemSVG, iconSVG: iconSVG, hudSVG: hudSVG,
    phaseRingSVG: phaseRingSVG, starPoints: starPoints
  };
})();
