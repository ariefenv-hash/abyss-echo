/* ============================================================
 * 存档 / 分享码 / 每日挑战
 * 存档码：版本 + seed + 深度 + 升级掩码 + 最佳 + FNV 校验 → base64url
 * localStorage 失败一律降级内存，不报错、不阻断 file:// 直开。
 * ============================================================ */
(function () {
  'use strict';
  var U = window.Util, RNG = window.RNG;
  var mem = {};
  function get(k) { try { return window.localStorage.getItem(k); } catch (e) { return mem[k] || null; } }
  function set(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }

  function b64url(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = [];
    for (var i = 0; i < bin.length; i++) out.push(bin.charCodeAt(i));
    return out;
  }

  /* 17 字节：ver(1) seed(4) level(2) hearts(1) upgrades(4) best(2) flags(1) fnv(2) */
  function encode(state) {
    var seed = state.seed >>> 0, lvl = U.clamp(state.level | 0, 0, 65535);
    var best = U.clamp(state.best | 0, 0, 65535);
    var mask = state.upgradeMask >>> 0;
    var b = [1, (seed >>> 24) & 255, (seed >>> 16) & 255, (seed >>> 8) & 255, seed & 255,
             (lvl >>> 8) & 255, lvl & 255, U.clamp(state.hearts | 0, 0, 255),
             (mask >>> 24) & 255, (mask >>> 16) & 255, (mask >>> 8) & 255, mask & 255,
             (best >>> 8) & 255, best & 255, state.flags | 0];
    var h = RNG.fnv1a(b.join(','));
    b.push((h >>> 8) & 255, h & 255);
    return b64url(b);
  }
  function decode(code) {
    try {
      var b = unb64url(String(code).trim());
      if (b.length !== 17 || b[0] !== 1) return null;
      var h = RNG.fnv1a(b.slice(0, 15).join(','));
      if (((h >>> 8) & 255) !== b[15] || (h & 255) !== b[16]) return null;
      return {
        seed: ((b[1] << 24) | (b[2] << 16) | (b[3] << 8) | b[4]) >>> 0,
        level: (b[5] << 8) | b[6], hearts: b[7],
        upgradeMask: ((b[8] << 24) | (b[9] << 16) | (b[10] << 8) | b[11]) >>> 0,
        best: (b[12] << 8) | b[13], flags: b[14]
      };
    } catch (e) { return null; }
  }

  function bestDepth() { return parseInt(get('abyss.best') || '0', 10) || 0; }
  function saveBest(v) { if (v > bestDepth()) set('abyss.best', String(v)); }
  function saveRun(state) { set('abyss.run', encode(state)); }
  function loadRun() { return decode(get('abyss.run')); }
  function clearRun() { set('abyss.run', ''); }

  function todayKey() {
    var t = new Date();
    return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  }
  function daily() {
    return { key: todayKey(), seed: RNG.dailySeed(), no: RNG.dailySeed() % 9000 + 1000 };
  }

  window.Save = {
    encode: encode, decode: decode,
    bestDepth: bestDepth, saveBest: saveBest,
    saveRun: saveRun, loadRun: loadRun, clearRun: clearRun,
    daily: daily
  };
})();
