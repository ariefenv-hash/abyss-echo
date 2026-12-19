# 深渊回声 ABYSS ECHO · 扩展版

无光深海潜行游戏。深渊无光：驾驶微型潜航器下潜进海沟洞穴，唯一“看见”世界的方式是发出声呐脉冲——声波掠壁微明，瞬息复暗。但声音是双刃剑：每一次鸣响、每一次划水，都在向盲眼掠食者昭示行迹。

**纯原生 HTML / CSS / JavaScript，零依赖、无构建、无外部资源**；音效全部 WebAudio 实时合成，`file://` 双击 `index.html` 直开可玩。

> 基准：AOSP `android-17.0.0_r1` + AndroidX / MDC 原生源码；官方 Web 版仅作旁证。
> 实验田真源来自 `md3e-try`（dynamicColor.ts / monetStyleSpec.ts）、`sandtrix-vite`（imagePalette.ts）、
> `graphite-workshop-v3`（md3Tokens.ts）、`fw_final/src/aosp/vectors`（landroidPaths.ts / MaterialShapes.ts）。

## 怎么运行

- 最简单：解压后双击 `index.html`（不用起服务器、不用联网）。
- 本地服务器：`python3 -m http.server 8000` 后打开 `http://localhost:8000`。

## 操作

| 输入 | 功能 |
| --- | --- |
| WASD / 方向键 | 移动（划水会发声） |
| 空格 / 右下“声呐” | 按当前波型发一次脉冲 |
| 1 / 2 / 3 / 4 | 全向脉冲 / 定向窄束 / 广域低频 / 被动监听 |
| Q / “诱饵” | 投出回声诱饵，落地后制造假声源让猎手改道 |
| Shift / Ctrl / 档位按钮 | 急推 / 潜行 / 划水（三档噪音半径不同） |
| P / M / C | 暂停 / 静音 / 复制存档码 |
| X / 按住 | 屏息：停航静默，被动监听更远，氧气代价更高 |
| Enter | 开始 / 结算后重开 |
| 触屏 | 画面按住拖动 = 摇杆；右下两枚圆钮 = 声呐 / 诱饵 |
| 升级弹层 | 点卡片或按 1 / 2 / 3 装配 |
| I / “◈ 回声档案” | 打开/关闭档案（Esc 也能关） |

## R4 全面优化（本轮）

- **布局与响应式**：断点表驱动（≥1600 / ≥1180 双栏仪表列 / 701–1179 / ≤700 / ≤420 / 矮横屏 / 竖屏），
  CSS Grid `grid-template-areas` 把品牌与仪表压进左列，舞台占右列且首屏完整；8px 间距阶、
  字阶字距 tokens、安全区 `env(safe-area-inset-*)`、`dvh`、粗指针下 44px 触摸目标、四角 bracket。
- **矢量贯彻**：`js/vectors.js` 新增 21 个 24×24 字形与 `hudSVG` / `phaseRingSVG`；
  波型 Tab、升级卡、艇体/核心点阵、9 个 HUD 标签、相位环全部改内联 SVG；
  主视觉补等深线、声呐扇区、深度刻度、声纹碑，viewBox 扩为 `-60 -60 520 520` 收完整环带；
  `assets/emblem.svg` 由运行时函数重新导出、`favicon.svg` 同步深化；
  舞台补网格底、岩壁剖面、声呐刻度弧、方位虚线、碑与电池矢量、屏息环、潮汐罗盘、四角 bracket。
- **质感**：状态层与细描边替代阴影；硬编码青色统一为 `--ae-line / --ae-line-strong / --ae-scrim`；
  `AudioFX` 加潮汐低通，满潮清亮、枯潮沉闷；主题色贯穿 canvas 与 DOM。
- **机制拓展**：`SPECS.TIDE_PHASES`（4 相）与 `SPECS.MECHANICS`（5 则）两张冻结表，
  档案第四页「潮汐与器物」。潮汐 24 秒周期改变噪声传播系数与暗流；按住 `X` 屏息；
  每层 3 座种子化声纹碑（被动显形 / 主动隐灭 / 拓印补给）；沉船带 2 座琥珀电池；
  被动监听后 2.5 秒浮出最近三处声源的方位虚线。三类目标、四波型、12 改造、存档码、碰撞判定未动。

## R2 深化（本轮）

- **真源形变组件**：`js/shapes.js` 逐值取自 `MaterialShapes.ts`（MDC `MaterialShapes.java` / AndroidX `RoundedPolygon`），
  7 形状 × 72 点统一角度网格，`spring(200, 0.6)` 数值积分、650ms 换形、`progress×90 + rotationTarget + 360°/4666ms` 全局旋转、
  `calculateShapeScaleFactor × 38/48`。形状真源只作为加载指示器数据保留；档案徽记另走 `js/badges.js` 的专属语义矢量，不是自造几何。
- **目标类型表**：`collect` 拾取回声 / `silent` 静默穿越（发声使信标熄灭 3 秒）/ `survive` 屏息待潮（24 秒后信标激活），按层与种子抽取。
- **回声档案**：`AospDialog` / `AospTabs` / `AospCard` 语义，三页（深度带 / 盲眼者 / 波型与改造），
  6 条深度带 verse + lore、4 类掠食者小传、4 波型与 12 改造图鉴；滚动接 `AOSP17 EdgeEffect` TYPE_STRETCH 触底拉伸。
- **视口**：竖屏逻辑视口 620×760（手机画布由 362×236 升到 360×441 CSS px），`devicePixelRatio ≤ 2` 内部分辨率，
  坐标换算改走逻辑宽；世界、相机、摇杆、雪粒坐标域自洽。

## 三件事落地（R1）

### 一、实验田组件应用

`theme/m3e-core.js`（26.8KB IIFE）逐值取自实验田 AOSP17 真源：HCT / 10 个 MCU 变体 / `buildSchemePreviewColors` 四色预览 / 本地图片取色。
`theme/abyss-theme.js` 把派生 M3 角色映射到 `--ae-*` tokens，DOM 与 canvas **共用一套调色板**；组件层对齐 `fw_final/src/aosp/components`：

- `AospButton` / `AospTabs` / `AospCard` / `AospColorOptionTile` / `AospWavyProgress` / `AospSnackbar`
- `Md3Switch`（52×32 轨道、手柄恒 24、按压 28、✓/✕ 图标）、`AospSlider`
- 状态层 0.10 / 0.08，形状与单调缓动取自 `md3Tokens.ts`（ShapeTokens / ExpressiveMotionTokens）
- 三色拼盘：`ColorOptionIconView` 四象限，`c0==c1` 合并上半圆，逐值取自真源
- “恢复默认”只是复位偏好；上传图片 / 选变体 / 切明暗换啥是啥，**不回落默认**

### 二、丰富度与创意

调研报告 10 条落地清单全部接进现有模块，只新增 `rng.js` / `specs.js` / `save.js` / `vectors.js` 四个文件：

- **种子化 PRNG**：mulberry32 + FNV-1a，按 cave / spawn / biome / upgrade / ai / fx 派生子流；同种子同输入逐帧可复现
- **五张冻结表**：4 波型 / 7 噪音档 / 6 深度带 / 12 升级 / 4 掠食者；数值只在 `specs.js` 改
- **统一 `emitNoise()` 出口**：`Sonar.emit()` 是唯一发声口，`audibleGain`（玩家听感）与 `aiRadius`（AI 听觉）分离；视觉、听觉、AI 订阅同一事件
- **BFS 距离场复用**：`world.dist` 布点、`world.field`（带 sourceId）给 AI 沿场下降绕开岩壁；诱饵一爆改道，咬中后回巢冷却 25s
- **多波型 + 遮挡**：扇形角度、穿岩、余辉倍率、脉冲 ID 去重；网格 DDA 声线判定墙后不亮
- **回声诱饵 / 伪声源**：落地延迟、可携带数、只写 AI 事件不产生画面的升级
- **6 条深度带**：热液掩蔽、荧光藻常驻微光、共振腔双回声、沉船金属回波、洋流推移、无光深渊短余辉
- **三选一升级**：改造只改“你怎么听”，借现有 `diving` 态与 `onDive` hook
- **利维坦**：每 5 层出现，自己发出声波用回声照亮玩家（机制双向对称）
- **氧气 / 每日种子 / 存档码**：17 字节 + FNV 校验 → base64url；localStorage 失败降级内存
- **空间化音频**：StereoPanner + 代码生成 IR 的 Convolver + 限幅 + 双层怪物音；固定步长 60Hz 累加器

### 三、矢量图质量

- `assets/emblem.svg`：主视觉徽章，28 path / 6 circle / 24 line，声波同心环 + 17 星场菱形 + 官方飞船 + 盲眼掠食者 + 核心，**纯色分层无渐变**
- `assets/favicon.svg`：声波环 + 官方 `spaceshipPath` 的图标
- `js/vectors.js`：真源 `Assets.kt` 的 `spaceshipPath` / `spaceshipLegs` 逐值入库；玩家、掠食者、核心、信标、诱饵全改 `Path2D` 矢量
- 游戏内可视化：扇形声束、噪音可听半径虚线环、小地图声源留痕、AospWavyProgress 能量条、盲眼三道横纹

## 文件结构

```
index.html                 页面骨架与经典脚本加载顺序（无 type=module）
css/style.css              扁平态主题、仪表舱 HUD、响应式
css/components.css         M3E 组件层
js/config.js               基础调参
js/rng.js                  种子化 PRNG + 子流 + 每日种子
js/shapes.js               MDC 真源 7 形状 / Morph / spring 指示器
js/edge.js                 AOSP17 EdgeEffect TYPE_STRETCH 拉伸
js/archive.js              回声档案 Dialog / Tabs / Card
js/specs.js                五张冻结表
js/save.js                 存档码 / 每日挑战
js/vectors.js              官方真源路径 + 深渊矢量几何
js/audio.js                WebAudio 空间化合成 / emit 分派
js/effects.js              粒子 / 飘字 / 诱饵星芒
js/world.js                CA 洞穴 + 地形枚举 + BFS 距离场
js/sonar.js                多波型回声 / DDA 遮挡 / 统一发声出口
js/entities.js             玩家与四类盲眼掠食者 / 场寻路
js/game.js                 状态机 / 生态带 / 升级 / Boss / 氧气 / 存档
js/render.js               主题色贯穿 / 矢量绘制 / 噪音可视化
js/main.js                 输入 / HUD / 弹层 / 固定步长
theme/m3e-core.js          实验田 AOSP17 动态色真源内核
theme/abyss-theme.js       主题面板与组件层
assets/emblem.svg          主视觉矢量
assets/favicon.svg         图标矢量
```

## 验证

无头 Chromium 两档主视口 + 8 档尺寸 + `file://` 直开：**R1 56/56 + R2 49/49 + R3 文案 56/56 + R4 专项 91/91 = 252/252 ALL PASS**。R1 项：
模块齐备、五表规模、默认青蓝深色、徽章矢量完整、官方路径在位、组件齐备、世界 dist/field、
Boss 层利维坦、三选一闭环、同种子逐值复现、存档码往返、图片取色与主题贯穿、开关/滑块、
复位默认、零 pageerror / 零 4xx / 零外链请求 / 零横向溢出 / 全站无渐变。
R3 项：71 处雅致文案逐条回读、数值保真、长句窄屏不溢出。
R4 项：断点表布局、矢量 HUD、机制层、种子化探索点复现、档案第四页。
R2 项：7 形状 × 72 点与 tokens 逐值、spring 90 帧演化与 reduced 静态帧、竖屏视口/DPR、
三类目标（静默违约→熄灭→恢复 / 屏息倒计时 / 首层固定）、种子驱动目标分布、
档案 Dialog/Tabs/6 卡与 6 个不同真源徽记、盲眼者小传、波型/目标/改造齐备、主题重绘、
EdgeEffect 上限 ≈+5.7% 且无 translate、静止收敛清空 transform、减少动效关闭拉伸、回归项未退化。

## 调参入口

- 手感：`js/config.js`
- 内容：全部 `js/specs.js`（波型 / 噪音 / 生态 / 升级 / 掠食者）
- 外观：主题面板（右上“◐ 主题”），或 `theme/abyss-theme.js` 的默认偏好
- 机制：`js/config.js` 的 R4 常量与 `js/specs.js` 的 `TIDE_PHASES` / `MECHANICS`

## 统一修复与形变归位（2026-12-19）

- 滑块补回 AOSP `active track` 填充块：与 inactive 轨道按 6dp 断隙分裂，外角 8 / 内角 2，
  尾端 4dp stop indicator 在满值或碰撞时隐去；纯色分层、无渐变。
- 开关勾叉改官方矢量、关闭态贴左 2dp、状态层 40×40 同心；主题面板新增三色/四色拼盘查看态。
- 移除「本层目标」仪表里的常驻 LoadingIndicator：加载形变只用于真正加载，本项目无等待态。

### 专属语义徽记（2026-12-19 阶段 3）

- `js/badges.js` 提供 15 枚 100×100 域 evenodd 矢量：六条深度带（阶梯 / 气泡 / 三叶 / 同心环 /
  断船 / 漏斗）、四类盲眼者、值守五则。每枚对应它描述的对象本身，
  不再复用 `MaterialShapes` 的 LoadingIndicator 7 形状序列。
- 同一份 path 同时供 `<svg>` 与 canvas `Path2D`，颜色一律由 theme palette 传入，无写死色、无渐变；
  档案 foot 收敛为单项说明。

## 项目详情：文案 ↔ 真实功能设计（2026-12-19 阶段 6）

新增 [`docs/项目详情_文案与功能设计对照.md`](docs/项目详情_文案与功能设计对照.md)：
把玩家看到的 217 条文案（15 组，见自用《内部文案总表》）逐组对应到真实实现——
八张冻结表、`CFG` 常量、`js/game.js` 状态机与各 `step*` 触发条件。

- 精确功能描述都给出可定位锚点：波型 4 条的 `maxR/aiRadius/audible` 等数值、
  深度带 6 条的 `noiseMul/decayMul/oxygen`、升级 12 条的乘数、机制五则的
  `TIDE_MS 24000` / `MONOLITH_DIM_MS 4000` / `PASSIVE_WINDOW_MS 2500` 等。
- 叙事层与功能层的边界如实区分：共振腔「隔着四百二十毫秒」对应 `js/sonar.js` 的
  `delayMs: 420`、利维坦「每下潜五重水层」对应 `CFG.BOSS_EVERY=5`；
  而「明灭一次恰需七秒」等氛围句无直接数值对应，不强行解释成功能。
- 校验脚本 `check_abyss_doc.py` 从运行时读取 `window.SPECS` / `window.CFG`
  逐项比对文档数值与表规模，40 项 ALL PASS。

## 档案区字阶归一（2026-12-19 阶段 7）

`css/components.css` 的 `.ar-*` 档案区原有 13 处硬编码 `font-size` 像素值，
现全部收敛到 `css/style.css` 既有的 `--fs-*` 字阶 tokens
（micro 10 / small 11 / body 12 / lead 13 / title 17），并新增 `--fs-glyph: 28px`
承接档案字形；其它组件层与响应式覆盖不动。

归一为纯变量替换，**所有计算样式与改前逐项一致**：
`check_type_scale.py` 在 390 / 1280 两档 × 档案四页共 8 组计算样式比对全等，
截图仅剩动态相位噪声（潮汐环 / 呼吸相位逐帧变化，<100 像素），17 项 ALL PASS。
