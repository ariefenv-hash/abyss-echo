/* ============================================================
 * 入口 - 输入（键盘 + 触屏摇杆）/ HUD / 弹层 / 升级 / 固定步长主循环
 * ============================================================ */
(function () {
  'use strict';
  var CFG = window.CFG, U = window.Util, SPECS = window.SPECS, V = window.Vectors;

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('game'), minimap = $('minimap');
  var overlay = $('overlay'), overlayContent = $('overlay-content');
  var upgradeLayer = $('upgrade-layer'), upgradeCards = $('upgrade-cards');
  var R = window.Renderer.create(canvas, minimap);

  var indCanvas = $('indicator');
  var indCtx = indCanvas.getContext('2d');
  var indDpr = Math.min(2, window.devicePixelRatio || 1);
  indCanvas.width = Math.round(48 * indDpr); indCanvas.height = Math.round(48 * indDpr);
  var indicator = window.Shapes.createIndicator();

  var G = window.Game.create({
    onOver: function () { showGameOver(); },
    onDive: function (depth) { showDive(depth); },
    onLevelText: function (depth, biome, objective) { levelText(depth, biome, objective); },
    onUpgrade: function (offer) { showUpgrade(offer); },
    onHurt: function () { flashHud(); }
  });

  var input = { x: 0, y: 0, keys: {}, gait: 'walk', breath: false, upgradeFin: false,
    joy: { active: false, anchorX: 0, anchorY: 0, knobX: 0, knobY: 0, x: 0, y: 0 } };

  function syncKeys() {
    var k = input.keys;
    input.x = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    input.y = (k.down ? 1 : 0) - (k.up ? 1 : 0);
    if (input.joy.active) {
      input.x = U.clamp(input.x + input.joy.x, -1, 1);
      input.y = U.clamp(input.y + input.joy.y, -1, 1);
    }
    input.upgradeFin = !!G.upgrades.fin;
  }

  /* ---------- 主题联动 ---------- */
  function refreshEmblem(p) {
    $('emblem').innerHTML = V.emblemSVG({
      bg: p.bg, wave: p.wave, wave2: p.wave2,
      ship: p.player, danger: p.predator, star: p.muted, amber: p.core
    });
    document.querySelector('meta[name=theme-color]').content = p.bg;
  }
  function linkTheme() {
    if (!window.AETheme) return;
    refreshEmblem(window.AETheme.palette());
    window.AETheme.onChange(refreshEmblem);
  }
  if (window.AETheme) linkTheme();
  else document.addEventListener('DOMContentLoaded', linkTheme);

  /* ---------- 波型 Tabs ---------- */
  function buildTabs() {
    var box = $('sonar-tabs'); box.innerHTML = '';
    SPECS.SONAR_SPECS.forEach(function (s) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ae-tab';
      b.dataset.sonar = s.id; b.setAttribute('role', 'tab');
      b.setAttribute('aria-label', '声呐波型 ' + s.name); b.title = s.hint;
      var wi = { pulse: 'sonar', beam: 'beam', low: 'low', passive: 'passive' }[s.id] || 'echo';
      b.innerHTML = '<span class="glyph">' + V.hudSVG(wi, 'currentColor', 16, 1.6) + '</span>' +
        s.name + '<span class="key">' + s.key + '</span>';
      b.addEventListener('click', function () { selectSonar(s.id); });
      box.appendChild(b);
    });
    syncTabs();
  }
  function selectSonar(id) {
    G.sonarSpec = SPECS.sonar(id);
    syncTabs();
    window.Snackbar.show('波型 · ' + G.sonarSpec.name);
  }
  function syncTabs() {
    document.querySelectorAll('[data-sonar]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.sonar === G.sonarSpec.id));
    });
  }
  function setGait(g) {
    input.gait = g;
    document.querySelectorAll('[data-gait]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.gait === g));
    });
  }

  /* ---------- 弹层 ---------- */
  function showOverlay(html) {
    overlayContent.innerHTML = html;
    overlay.classList.remove('hidden'); overlay.classList.remove('trans');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }
  function flashHud() { document.getElementById('hud').style.borderColor = 'var(--ae-error)';
    setTimeout(function () { document.getElementById('hud').style.borderColor = ''; }, 320); }

  function showMenu() {
    var run = window.Save.loadRun();
    var d = window.Save.daily();
    showOverlay([
      '<p class="lead">ABYSS · ECHO</p>',
      '<h2>深渊回声</h2>',
      '<p>深渊无光。唯有发出声呐，借回声短暂勾勒出岩壁的轮廓；然而每一次鸣响，也都在向盲眼掠食者悄然昭示你的所在。</p>',
      '<p class="verse">声音即视觉 · 声音即危险</p>',
      '<div class="ov-actions">',
      '<button class="ae-btn ae-btn-filled" id="ov-start">开始下潜 (Enter)</button>',
      run ? '<button class="ae-btn" id="ov-resume">继续 · ' + (run.level * CFG.DEPTH_PER_LEVEL) + 'm</button>' : '',
      '<button class="ae-btn" id="ov-daily">每日种子 #' + d.no + '</button>',
      '</div>',
      '<p style="margin-top:12px;font-size:10px">1–4 切换波型 · Q 投掷诱饵 · Shift 全速 · Ctrl 潜行静音 · X 屏息 · 集齐核心，点亮信标，改造声呐</p>'
    ].join(''));
    var st = $('ov-start'); if (st) st.onclick = restart;
    var rs = $('ov-resume'); if (rs) rs.onclick = function () { resumeRun(run); };
    var dl = $('ov-daily'); if (dl) dl.onclick = startDaily;
  }
  function showGameOver() {
    var code = currentCode();
    showOverlay([
      '<p class="lead">信号中断</p>', '<h2>回声散尽</h2>',
      '<p>潜抵 ' + (G.level * CFG.DEPTH_PER_LEVEL) + 'm · 历史极深 ' + G.best + 'm</p>',
      '<p>脉冲 ' + G.stats.pings + ' 次 · 诱饵 ' + G.stats.decoys + ' 枚 · 核心 ' + G.stats.cores + ' 枚</p>',
      '<p class="verse">' + (G.biome ? G.biome.verse : '') + '</p>',
      '<div class="ov-actions"><button class="ae-btn ae-btn-filled" id="ov-restart">再次下潜 (Enter)</button>',
      '<button class="ae-btn" id="ov-copy">复制存档码</button></div>',
      '<p style="font-size:10px;margin-top:10px">' + code + '</p>'
    ].join(''));
    $('ov-restart').onclick = restart;
    $('ov-copy').onclick = copyCode;
  }
  function showDive(depth) {
    showOverlay(['<p class="lead">下潜中</p>', '<h2>' + depth + 'm</h2>',
      '<p id="dive-biome">更深处的水层，正在暗中缓缓展开…</p>'].join(''));
    overlay.classList.add('trans');
    setTimeout(function () { if (overlay.classList.contains('trans')) hideOverlay(); }, 900);
  }
  function levelText(depth, biome, objective) {
    window.FX.addText(G.player.x, G.player.y - 46, depth + 'm · ' + biome.name, [150, 246, 226], 16);
    window.Snackbar.show(biome.name + ' · ' + (objective ? objective.name + ' · ' : '') + biome.desc);
  }
  function showPause() {
    showOverlay(['<p class="lead">已暂停</p>', '<h2>万籁暂寂</h2>',
      '<p>声波凝滞，暗潮止息，猎手亦随之屏息凝立。</p>',
      '<div class="ov-actions"><button class="ae-btn ae-btn-filled" id="ov-resume-p">继续 (P)</button></div>'].join(''));
    $('ov-resume-p').onclick = togglePause;
  }

  /* ---------- 三选一升级（AospCard 语义） ---------- */
  function showUpgrade(offer) {
    upgradeCards.innerHTML = '<div class="up-title">回声改造 · 三选一</div>';
    offer.forEach(function (u, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ae-card'; b.dataset.upgrade = u.id;
      var ic = { '听': 'passive', '静': 'breath', '响': 'low', '记': 'monolith', '行': 'hull',
                 '诈': 'decoy', '束': 'beam', '潜': 'oxygen', '护': 'compass' }[u.tag] || 'echo';
      b.innerHTML = '<div class="glyph">' + V.hudSVG(ic, 'currentColor', 26, 1.6) + '</div><div class="name">' + u.name + '</div>' +
        '<div class="desc">' + u.desc + '</div><div class="tag">' + u.tag + '</div>' +
        '<div class="idx">' + (i + 1) + '</div>';
      b.onclick = function () { window.Game.chooseUpgrade(G, u.id); upgradeLayer.hidden = true; };
      upgradeCards.appendChild(b);
    });
    var hint = document.createElement('div'); hint.className = 'up-hint';
    hint.textContent = '键入 1 / 2 / 3 或点选装配 · 凡此改造，只改“你怎么听”';
    upgradeCards.appendChild(hint);
    upgradeLayer.hidden = false;
  }

  /* ---------- 存档码 / 每日种子 / 续玩 ---------- */
  function currentCode() {
    return window.Save.encode({ seed: G.seed, level: G.level, hearts: G.hearts,
      upgradeMask: window.Game.maskOf(G), best: G.best, flags: G.daily ? 1 : 0 });
  }
  function copyCode() {
    var code = currentCode();
    function done() { window.Snackbar.show('存档码已复制'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done, function () { fallbackCopy(code, done); });
    } else fallbackCopy(code, done);
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { window.Snackbar.show(text); }
    document.body.removeChild(ta);
  }
  function startDaily() {
    var d = window.Save.daily();
    window.Game.start(G, { seed: d.seed, daily: true });
    syncTabs(); hideOverlay();
    window.Snackbar.show('每日种子 #' + d.no + ' · 万里同渊');
  }
  function resumeRun(run) {
    window.Game.start(G, { seed: run.seed, level: run.level, upgradeMask: run.upgradeMask, daily: !!(run.flags & 1) });
    G.hearts = run.hearts; syncTabs(); hideOverlay();
    window.Snackbar.show('已重续潜程 · ' + (run.level * CFG.DEPTH_PER_LEVEL) + 'm');
  }
  function restart() {
    window.Game.start(G, { seed: (Math.random() * 0xffffffff) >>> 0 });
    syncTabs(); hideOverlay(); upgradeLayer.hidden = true;
  }
  function togglePause() {
    if (G.state === 'playing') { window.Game.pause(G); showPause(); }
    else if (G.state === 'paused') { window.Game.resume(G); hideOverlay(); }
  }
  function toggleSound() {
    var m = window.AudioFX.toggle();
    $('btn-sound').textContent = '音效: ' + (m ? '关' : '开') + ' (M)';
  }

  /* ---------- 输入 ---------- */
  document.addEventListener('keydown', function (e) {
    var key = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(key) !== -1) e.preventDefault();
    if (key === 'ArrowUp' || key === 'w' || key === 'W') input.keys.up = true;
    else if (key === 'ArrowDown' || key === 's' || key === 'S') input.keys.down = true;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') input.keys.left = true;
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') input.keys.right = true;
    else if (key === ' ') { if (!e.repeat) window.Game.tryPing(G); }
    else if (key === 'q' || key === 'Q') { if (!e.repeat) window.Game.throwDecoy(G); }
    else if (key === 'Shift') setGait('run');
    else if (key === 'Control' || key === 'Alt') setGait('creep');
    else if (key === 'p' || key === 'P') togglePause();
    else if (key === 'm' || key === 'M') toggleSound();
    else if (key === 'x' || key === 'X') input.breath = true;
    else if (key === 'c' || key === 'C') copyCode();
    else if (key === 'i' || key === 'I') { if (window.Archive) window.Archive.toggle(); }
    else if (key === 'Escape') { if (window.Archive) window.Archive.close(); }
    else if (key === 'Enter') { if (G.state === 'menu' || G.state === 'over') restart(); }
    else if ('1234'.indexOf(key) >= 0 && !e.repeat) {
      if (G.state === 'upgrade') {
        var u = G.offer[Number(key) - 1];
        if (u) { window.Game.chooseUpgrade(G, u.id); upgradeLayer.hidden = true; }
      } else selectSonar(SPECS.SONAR_SPECS[Number(key) - 1].id);
    }
    syncKeys();
  });
  document.addEventListener('keyup', function (e) {
    var key = e.key;
    if (key === 'ArrowUp' || key === 'w' || key === 'W') input.keys.up = false;
    else if (key === 'ArrowDown' || key === 's' || key === 'S') input.keys.down = false;
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') input.keys.left = false;
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') input.keys.right = false;
    else if (key === 'Shift' || key === 'Control' || key === 'Alt') setGait('walk');
    else if (key === 'x' || key === 'X') input.breath = false;
    syncKeys();
  });

  function toCanvasXY(ev) {
    var rect = canvas.getBoundingClientRect();
    /* 逻辑坐标域：canvas.width 已乘 DPR，必须用 CFG.VIEW_W/H 换算 */
    return { x: (ev.clientX - rect.left) * (CFG.VIEW_W / Math.max(1, rect.width)),
             y: (ev.clientY - rect.top) * (CFG.VIEW_H / Math.max(1, rect.height)) };
  }
  canvas.addEventListener('pointerdown', function (ev) {
    ev.preventDefault(); window.AudioFX.unlock();
    var pos = toCanvasXY(ev);
    input.joy.active = true;
    input.joy.anchorX = pos.x; input.joy.anchorY = pos.y;
    input.joy.knobX = pos.x; input.joy.knobY = pos.y;
    input.joy.x = 0; input.joy.y = 0;
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
  });
  canvas.addEventListener('pointermove', function (ev) {
    if (!input.joy.active) return;
    var pos = toCanvasXY(ev), dx = pos.x - input.joy.anchorX, dy = pos.y - input.joy.anchorY;
    var len = U.hyp(dx, dy), maxLen = 42;
    if (len > maxLen) { dx = dx / len * maxLen; dy = dy / len * maxLen; }
    input.joy.knobX = input.joy.anchorX + dx; input.joy.knobY = input.joy.anchorY + dy;
    input.joy.x = dx / maxLen; input.joy.y = dy / maxLen;
    syncKeys();
  });
  function joyEnd(ev) {
    if (!input.joy.active) return;
    ev.preventDefault(); input.joy.active = false;
    input.joy.x = 0; input.joy.y = 0; syncKeys();
  }
  canvas.addEventListener('pointerup', joyEnd);
  canvas.addEventListener('pointercancel', joyEnd);

  $('btn-ping').addEventListener('pointerdown', function (ev) { ev.preventDefault(); window.Game.tryPing(G); });
  $('btn-decoy-touch').addEventListener('pointerdown', function (ev) { ev.preventDefault(); window.Game.throwDecoy(G); });
  $('btn-pause').onclick = togglePause;
  $('btn-sound').onclick = toggleSound;
  $('btn-daily').onclick = startDaily;
  $('btn-share').onclick = copyCode;
  $('btn-archive').onclick = function () { window.Archive.toggle(); };
  $('btn-decoy').onclick = function () { window.Game.throwDecoy(G); };
  document.querySelectorAll('[data-gait]').forEach(function (b) {
    b.onclick = function () { setGait(b.dataset.gait); };
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) window.AudioFX.suspend(); else window.AudioFX.resume();
  });

  /* ---------- HUD ---------- */
  function buildDots(el, n, cls) {
    el.innerHTML = '';
    for (var i = 0; i < n; i++) {
      var d = document.createElement('span');
      d.className = 'dot ' + (cls || '') + (i < (el.dataset.on | 0) ? ' on' : '');
      d.innerHTML = V.hudSVG(cls === 'core' ? 'core' : 'hull', 'currentColor', 14, 1.7);
      el.appendChild(d);
    }
  }
  function syncDots(el, on, total, cls) {
    el.dataset.on = on;
    buildDots(el, total, cls);
  }
  function wavyPath(v) {
    var pts = [], fill = [], amp = 2.4;
    for (var i = 0; i <= 24; i++) {
      var x = i * 5, y = 6 + Math.sin(i * 0.6 + v * 0.06) * amp;
      pts.push((i ? 'L' : 'M') + x + ' ' + y.toFixed(1));
    }
    return { line: pts.join(' '), fill: pts.join(' ') + ' L120 12 L0 12 Z' };
  }
  function updateHud() {
    var p = G.player; if (!p) return;
    $('depth').textContent = (G.level * CFG.DEPTH_PER_LEVEL) + 'm';
    syncDots($('hearts'), G.hearts, CFG.HEARTS, '');
    syncDots($('cores'), G.coresGot, G.biome ? G.biome.cores : CFG.CORES_PER_LEVEL, 'core');
    $('oxygen').textContent = Math.round(p.oxygen / (G.upgrades.ballast ? CFG.OXYGEN_MAX * 1.3 : CFG.OXYGEN_MAX) * 100) + '%';
    $('biome').textContent = G.biome ? G.biome.name : '—';
    var obj = G.objective;
    if (obj && obj.id === 'survive' && !G.hatch.active) {
      var left = Math.max(0, Math.ceil((obj.durationMs - G.objectiveT) / 1000));
      $('objective').textContent = obj.name + ' ' + left + 's';
    } else if (G.silentPenaltyT > 0) {
      $('objective').textContent = '静默中断 ' + Math.ceil(G.silentPenaltyT / 1000) + 's';
    } else $('objective').textContent = obj ? obj.name : '—';
    $('decoy-count').textContent = G.decoys;
    /* 潮汐相位环 + 屏息储量 */
    var tide = G.tidePhase, tf = G.tideFrac || 0;
    $('tide').textContent = tide ? tide.name : '—';
    var arc = document.getElementById('tide-arc'), hand = document.getElementById('tide-hand');
    if (arc) {
      var a0 = -Math.PI / 2, a1 = a0 + ((G.tideT || 0) / CFG.TIDE_MS) * Math.PI * 2;
      arc.setAttribute('d', 'M' + (22 + Math.cos(a0) * 18).toFixed(2) + ' ' + (22 + Math.sin(a0) * 18).toFixed(2) +
        ' A18 18 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' +
        (22 + Math.cos(a1) * 18).toFixed(2) + ' ' + (22 + Math.sin(a1) * 18).toFixed(2));
    }
    if (hand) {
      var ha = -Math.PI / 2 + ((G.tideT || 0) / CFG.TIDE_MS) * Math.PI * 2;
      hand.setAttribute('x2', (22 + Math.cos(ha) * 15).toFixed(2));
      hand.setAttribute('y2', (22 + Math.sin(ha) * 15).toFixed(2));
    }
    $('breath').textContent = (G.breath || 0).toFixed(1) + 's';
    $('breath-fill').style.width = ((G.breath || 0) / CFG.BREATH_MAX * 100).toFixed(1) + '%';
    document.querySelector('.gauge-breath').classList.toggle('active', !!G.breathOn);
    var w = wavyPath(p.energy);
    $('wavy-path').setAttribute('d', w.line);
    $('wavy-fill').setAttribute('d', w.fill);
    $('wavy-fill').style.opacity = (0.08 + p.energy / CFG.ENERGY_MAX * 0.24).toFixed(2);
  }

  /* ---------- 固定步长主循环 ---------- */
  var last = performance.now(), acc = 0, STEP = 1000 / 60, tideAudioT = 0;
  function frame(ts) {
    var dt = Math.min(50, Math.max(0, ts - last));
    last = ts; acc += dt;
    var guard = 0;
    while (acc >= STEP && guard++ < 5) { syncKeys(); window.Game.update(G, STEP, input); acc -= STEP; }
    window.Renderer.render(R, G, input);
    /* AOSP LoadingIndicator 真源形变：spring(200,0.6) 数值积分 + 650ms 换形 */
    window.Shapes.stepIndicator(indicator, Math.min(0.05, dt / 1000));
    indCtx.setTransform(indDpr, 0, 0, indDpr, 0, 0);
    indCtx.clearRect(0, 0, 48, 48);
    var pal = window.AETheme ? window.AETheme.palette() : null;
    window.Shapes.drawIndicator(indCtx, indicator, 24, 24, 44,
      pal ? pal.primary : '#81D3DF', !!(window.AETheme && window.AETheme.prefs().reduceMotion));
    updateHud();
    /* 音频随潮汐相位缓慢变闷/变亮，节流到每 240ms 一次 */
    tideAudioT += dt;
    if (tideAudioT >= 240) { tideAudioT = 0; if (window.AudioFX && window.AudioFX.tide) window.AudioFX.tide(G.tideNoise); }
    requestAnimationFrame(frame);
  }

  /* 开发者句柄：便于控制台核对状态、复现与自动化验证 */
  window.AB = { G: G, R: R, input: input, selectSonar: selectSonar,
    startDaily: startDaily, restart: restart, currentCode: currentCode, copyCode: copyCode,
    indicator: indicator, Archive: window.Archive, Shapes: window.Shapes };
  /* 仪表矢量：每个 gauge 的标签左侧注入同一套 24×24 字形 */
  document.querySelectorAll('#hud .gauge[data-icon]').forEach(function (g) {
    var lab = g.querySelector('.g-label');
    if (!lab) return;
    var ic = document.createElement('span'); ic.className = 'g-icon';
    ic.innerHTML = V.hudSVG(g.dataset.icon, 'currentColor', 13, 1.7);
    lab.insertBefore(ic, lab.firstChild);
  });
  var ringSlot = $('tide-ring-slot');
  if (ringSlot) {
    var pal = window.AETheme ? window.AETheme.palette() : null;
    ringSlot.innerHTML = V.phaseRingSVG(pal ? pal.primary : '#81D3DF', pal ? pal.outlineVariant : '#3A4848', 34);
    if (window.AETheme) window.AETheme.onChange(function () {
      var q = window.AETheme.palette(), arc = document.getElementById('tide-arc'), hand = document.getElementById('tide-hand');
      if (arc) arc.setAttribute('stroke', q.primary);
      if (hand) hand.setAttribute('stroke', q.primary);
    });
  }
  buildTabs(); setGait('walk'); showMenu();
  requestAnimationFrame(frame);
})();
