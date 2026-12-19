/* ============================================================
 * 音效引擎 - 全部 WebAudio 实时合成，主线程排程（file:// 下不用 AudioWorklet）
 * 双总线 + 限幅 + 代码生成 IR 混响 + StereoPanner 空间化。
 * emit() 是唯一发声出口：audible(玩家听感) 与 aiRadius(AI 听觉) 分离。
 * ============================================================ */
(function () {
  'use strict';

  var ctx = null, muted = false, droneOn = false, pingBus = null, master = null, verb = null, seaLP = null;
  try { muted = window.localStorage.getItem('abyss.muted') === '1'; } catch (e) {}

  function ensure() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.85;
      var limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10; limiter.ratio.value = 12; limiter.attack.value = 0.003;
      /* 潮汐低通：满潮清亮、枯潮沉闷，让声音与海的节律同源 */
      seaLP = ctx.createBiquadFilter(); seaLP.type = 'lowpass'; seaLP.frequency.value = 2600;
      seaLP.Q.value = 0.4;
      master.connect(seaLP); seaLP.connect(limiter); limiter.connect(ctx.destination);

      /* 代码生成双声道衰减噪声 IR（无外部文件） */
      verb = ctx.createConvolver();
      var len = Math.floor(ctx.sampleRate * 1.1), buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      verb.buffer = buf;
      var verbGain = ctx.createGain(); verbGain.gain.value = 0.32;
      verb.connect(verbGain); verbGain.connect(master);

      pingBus = ctx.createGain(); pingBus.gain.value = 1;
      var delay = ctx.createDelay(1.2); delay.delayTime.value = 0.26;
      var fb = ctx.createGain(); fb.gain.value = 0.34;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      pingBus.connect(master); pingBus.connect(delay);
      delay.connect(lp); lp.connect(fb); fb.connect(delay);
      pingBus.connect(verb);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function panner(pan) {
    var c = ensure(); if (!c) return c.destination;
    if (!c.createStereoPanner) return master;
    var p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan || 0));
    p.connect(master);
    return p;
  }

  function tone(freq, dur, opts) {
    var c = ensure(); if (!c || muted) return;
    opts = opts || {};
    var t0 = c.currentTime + (opts.delay || 0);
    var osc = c.createOscillator(), g = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(1, freq), t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.slideTo), t0 + dur);
    var vol = opts.vol == null ? 0.14 : opts.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    var dest = opts.bus || panner(opts.pan);
    osc.connect(g); g.connect(dest);
    if (opts.echo) g.connect(pingBus);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, opts) {
    var c = ensure(); if (!c || muted) return;
    opts = opts || {};
    var t0 = c.currentTime + (opts.delay || 0);
    var len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = opts.type || 'lowpass';
    f.frequency.setValueAtTime(opts.freq || 900, t0);
    if (opts.slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), t0 + dur);
    var g = c.createGain(), vol = opts.vol == null ? 0.1 : opts.vol;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(panner(opts.pan));
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  function startDrone() {
    var c = ensure(); if (!c || droneOn) return;
    droneOn = true;
    var g = c.createGain(); g.gain.value = 0.05;
    var o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = 'sine'; o1.frequency.value = 52;
    o2.type = 'sine'; o2.frequency.value = 52.7;
    o1.connect(g); o2.connect(g); g.connect(master);
    o1.start(); o2.start();
    var len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 210;
    var ng = c.createGain(); ng.gain.value = 0.028;
    src.connect(f); f.connect(ng); ng.connect(master);
    src.start();
  }

  /* 统一发声分派：spec.id 决定音色，audible 决定响度，pan 决定方位 */
  function emit(kind, o) {
    o = o || {};
    var a = o.audible == null ? 0.6 : o.audible, pan = o.pan || 0;
    var spec = o.spec || {}, id = spec.id || '';
    if (a <= 0 || muted) return;
    if (kind === 'ping') {
      if (id === 'low') {
        tone(180, 0.9, { slideTo: 62, vol: 0.16 * a, bus: pingBus, pan: pan });
        noise(0.5, { freq: 420, slideTo: 90, vol: 0.07 * a, pan: pan });
      } else if (id === 'beam') {
        tone(1480, 0.22, { slideTo: 1120, vol: 0.12 * a, bus: pingBus, pan: pan });
        tone(2960, 0.1, { slideTo: 2200, vol: 0.035 * a, pan: pan });
      } else {
        tone(920, 0.5, { slideTo: 430, vol: 0.17 * a, bus: pingBus, pan: pan });
        tone(1840, 0.18, { slideTo: 900, vol: 0.05 * a, bus: pingBus, pan: pan });
      }
    } else if (kind === 'step') {
      tone(150, 0.09, { slideTo: 72, vol: 0.05 * a, pan: pan });
    } else if (kind === 'decoy') {
      tone(420, 0.08, { slideTo: 190, vol: 0.13 * a, pan: pan });
      tone(760, 0.18, { slideTo: 300, vol: 0.12 * a, delay: 0.12, bus: pingBus, pan: pan });
      noise(0.2, { freq: 1400, slideTo: 300, vol: 0.06 * a, pan: pan });
    } else if (kind === 'beacon') {
      tone(660, 0.3, { type: 'triangle', vol: 0.07 * a, pan: pan });
    } else if (kind === 'leviathan') {
      tone(46, 1.6, { slideTo: 30, vol: 0.22 * a, bus: pingBus, pan: pan });
      noise(1.1, { freq: 300, slideTo: 70, vol: 0.11 * a, pan: pan });
      tone(3000, 0.09, { slideTo: 1400, vol: 0.05 * a, delay: 0.22, bus: pingBus, pan: pan });
    }
  }

  window.AudioFX = {
    unlock: function () { ensure(); startDrone(); },
    isMuted: function () { return muted; },
    toggle: function () {
      muted = !muted;
      try { window.localStorage.setItem('abyss.muted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    },
    setVolume: function (v) { var c = ensure(); if (c && master) master.gain.value = Math.max(0, Math.min(1, v)); },
    /* 由主循环按潮汐相位调用：0.85（枯潮）→ 1.20（满潮） */
    tide: function (v) {
      if (!seaLP || !ctx) return;
      var f = 1200 + (Math.max(0.85, Math.min(1.2, v)) - 0.85) / 0.35 * 2600;
      seaLP.frequency.setTargetAtTime(f, ctx.currentTime, 0.25);
    },
    suspend: function () { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume: function () { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    emit: emit,
    ping: function () { emit('ping', { audible: 0.85 }); },
    step: function () { emit('step', { audible: 0.22 }); },
    heartbeat: function (intensity) {
      var v = 0.05 + intensity * 0.13;
      tone(66, 0.1, { slideTo: 40, vol: v });
      tone(58, 0.12, { slideTo: 36, vol: v * 0.8, delay: 0.15 });
    },
    screech: function () {
      tone(660, 0.34, { type: 'sawtooth', slideTo: 150, vol: 0.15 });
      noise(0.22, { type: 'highpass', freq: 900, vol: 0.09 });
      tone(180, 0.3, { type: 'square', slideTo: 60, vol: 0.1, delay: 0.05 });
      /* 双层怪物音：次低频恐惧层 + 3kHz 可定位瞬态 */
      tone(44, 0.6, { slideTo: 30, vol: 0.1, bus: verb });
      tone(3000, 0.05, { slideTo: 1800, vol: 0.05, delay: 0.02 });
    },
    chime: function () {
      var seq = [660, 880, 1320];
      for (var i = 0; i < seq.length; i++) tone(seq[i], 0.26, { type: 'triangle', delay: i * 0.075, vol: 0.11 });
    },
    hatch: function () {
      tone(392, 0.3, { type: 'square', vol: 0.07 });
      tone(523, 0.5, { type: 'square', vol: 0.08, delay: 0.18 });
      tone(1046, 0.4, { type: 'sine', vol: 0.06, delay: 0.4 });
    },
    dive: function () { noise(1.3, { freq: 1900, slideTo: 110, vol: 0.12 }); tone(44, 1.2, { slideTo: 58, vol: 0.12 }); },
    over: function () { tone(220, 1.6, { slideTo: 52, vol: 0.14 }); noise(1.8, { freq: 400, slideTo: 60, vol: 0.1 }); }
  };
})();
