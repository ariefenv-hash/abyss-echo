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
    return '<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="深渊回声：声波环中的潜航器与盲眼掠食者">' +
      '<circle cx="200" cy="200" r="248" fill="' + bg + '"/>' +
      ticks + stars + rings +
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
              heart: 'M10 17 L3 10 A4 4 0 0 1 10 6 A4 4 0 0 1 17 10 Z' }[name] || DIAMOND;
    var vb = ['core','beacon','predator'].indexOf(name) >= 0 ? '-20 -20 40 40' : '0 0 20 20';
    return '<svg width="' + s + '" height="' + s + '" viewBox="' + vb + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  window.Vectors = {
    PATHS: PATHS, TRUE_PATHS: TRUE_PATHS, path: path,
    drawShip: drawShip, drawGlyph: drawGlyph,
    emblemSVG: emblemSVG, iconSVG: iconSVG, starPoints: starPoints
  };
})();
