/* ============================================================
 * 深渊回声 ABYSS ECHO - 全局配置与工具函数
 * 纯原生 JS，零依赖，经典脚本挂载 window，双击 index.html 即玩
 * ============================================================ */
(function () {
  'use strict';

  window.Util = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    rand: function (a, b) { return a + Math.random() * (b - a); },
    hyp: function (dx, dy) { return Math.sqrt(dx * dx + dy * dy); },
    angleLerp: function (a, b, t) {
      var d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return a + d * t;
    }
  };

  window.CFG = {
    TILE: 26,                    // 单格岩壁尺寸（像素）
    VIEW_W: 920,                 // 逻辑视口宽
    VIEW_H: 600,                 // 逻辑视口高

    WORLD_BASE: 56,              // 基础地图边长（格）
    WORLD_STEP: 4,               // 每层增加格数
    WORLD_MAX: 80,

    // 主动声呐
    PING_MAX_R: 620,             // 回声最大扩散半径
    PING_SPEED: 440,             // 扩散速度 px/s
    PING_COST: 26,               // 能量消耗
    PING_COOLDOWN_MS: 320,
    PING_HEARD_BY: 480,          // 掠食者能听到的距离

    // 移动噪音（划水声）
    STEP_EVERY_MS: 430,
    STEP_MAX_R: 150,             // 微光涟漪半径（也是可听距离）
    STEP_HEARD_BY: 170,

    ENERGY_MAX: 100,
    ENERGY_REGEN: 7,             // 每秒恢复

    PLAYER_SPEED: 178,
    PLAYER_R: 9,

    MONSTER_R: 11,
    MONSTER_SENSE: 72,           // 近距离感知水流扰动
    MONSTER_WANDER: 50,
    MONSTER_INVESTIGATE: 98,
    MONSTER_CHASE: 165,
    MONSTER_CHASE_MS: 2800,
    MONSTER_GIVEUP_DIST: 330,
    MONSTER_DANGER_NEAR: 380,    // 心跳预警计算用的距离上限

    HEARTS: 3,
    INVULN_MS: 2200,

    CORES_PER_LEVEL: 3,
    DEPTH_PER_LEVEL: 800,        // 每层 800 米

    LIGHT_DECAY: 0.30,           // 岩壁余辉每秒衰减
    OPEN_LIGHT: 0.20,            // 水体被照亮的亮度
    ENTITY_LIT_DECAY: 0.55,      // 生物被照亮后的褪去速度

    DIVING_MS: 1500,             // 层间过渡时长

    // —— 扩展层 ——
    OXYGEN_MAX: 100,             // 氧气上限
    OXYGEN_DRAIN: 0.85,          // 每秒消耗
    DECOY_BASE: 2,               // 初始诱饵数
    DECOY_FUSE_MS: 400,          // 落地后发声延迟
    DECOY_MAX: 6,
    BOSS_EVERY: 5,               // 每 5 层出现利维坦
    FIELD_RECALC_MS: 500,        // 噪音场重算节流
    RETREAT_MS: 25000,           // 咬中后回巢冷却（调研报告 §二 / Deepglow）
    MONSTER_TYPES_MAX: 7,

    // —— R4 机制层：潮汐 / 屏息 / 声纹碑 / 琥珀电池 / 回声方位线 ——
    TIDE_MS: 24000,              // 潮汐一周期；四相各 6 秒
    TIDE_NOISE_MIN: 0.85,        // 枯潮时噪音传播系数
    TIDE_NOISE_MAX: 1.20,        // 满潮时噪音传播系数
    BREATH_MAX: 3.2,             // 屏息储量（秒）
    BREATH_REGEN: 1.6,           // 松开后恢复倍率
    BREATH_OXY_MUL: 1.8,         // 屏息时氧气代价
    BREATH_ENERGY_MUL: 1.5,      // 屏息时能量回充
    BREATH_PASSIVE_MUL: 1.5,     // 屏息时被动监听范围倍率
    MONOLITH_COUNT: 3,           // 每层声纹碑数
    MONOLITH_REVEAL_R: 230,      // 被动监听显形半径
    MONOLITH_PICK_R: 24,         // 拓印拾取半径
    MONOLITH_DIM_MS: 4000,       // 主动声呐令碑隐灭时长
    MONOLITH_ENERGY: 35, MONOLITH_OXY: 25,
    BATTERY_COUNT: 2, BATTERY_ENERGY: 20, BATTERY_OXY: 35,
    PASSIVE_WINDOW_MS: 2500,     // 回声方位线持续
    PASSIVE_LINE_R: 520, PASSIVE_LINE_MAX: 3
  };
  /* 竖屏逻辑视口：手机端把 920×600 横屏比例换成更贴合竖屏的 620×760。
   * 世界坐标、相机 clamp、摇杆坐标域、toCanvasXY 全部按 CFG.VIEW_W/H 推导，
   * 因此这一处改动自洽，不需要改其它模块。 */
  if (typeof window !== 'undefined' && window.innerWidth < 700) {
    CFG.VIEW_W = 620; CFG.VIEW_H = 760;
    CFG.PORTRAIT = true;
  } else CFG.PORTRAIT = false;
})();
