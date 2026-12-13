/* ============================================================
 * 实体 - 潜航器与四类盲眼掠食者
 * 关键升级：investigate / chase 沿 world.field 距离场下降绕开岩壁，
 * 不再是“直线撞墙→放弃”；诱饵重算场即改道（调研报告 §二）。
 * ============================================================ */
(function () {
  'use strict';

  var CFG = window.CFG, T = CFG.TILE, U = window.Util, SPECS = window.SPECS;
  function A() { return (window.AE && window.AE.ai) || { rand: U.rand, chance: function (p) { return Math.random() < p; } }; }

  function circleHitsRock(world, x, y, r) {
    var minC = Math.floor((x - r) / T), maxC = Math.floor((x + r) / T);
    var minR = Math.floor((y - r) / T), maxR = Math.floor((y + r) / T);
    for (var rr = minR; rr <= maxR; rr++) for (var cc = minC; cc <= maxC; cc++) {
      if (!world.isRock(cc, rr)) continue;
      var rx = cc * T, ry = rr * T;
      var nx = Math.max(rx, Math.min(x, rx + T)), ny = Math.max(ry, Math.min(y, ry + T));
      var dx = x - nx, dy = y - ny;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  function moveCircle(world, ent, dx, dy) {
    var steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    var sx = dx / steps, sy = dy / steps, blocked = false;
    for (var s = 0; s < steps; s++) {
      if (!circleHitsRock(world, ent.x + sx, ent.y, ent.r)) ent.x += sx; else blocked = true;
      if (!circleHitsRock(world, ent.x, ent.y + sy, ent.r)) ent.y += sy; else blocked = true;
    }
    return blocked;
  }

  function makePlayer(world) {
    return {
      x: world.startPx.x, y: world.startPx.y, r: CFG.PLAYER_R,
      energy: CFG.ENERGY_MAX, oxygen: CFG.OXYGEN_MAX,
      invulnT: 0, stepT: 0, pingCd: 0, ang: -Math.PI / 2,
      moving: false, gait: 'walk'
    };
  }

  function updatePlayer(world, p, input, dtSec, onStep) {
    var vx = input.x, vy = input.y, len = U.hyp(vx, vy);
    p.moving = len > 0.01;
    if (p.moving) {
      vx /= len; vy /= len;
      var sp = CFG.PLAYER_SPEED * Math.min(1, len) * (input.gait === 'run' ? 1.42 : (input.gait === 'creep' ? 0.55 : 1));
      if (input.upgradeFin) sp *= 1.18;
      moveCircle(world, p, vx * sp * dtSec, vy * sp * dtSec);
      p.ang = U.angleLerp(p.ang, Math.atan2(vy, vx), 1 - Math.pow(0.001, dtSec));
      p.stepT += dtSec * 1000;
      var every = CFG.STEP_EVERY_MS * (input.gait === 'run' ? 0.62 : (input.gait === 'creep' ? 1.8 : 1));
      if (p.stepT >= every) { p.stepT = 0; if (onStep) onStep(p.x, p.y); }
    } else p.stepT = CFG.STEP_EVERY_MS * 0.7;
    p.invulnT = Math.max(0, p.invulnT - dtSec * 1000);
    p.pingCd = Math.max(0, p.pingCd - dtSec * 1000);
    p.energy = Math.min(CFG.ENERGY_MAX, p.energy + CFG.ENERGY_REGEN * dtSec);
  }

  function makeMonster(world, tile, level) {
    var type = SPECS.predator(tile.type || 'drifter');
    var speedScale = Math.min(1.5, 1 + (level - 1) * 0.07);
    return {
      x: (tile.c + 0.5) * T, y: (tile.r + 0.5) * T,
      homeX: (tile.c + 0.5) * T, homeY: (tile.r + 0.5) * T,
      r: type.r, type: type, typeId: type.id,
      state: 'wander', ang: A().rand(0, Math.PI * 2), dirT: 0, stateT: 0,
      target: { x: 0, y: 0 }, lit: 0, phase: A().rand(0, Math.PI * 2),
      retreatT: 0, homeT: 0, roarT: A().rand(2, 5),
      speedScale: speedScale, curiosityT: A().rand(3, 7),
      heardId: 0, searchT: 0
    };
  }

  function makeMonsters(world, level) {
    return world.monsterTiles.map(function (t) { return makeMonster(world, t, level); });
  }

  /* 声音事件：按类型 pingMul 缩放感知半径；isDecoy 让猎手优先改道 */
  function hearMonsters(monsters, x, y, radius, jitter, id, isDecoy) {
    for (var i = 0; i < monsters.length; i++) {
      var m = monsters[i];
      if (m.retreatT > 0 || m.homeT > 0) continue;
      var rr = radius * (m.type.id === 'leviathan' ? 1.3 : m.type.pingMul);
      if (U.hyp(m.x - x, m.y - y) > rr) continue;
      if (m.state === 'chase' && !isDecoy) continue;
      m.state = 'investigate';
      m.stateT = 6000; m.heardId = id || 0; m.searchT = 2000;
      m.target.x = x + A().rand(-jitter, jitter);
      m.target.y = y + A().rand(-jitter, jitter);
    }
  }

  function updateMonsters(world, monsters, player, dtSec, aggro) {
    for (var i = 0; i < monsters.length; i++) {
      var m = monsters[i];
      m.phase += dtSec * 6;

      if (m.state === 'wander') {
        m.curiosityT -= dtSec;
        if (m.curiosityT <= 0) {
          m.curiosityT = A().rand(3.5, 7.5);
          if (U.hyp(m.x - player.x, m.y - player.y) < 700 && A().chance(0.55) * (1 - m.type.wanderBias)) {
            m.state = 'investigate'; m.stateT = 5000;
            m.target.x = player.x + A().rand(-130, 130);
            m.target.y = player.y + A().rand(-130, 130);
          }
        }
      }

      var dp = U.hyp(m.x - player.x, m.y - player.y);
      if (dp < CFG.MONSTER_SENSE * m.type.senseMul && player.invulnT <= 0 &&
          m.retreatT <= 0 && m.homeT <= 0 && aggro !== false) {
        if (m.state !== 'chase') { m.state = 'chase'; m.stateT = CFG.MONSTER_CHASE_MS; }
      }

      var speed = 0, dir = null;
      if (m.state === 'chase') {
        m.stateT -= dtSec * 1000;
        speed = CFG.MONSTER_CHASE * m.speedScale * m.type.speedMul;
        dir = window.World.fieldDir(world, m.x, m.y);
        if (m.stateT <= 0 || dp > CFG.MONSTER_GIVEUP_DIST) { m.state = 'investigate'; m.stateT = 3500; m.searchT = 2000; }
      } else if (m.state === 'investigate') {
        m.stateT -= dtSec * 1000;
        speed = CFG.MONSTER_INVESTIGATE * m.speedScale * m.type.speedMul;
        dir = window.World.fieldDir(world, m.x, m.y);
        if (m.stateT <= 0 || (dir && dir.value <= 1)) {
          m.searchT -= dtSec * 1000;
          if (m.searchT <= 0 || m.stateT <= 0) { m.state = 'wander'; m.dirT = 0; }
        }
      } else {
        speed = CFG.MONSTER_WANDER * m.speedScale * m.type.speedMul;
        m.dirT -= dtSec;
        if (m.dirT <= 0) { m.dirT = A().rand(1.4, 3.2); m.ang = A().rand(0, Math.PI * 2); }
        dir = { x: Math.cos(m.ang), y: Math.sin(m.ang) };
      }

      if (m.homeT > 0) {
        m.homeT -= dtSec * 1000;
        speed = CFG.MONSTER_INVESTIGATE;
        var away = Math.atan2(m.homeY - m.y, m.homeX - m.x);
        dir = { x: Math.cos(away), y: Math.sin(away) };
        if (m.homeT <= 0) { m.state = 'wander'; m.dirT = 0; }
      }
      if (m.retreatT > 0) {
        m.retreatT -= dtSec * 1000;
        speed = CFG.MONSTER_INVESTIGATE;
        var aw = Math.atan2(m.y - player.y, m.x - player.x);
        dir = { x: Math.cos(aw), y: Math.sin(aw) };
      }

      var dx = (dir ? dir.x : 0), dy = (dir ? dir.y : 0);
      var dl = U.hyp(dx, dy) || 1;
      var blocked = moveCircle(world, m, dx / dl * speed * dtSec, dy / dl * speed * dtSec);
      if (blocked) {
        if (m.state === 'wander') m.dirT = 0;
        else { m.stateT -= 400; if (m.stateT <= 0) { m.state = 'wander'; m.dirT = 0; } }
      }
      if (U.hyp(dx, dy) > 0.1) m.ang = U.angleLerp(m.ang, Math.atan2(dy, dx), 1 - Math.pow(0.005, dtSec));
      m.lit = Math.max(0, m.lit - CFG.ENTITY_LIT_DECAY * dtSec);
      /* 利维坦：周期性自己发出声波（由 game 层消费 roarT） */
      if (m.typeId === 'leviathan') m.roarT -= dtSec;
    }
  }

  window.Entities = {
    makePlayer: makePlayer, updatePlayer: updatePlayer,
    makeMonsters: makeMonsters, updateMonsters: updateMonsters,
    hearMonsters: hearMonsters, circleHitsRock: circleHitsRock, moveCircle: moveCircle
  };
})();
