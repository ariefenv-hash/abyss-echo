/* ============================================================
 * 回声档案 - AospDialog / AospTabs / AospCard 语义 + AospEdge 触底拉伸
 * 矢量徽记全部取自 MDC MaterialShapes 真源 72 点形状（js/shapes.js），
 * 不是自造几何；文案属 D 层叙事，不进 AOSP 基准。
 * ============================================================ */
(function () {
  'use strict';
  var SPECS = window.SPECS, S = window.Shapes;
  var TABS = [
    { id: 'biome', name: '深度带' },
    { id: 'predator', name: '盲眼者' },
    { id: 'kit', name: '波型与改造' },
    { id: 'mechanics', name: '潮汐与器物' }
  ];
  var layer = null, scrollEl = null, contentEl = null, edge = null, tab = 'biome';

  function shapeD(id) {
    /* 静态徽记不旋转，用真源 shapePath 的默认 radius=44 让形状饱满；
     * HUD 指示器要旋转，仍用 50*SHAPE_SCALE 保证不裁剪。 */
    var pts = S.SHAPES[id] || S.SHAPES.oval, R = 44, out = [];
    for (var i = 0; i < pts.length; i++) {
      var x = (50 + pts[i][0] * R).toFixed(2);
      var y = (50 + pts[i][1] * R).toFixed(2);
      out.push((i ? 'L' : 'M') + x + ' ' + y);
    }
    return out.join(' ') + 'Z';
  }
  function glyphSVG(id, color, size) {
    return '<svg viewBox="0 0 100 100" width="' + (size || 46) + '" height="' + (size || 46) +
      '" aria-hidden="true"><path d="' + shapeD(id) + '" fill="' + color + '"/></svg>';
  }
  function P() { return window.AETheme ? window.AETheme.palette() : null; }

  function card(html, cls) { return '<article class="ar-card ' + (cls || '') + '">' + html + '</article>'; }

  function renderBiome() {
    var p = P(), seq = S.SEQUENCE;
    return '<p class="ar-intro">' + SPECS.LORE.archiveIntro + '</p>' +
      SPECS.BIOME_TABLE.map(function (b, i) {
        var l = SPECS.LORE[b.id] || { title: b.name, verse: b.verse, lore: b.desc };
        var col = i % 2 ? (p ? p.tertiary : '#B8C6EA') : (p ? p.primary : '#81D3DF');
        return card('<div class="ar-glyph">' + glyphSVG(seq[i % seq.length], col) + '</div>' +
          '<div class="ar-body"><h3>' + l.title + '</h3><p class="ar-verse">' + l.verse + '</p>' +
          '<p class="ar-lore">' + l.lore + '</p><span class="ar-tag">' + b.desc + '</span></div>');
      }).join('');
  }
  function renderPredator() {
    var p = P();
    return '<p class="ar-intro">它们生来无目。彼此之别，不在望得有多远，而在“怎么听”。</p>' +
      SPECS.PREDATOR_TYPES.map(function (m, i) {
        var col = m.color || (p ? p.error : '#FFB4AB');
        return card('<div class="ar-glyph">' + glyphSVG(i === 3 ? 'oval' : S.SEQUENCE[(i + 2) % S.SEQUENCE.length], col) + '</div>' +
          '<div class="ar-body"><h3>' + m.name + '</h3><p class="ar-verse">' + (m.glyph || '') + ' · ' + m.desc + '</p>' +
          '<p class="ar-lore">' + (SPECS.LORE.predators[m.id] || '') + '</p>' +
          '<span class="ar-tag">听觉灵敏 ×' + m.pingMul.toFixed(1) + ' · 游速 ×' + m.speedMul.toFixed(2) + '</span></div>');
      }).join('');
  }
  function renderKit() {
    var p = P();
    var waves = SPECS.SONAR_SPECS.map(function (s) {
      return card('<div class="ar-glyph ar-glyph-text">' + s.glyph + '</div>' +
        '<div class="ar-body"><h3>' + s.name + ' <small>' + s.key + '</small></h3>' +
        '<p class="ar-lore">' + s.hint + '</p>' +
        '<span class="ar-tag">能耗 ' + s.cost + ' · 惊扰半径 ' + s.aiRadius + '</span></div>', 'ar-card-sm');
    }).join('');
    var ups = '<h4 class="ar-sub">回声改造 · 三选一</h4><div class="ar-upgrid">' +
      SPECS.UPGRADES.map(function (u) {
        return '<div class="ar-up"><b>' + u.glyph + '</b><span>' + u.name + '</span><small>' + u.desc + '</small></div>';
      }).join('') + '</div>';
    var objs = '<h4 class="ar-sub">下潜目标</h4><div class="ar-objgrid">' +
      SPECS.OBJECTIVES.map(function (o) {
        return '<div class="ar-obj"><b>' + o.glyph + ' ' + o.name + '</b><span>' + o.hint + '</span><small>' + o.verse + '</small></div>';
      }).join('') + '</div>';
    return '<p class="ar-intro">每一件改造，都只改“你怎么听”。</p>' + waves + objs + ups;
  }
  function renderMechanics() {
    var p = P(), seq = S.SEQUENCE;
    var phases = '<h4 class="ar-sub">潮汐四相 · 每 24 秒</h4><div class="ar-upgrid">' +
      SPECS.TIDE_PHASES.map(function (t, i) {
        return '<div class="ar-up"><b>' + t.glyph + ' ' + t.name + '</b><span>' + t.hint +
          '</span><small>声行系数 ×' + t.noise.toFixed(2) + '</small></div>';
      }).join('') + '</div>';
    var mechs = '<h4 class="ar-sub">值守五则</h4>' +
      SPECS.MECHANICS.map(function (m, i) {
        var col = i % 2 ? (p ? p.tertiary : '#B8C6EA') : (p ? p.primary : '#81D3DF');
        return card('<div class="ar-glyph">' + glyphSVG(seq[(i + 1) % seq.length], col) + '</div>' +
          '<div class="ar-body"><h3>' + m.name + (m.key ? ' <small>' + m.key + '</small>' : '') +
          '</h3><p class="ar-verse">' + m.verse + '</p><p class="ar-lore">' + m.lore +
          '</p><span class="ar-tag">' + m.hint + '</span></div>');
      }).join('');
    return '<p class="ar-intro">' + SPECS.LORE.mechanicsIntro + '</p>' + phases + mechs;
  }
  function render() {
    contentEl.innerHTML = tab === 'biome' ? renderBiome()
      : tab === 'predator' ? renderPredator()
      : tab === 'mechanics' ? renderMechanics() : renderKit();
    document.querySelectorAll('[data-ar-tab]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.arTab === tab));
    });
    scrollEl.scrollTop = 0;
  }

  function open() {
    if (!layer) return;
    layer.hidden = false;
    document.body.classList.add('ar-locked');
    var btn = document.getElementById('btn-archive');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    render();
    if (edge && window.AETheme) edge.setReduced(window.AETheme.prefs().reduceMotion);
  }
  function close() {
    if (!layer) return;
    layer.hidden = true;
    document.body.classList.remove('ar-locked');
    var btn = document.getElementById('btn-archive');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function toggle() { layer && (layer.hidden ? open() : close()); }

  function boot() {
    layer = document.createElement('div');
    layer.id = 'archive-layer'; layer.hidden = true;
    layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', '回声档案');
    layer.innerHTML = '<div class="ar-dialog">' +
      '<div class="ar-head"><h2>回声档案</h2><button class="ae-close" id="ar-close" aria-label="关闭">×</button></div>' +
      '<div class="ae-tabs ar-tabs" id="ar-tabs" role="tablist" aria-label="档案分页"></div>' +
      '<div class="ar-scroll" id="ar-scroll"><div class="ar-content" id="ar-content"></div></div>' +
      '<div class="ar-foot">AOSP17 真源形状徽记 · M3E 组件 · EdgeEffect 触底拉伸</div>' +
      '</div>';
    document.body.appendChild(layer);
    scrollEl = layer.querySelector('#ar-scroll');
    contentEl = layer.querySelector('#ar-content');
    edge = window.AospEdge ? window.AospEdge.create(contentEl) : null;
    if (edge && window.AospEdge.bindScroll) window.AospEdge.bindScroll(scrollEl, contentEl, edge);
    TABS.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'ae-tab'; b.dataset.arTab = t.id;
      b.setAttribute('role', 'tab'); b.textContent = t.name;
      b.onclick = function () { tab = t.id; render(); };
      layer.querySelector('#ar-tabs').appendChild(b);
    });
    layer.querySelector('#ar-close').onclick = close;
    layer.addEventListener('click', function (e) { if (e.target === layer) close(); });
    if (window.AETheme) window.AETheme.onChange(function () {
      if (edge) edge.setReduced(window.AETheme.prefs().reduceMotion);
      if (!layer.hidden) render();
    });
  }

  window.Archive = { open: open, close: close, toggle: toggle, shapeD: shapeD,
    tabs: TABS, edgeDistance: function () { return edge ? edge.distance() : 0; },
    edgeScaleY: function () { return edge ? edge.scaleY() : 1; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
