/* ============================================================
 * 世界生成 - 元胞自动机洞穴 + 连通性 + BFS 距离场 + 生态带
 * 随机全部走 RNG.fork('cave'/'spawn'/'biome')，同种子可复现。
 * grid 从 0/1 扩成 TILES 枚举；dist 与 field 挂进 world 供 AI 复用。
 * ============================================================ */
(function () {
  'use strict';

  var CFG = window.CFG, T = CFG.TILE, U = window.Util, TILES = window.SPECS.TILES;

  function generate(level, rng, biome) {
    var W = Math.min(CFG.WORLD_MAX, CFG.WORLD_BASE + (level - 1) * CFG.WORLD_STEP);
    var H = Math.min(CFG.WORLD_MAX, CFG.WORLD_BASE + (level - 1) * CFG.WORLD_STEP);
    var cave = rng.fork('cave/l' + level), spawn = rng.fork('spawn/l' + level);
    var grid = null, openCount = 0;

    for (var attempt = 0; attempt < 40; attempt++) {
      grid = caveGrid(W, H, cave, biome);
      var regions = findRegions(grid, W, H);
      regions.sort(function (a, b) { return b.length - a.length; });
      var big = regions[0];
      for (var k = 1; k < regions.length; k++) {
        for (var j = 0; j < regions[k].length; j++) grid[regions[k][j]] = TILES.ROCK;
      }
      openCount = big.length;
      if (openCount > W * H * 0.34) break;
    }

    var world = {
      W: W, H: H, grid: grid,
      noise: new Float32Array(W * H),
      biome: biome,
      level: level,
      isRock: function (c, r) {
        if (c < 0 || c >= W || r < 0 || r >= H) return true;
        return grid[r * W + c] === TILES.ROCK;
      },
      tileAt: function (c, r) {
        if (c < 0 || c >= W || r < 0 || r >= H) return TILES.ROCK;
        return grid[r * W + c];
      }
    };
    for (var i = 0; i < W * H; i++) world.noise[i] = cave.next();

    /* 语义水格：在开放区域点缀生态带专属地形 */
    var openTiles = [];
    for (var r = 2; r < H - 2; r++) {
      for (var c = 2; c < W - 2; c++) if (grid[r * W + c] !== TILES.ROCK) openTiles.push({ c: c, r: r });
    }
    if (biome.special) {
      var patches = Math.max(6, (openTiles.length * 0.035) | 0);
      for (var q = 0; q < patches; q++) {
        var o = spawn.pick(openTiles), rad = spawn.int(1, 3);
        for (var dy = -rad; dy <= rad; dy++) for (var dx = -rad; dx <= rad; dx++) {
          var rr = o.r + dy, cc = o.c + dx;
          if (rr < 1 || rr >= H - 1 || cc < 1 || cc >= W - 1) continue;
          if (grid[rr * W + cc] !== TILES.ROCK && spawn.chance(0.72 - U.hyp(dx, dy) * 0.12)) {
            grid[rr * W + cc] = biome.special;
          }
        }
      }
    }

    var start = null;
    for (var s = 0; s < 400; s++) {
      var t = spawn.pick(openTiles);
      if (clear3x3(grid, W, H, t.c, t.r)) { start = t; break; }
    }
    if (!start) start = openTiles[0];

    var dist = bfs(grid, W, H, start.c, start.r);
    var maxDist = 0, maxCell = start;
    for (var d = 0; d < W * H; d++) {
      if (dist[d] > maxDist) { maxDist = dist[d]; maxCell = { c: d % W, r: (d / W) | 0 }; }
    }
    world.dist = dist;                 // 布点用（不变）
    world.field = dist.slice();        // AI 寻路用（诱饵可重算，带 sourceId）
    world.fieldSource = { c: start.c, r: start.r, id: 0 };
    world.exitTile = maxCell;
    world.maxDist = maxDist;

    var coreCount = biome.cores;
    var cores = [], thresholds = [0.45, 0.3, 0.15, 0.08];
    for (var th = 0; th < thresholds.length && cores.length < coreCount; th++) {
      var pool = [];
      for (var e = 0; e < openTiles.length; e++) {
        var ot = openTiles[e], dd = dist[ot.r * W + ot.c];
        if (dd < 0 || dd < maxDist * thresholds[th]) continue;
        var ok = true;
        for (var m = 0; m < cores.length; m++) if (U.hyp(ot.c - cores[m].c, ot.r - cores[m].r) < 8) { ok = false; break; }
        if (ok && U.hyp(ot.c - maxCell.c, ot.r - maxCell.r) > 5) pool.push(ot);
      }
      while (pool.length && cores.length < coreCount) cores.push(pool.splice(spawn.int(0, pool.length - 1), 1)[0]);
    }
    var guard = 0;
    while (cores.length < coreCount && openTiles.length && guard < 500) {
      guard++;
      var fb = spawn.pick(openTiles), ok2 = true;
      for (var f2 = 0; f2 < cores.length; f2++) if (U.hyp(fb.c - cores[f2].c, fb.r - cores[f2].r) < 4) { ok2 = false; break; }
      if (ok2) cores.push(fb);
    }
    world.coreTiles = cores;

    /* 掠食者：按生态权重抽类型，出生离玩家 >=14 格 */
    var isBoss = level % CFG.BOSS_EVERY === 0;
    var monsterCount = Math.min(1 + level, CFG.MONSTER_TYPES_MAX);
    var mPool = [];
    for (var q2 = 0; q2 < openTiles.length; q2++) {
      var mt = openTiles[q2];
      if (dist[mt.r * W + mt.c] >= 14) mPool.push(mt);
    }
    var weights = biome.monsterWeights, bag = [];
    Object.keys(weights).forEach(function (id) {
      for (var w = 0; w < weights[id]; w++) bag.push(id);
    });
    var spawns = [];
    for (var n = 0; n < monsterCount; n++) {
      if (!mPool.length) break;
      var ms = mPool.splice(spawn.int(0, mPool.length - 1), 1)[0];
      spawns.push({ c: ms.c, r: ms.r, type: spawn.pick(bag) });
    }
    if (isBoss && mPool.length) {
      var far = mPool.reduce(function (a, b) {
        return dist[b.r * W + b.c] > dist[a.r * W + a.c] ? b : a;
      }, mPool[0]);
      spawns.push({ c: far.c, r: far.r, type: 'leviathan' });
    }
    world.monsterTiles = spawns;
    world.isBoss = isBoss;

    /* R4 探索点：声纹碑按最远距散布，琥珀电池仅沉船带；同种子可复现。
     * 使用独立的 fork，避免影响既有 core/monster 的随机序列。 */
    var relic = rng.fork('relic/l' + level);
    var occupied = cores.concat([maxCell, start]);
    var relicPool = [];
    for (var rp = 0; rp < openTiles.length; rp++) {
      var rt = openTiles[rp], rd = dist[rt.r * W + rt.c];
      if (rd < 0 || rd < maxDist * 0.32) continue;
      var far = true;
      for (var oi = 0; oi < occupied.length; oi++)
        if (U.hyp(rt.c - occupied[oi].c, rt.r - occupied[oi].r) < 7) { far = false; break; }
      if (far) relicPool.push(rt);
    }
    var monoliths = [];
    for (var mo = 0; mo < CFG.MONOLITH_COUNT && relicPool.length; mo++) {
      var pick = relicPool.splice(relic.int(0, relicPool.length - 1), 1)[0];
      monoliths.push({ c: pick.c, r: pick.r, phase: relic.next() * Math.PI * 2 });
      occupied.push(pick);
    }
    world.monolithTiles = monoliths;
    var batteries = [];
    if (biome.id === 'wreck') {
      var bPool = relicPool.slice();
      for (var bt = 0; bt < CFG.BATTERY_COUNT && bPool.length; bt++) {
        var bp = bPool.splice(relic.int(0, bPool.length - 1), 1)[0];
        batteries.push({ c: bp.c, r: bp.r, phase: relic.next() * Math.PI * 2 });
      }
    }
    world.batteryTiles = batteries;

    world.pxW = W * T; world.pxH = H * T;
    world.startPx = { x: (start.c + 0.5) * T, y: (start.r + 0.5) * T };
    world.startTile = start;
    return world;
  }

  /* 带 sourceId 的距离场：事件触发重算一张，怪只读邻格 */
  function refield(world, sc, sr, sourceId) {
    var dist = bfs(world.grid, world.W, world.H, sc, sr);
    world.field = dist;
    world.fieldSource = { c: sc, r: sr, id: sourceId || 0 };
    return dist;
  }
  function fieldAt(world, x, y) {
    var c = U.clamp((x / T) | 0, 0, world.W - 1), r = U.clamp((y / T) | 0, 0, world.H - 1);
    return world.field[r * world.W + c];
  }
  /* 沿距离场下降取下一格方向；返回像素增量（归一化） */
  function fieldDir(world, x, y) {
    var c = (x / T) | 0, r = (y / T) | 0, W = world.W, H = world.H, F = world.field;
    var best = F[r * W + c], bc = c, br = r;
    var nb = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (var i = 0; i < nb.length; i++) {
      var cc = c + nb[i][0], rr = r + nb[i][1];
      if (cc < 0 || cc >= W || rr < 0 || rr >= H) continue;
      var v = F[rr * W + cc];
      if (v >= 0 && v < best) { best = v; bc = cc; br = rr; }
    }
    var dx = (bc + 0.5) * T - x, dy = (br + 0.5) * T - y, l = U.hyp(dx, dy) || 1;
    return { x: dx / l, y: dy / l, value: best };
  }

  function clear3x3(grid, W, H, c, r) {
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++)
      if (grid[(r + dy) * W + (c + dx)] === TILES.ROCK) return false;
    return true;
  }
  function caveGrid(W, H, rng, biome) {
    var g = new Uint8Array(W * H), r, c;
    for (r = 0; r < H; r++) for (c = 0; c < W; c++) g[r * W + c] = rng.next() < biome.density ? TILES.ROCK : TILES.WATER;
    for (c = 0; c < W; c++) { g[c] = TILES.ROCK; g[(H - 1) * W + c] = TILES.ROCK; }
    for (r = 0; r < H; r++) { g[r * W] = TILES.ROCK; g[r * W + W - 1] = TILES.ROCK; }
    for (var it = 0; it < biome.smooth; it++) {
      var ng = new Uint8Array(W * H);
      for (r = 0; r < H; r++) for (c = 0; c < W; c++) {
        var n = 0;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var cc = c + dx, rr = r + dy;
          var v = (cc < 0 || cc >= W || rr < 0 || rr >= H) ? TILES.ROCK : g[rr * W + cc];
          if (v === TILES.ROCK) n++;
        }
        ng[r * W + c] = n >= 5 ? TILES.ROCK : TILES.WATER;
      }
      g = ng;
    }
    return g;
  }
  function findRegions(grid, W, H) {
    var seen = new Uint8Array(W * H), regions = [], stack = [];
    for (var i = 0; i < W * H; i++) {
      if (grid[i] === TILES.ROCK || seen[i]) continue;
      stack.length = 0; stack.push(i); seen[i] = 1;
      var cells = [];
      while (stack.length) {
        var cur = stack.pop(); cells.push(cur);
        var r = (cur / W) | 0, c = cur - r * W, nb = [];
        if (c > 0) nb.push(cur - 1); if (c < W - 1) nb.push(cur + 1);
        if (r > 0) nb.push(cur - W); if (r < H - 1) nb.push(cur + W);
        for (var k = 0; k < nb.length; k++) if (!seen[nb[k]] && grid[nb[k]] !== TILES.ROCK) { seen[nb[k]] = 1; stack.push(nb[k]); }
      }
      regions.push(cells);
    }
    return regions;
  }
  function bfs(grid, W, H, sc, sr) {
    var dist = new Int32Array(W * H).fill(-1), queue = [sr * W + sc], head = 0;
    dist[sr * W + sc] = 0;
    while (head < queue.length) {
      var cur = queue[head++], r = (cur / W) | 0, c = cur - r * W, d = dist[cur], nb = [];
      if (c > 0) nb.push(cur - 1); if (c < W - 1) nb.push(cur + 1);
      if (r > 0) nb.push(cur - W); if (r < H - 1) nb.push(cur + W);
      for (var k = 0; k < nb.length; k++)
        if (grid[nb[k]] !== TILES.ROCK && dist[nb[k]] === -1) { dist[nb[k]] = d + 1; queue.push(nb[k]); }
    }
    return dist;
  }

  window.World = { generate: generate, refield: refield, fieldAt: fieldAt, fieldDir: fieldDir, bfs: bfs };
})();
