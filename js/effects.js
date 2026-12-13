/* ============================================================
 * 特效 - 荧光微粒 / 气泡 / 火花 / 飘字 / 诱饵星芒
 * 随机走 window.AE.fx 子流；颜色取自 AETheme.palette()。坐标为世界像素坐标。
 * ============================================================ */
(function () {
  'use strict';
  var U = window.Util, parts = [], texts = [], MAX = 320;
  function F() { return (window.AE && window.AE.fx) || { rand: U.rand, int: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); } }; }
  function P() { return window.AETheme ? window.AETheme.palette() : null; }
  function add(p) { if (parts.length >= MAX) parts.shift(); parts.push(p); }

  function bubble(x, y, size) {
    add({ kind: 'bubble', x: x, y: y, vx: F().rand(-6, 6), vy: F().rand(-26, -14),
      life: F().rand(1.4, 2.6), t: 0, size: size || F().rand(1.5, 3.2) });
  }
  function snow(x, y) {
    add({ kind: 'snow', x: x, y: y, vx: F().rand(-4, 4), vy: F().rand(2, 7),
      life: F().rand(5, 8), t: 0, size: F().rand(0.8, 1.8) });
  }
  function glint(x, y) {
    add({ kind: 'glint', x: x, y: y, vx: F().rand(-8, 8), vy: F().rand(-8, 8),
      life: F().rand(0.6, 1.1), t: 0, size: F().rand(1.6, 3) });
  }
  function burst(x, y, rgb, count, power) {
    power = power || 1;
    for (var i = 0; i < count; i++) {
      var ang = F().rand(0, Math.PI * 2), spd = F().rand(50, 170) * power;
      add({ kind: 'spark', x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life: F().rand(0.4, 0.9), t: 0, size: F().rand(1.6, 3.4), rgb: rgb });
    }
  }
  /* 诱饵：落地前收缩的星芒环 */
  function decoy(x, y) {
    add({ kind: 'decoy', x: x, y: y, vx: 0, vy: 0, life: 0.9, t: 0, size: 16 });
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      add({ kind: 'spark', x: x, y: y, vx: Math.cos(a) * 42, vy: Math.sin(a) * 42,
        life: 0.6, t: 0, size: 2, rgb: [150, 246, 226] });
    }
  }
  function addText(x, y, str, rgb, size) {
    texts.push({ x: x, y: y, str: str, rgb: rgb || [220, 245, 255], size: size || 14, t: 0, life: 1.0 });
    if (texts.length > 20) texts.shift();
  }

  function update(dtSec) {
    var i, p;
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i]; p.t += dtSec;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      p.x += p.vx * dtSec; p.y += p.vy * dtSec;
      if (p.kind === 'bubble') p.vy -= 6 * dtSec;
      if (p.kind === 'spark') { p.vx *= 0.96; p.vy *= 0.96; }
    }
    for (i = texts.length - 1; i >= 0; i--) { p = texts[i]; p.t += dtSec; if (p.t >= p.life) texts.splice(i, 1); }
  }

  function draw(ctx, cam, pal) {
    var i, p, a, P0 = pal || P();
    var wave = P0 ? P0.wave : '#96F6E2';
    for (i = 0; i < parts.length; i++) {
      p = parts[i]; a = 1 - p.t / p.life;
      if (p.x < cam.x - 30 || p.x > cam.x + window.CFG.VIEW_W + 30 ||
          p.y < cam.y - 30 || p.y > cam.y + window.CFG.VIEW_H + 30) continue;
      if (p.kind === 'bubble') {
        ctx.globalAlpha = a * 0.5; ctx.strokeStyle = 'rgba(190, 230, 245, 0.9)';
        ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'snow') {
        ctx.globalAlpha = a * 0.32; ctx.fillStyle = 'rgb(150, 190, 205)'; ctx.fillRect(p.x, p.y, p.size, p.size);
      } else if (p.kind === 'glint') {
        ctx.globalAlpha = a * 0.85; ctx.fillStyle = wave; ctx.fillRect(p.x, p.y, p.size, p.size);
      } else if (p.kind === 'decoy') {
        ctx.globalAlpha = a * 0.9; ctx.strokeStyle = wave; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - p.t / p.life) + 4, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fillStyle = wave; ctx.fill();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = 'rgb(' + p.rgb[0] + ',' + p.rgb[1] + ',' + p.rgb[2] + ')';
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'center';
    for (i = 0; i < texts.length; i++) {
      p = texts[i]; a = 1 - p.t / p.life;
      ctx.globalAlpha = a;
      ctx.font = 'bold ' + p.size + 'px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = 'rgb(' + p.rgb[0] + ',' + p.rgb[1] + ',' + p.rgb[2] + ')';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 5;
      ctx.fillText(p.str, p.x, p.y - p.t * 30);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
  function clearAll() { parts.length = 0; texts.length = 0; }

  window.FX = { bubble: bubble, snow: snow, glint: glint, burst: burst, decoy: decoy,
    addText: addText, update: update, draw: draw, clearAll: clearAll };
})();
