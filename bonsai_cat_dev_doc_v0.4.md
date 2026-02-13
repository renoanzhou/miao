# 盆景猫（Digital Bonsai Cat）本地开发文档 v0.5

> 目标：整理成一份**可直接喂给 Codex / 本地开发**的工程化文档（参数冻结、目录、资产规范、实现顺序、验收清单）。

---

## 1. 项目目标
在移动端 H5（竖屏）中实现一个固定等轴房间场景，一只猫在其中基于 FSM 自主行动（Idle/Wander/Eat/Sleep），与现实时间同步（Day/Dusk/Night），支持点击互动与 localStorage 持久化，并在后台暂停、恢复后进行离线补偿。

---

## 2. 关键参数（冻结）

### 2.1 画面与地图
- 逻辑分辨率：`360 x 640`（竖屏）
- DPR 上限：`min(devicePixelRatio, 2)`（避免高 DPR 爆显存/性能波动）
- Tile：
  - `tileWidth = 64`
  - `tileHeight = 32`
- 地图：`8 x 8` 网格
- 相机：固定视角，不可拖动

> 适配建议：Phaser Scale 使用等比缩放（如 `FIT`），允许留黑边以保持“盆景构图”。

### 2.2 逻辑更新节奏（新增，冻结）
- 固定步长：`fixedTickSec = 1`（所有数值/FSM/离线补偿按秒步进）
- 渲染与逻辑解耦：渲染按帧，逻辑按 tick 运行
- 单帧补算上限：`maxCatchUpTicksPerFrame = 5`（避免恢复时单帧卡顿）

---

## 3. 技术选型与启动方式

### 3.1 技术栈
- 引擎：Phaser 3
- 构建：Vite
- 语言：TypeScript（推荐）

### 3.2 本地启动（脚手架默认）
- `npm install`
- `npm run dev`
- `npm run build`

---

## 4. 目录结构（建议）
```text
/project-root
  ├── index.html
  ├── src/
  │   ├── main.ts                 # Phaser.Game 初始化、全局配置
  │   ├── scenes/
  │   │   └── RoomScene.ts        # 房间主场景：渲染、update、系统协调
  │   ├── entities/
  │   │   ├── Cat.ts              # 猫：FSM、属性、动画、交互
  │   │   └── Furniture.ts        # 家具实例与占格信息
  │   ├── systems/
  │   │   ├── GridMap.ts          # 8x8 网格、阻挡、查询 walkable
  │   │   ├── Pathfinder.ts       # 寻路：MVP 优先 BFS，A* 预留接口
  │   │   ├── SimulationClock.ts  # 固定步长 accumulator + tick 驱动
  │   │   ├── TimeSystem.ts       # day/dusk/night 判断 & 事件
  │   │   ├── Persistence.ts      # localStorage load/save + 离线补偿 + 迁移
  │   │   └── DepthSystem.ts      # 深度排序：depth = y（脚底点）
  │   ├── ui/
  │   │   └── DebugPanel.ts       # 调试面板（可开关）
  │   ├── utils/
  │   │   └── iso.ts              # isoToScreen / screenToIso（如需）
  │   ├── config/
  │   │   ├── gameConfig.ts       # 分辨率、dpr、缩放策略
  │   │   └── contentConfig.ts    # 数值、性格参数、阈值、布局
  │   └── assets/
  │       ├── atlas/
  │       │   ├── cat.atlas.png
  │       │   ├── cat.atlas.json
  │       │   ├── room.atlas.png
  │       │   └── room.atlas.json
  │       ├── floor.png           # 可选：整屋地板单图（推荐）
  │       └── audio/              # 可选
```

---

## 5. 资产规范（voxel 导出 / atlas 打包）

### 5.1 猫（Cat）
- 目标高度：约 `96px`（含耳朵）
- 每帧统一画布：建议 `128 x 128`
- 脚底基准点：所有帧对齐到同一像素（例如 `x=64, y=104`）
- 方向：`N / E / S / W`
- 动画与 FPS（MVP 固定）：
  - `idle_{dir}`：8 帧，FPS = 7
  - `walk_{dir}`：8 帧，FPS = 12
  - `eat_{dir}`：6 帧，FPS = 9
  - `sleep_{dir}`：6 帧，FPS = 5
  - `happy_{dir}`：8 帧，FPS = 14
- 命名（两位序号，避免排序错）：
  - `cat_idle_N_00.png ... cat_idle_N_07.png`
  - 其他动作同理（walk/eat/sleep/happy）

### 5.2 房间（Room）
- 地板：MVP 推荐**整屋地板单图**（减少 draw call，迭代快）
- 家具：
  - Bed：视觉 = 2 格，占格 = 2 格，阻挡 = true
  - Bowl：占格 = 1 格，阻挡 = true
  - Plant：占格 = 1 格，阻挡 = true
  - Carpet：阻挡 = false

### 5.3 Atlas（强烈建议）
至少拆两张图集：
- `cat.atlas.*`（猫帧多）
- `room.atlas.*`（家具等）

---

## 6. 地图占格与交互点（交互点策略：已确定）

### 6.1 Bed（床）
- `occupyTiles`：2 格（阻挡）
- `interactionPoint`：床边一格（walkable）
- 猫去睡觉：目标点 = `interactionPoint`

### 6.2 Bowl（饭盆）
- `occupyTiles`：1 格（阻挡）
- `interactionPoint`：饭盆前一格（walkable）
- 猫去吃饭：目标点 = `interactionPoint`

> 规则：猫永远站在交互点，不进入家具占格范围（避免穿模）。

---

## 7. 系统设计（实现口径）

### 7.1 深度排序（遮挡）
- 统一规则：`depth = spriteFootY`（脚底 y）
- 家具与猫都用同一规则，确保猫绕前后遮挡正确
- 建议：sprite 的 `x,y` 表示脚底点，而不是图片中心

### 7.2 时间与环境（Day / Dusk / Night）
- 时间来源：`new Date()`
- 更新频率：每 30 秒判断一次
- 光照阶段：
  - Day：06:00-18:00
  - Dusk：18:00-21:00
  - Night：21:00-06:00
- 实现方式推荐：全屏 overlay（矩形 + alpha），成本低、移动端稳定

### 7.3 更新循环（新增）
- RoomScene 的 `update(deltaMs)` 只做 accumulator 累加，不直接改数值
- 当 `accumulator >= fixedTickMs` 时，循环执行 `simulateOneTick(1s)`
- 每个 tick 顺序固定：
  - 属性更新（Energy/Hunger/Mood）
  - FSM 决策（含滞回阈值）
  - 行为执行（走路/吃/睡计时推进）
  - 持久化脏标记（按节流触发 save）
- 每帧最多补算 `maxCatchUpTicksPerFrame`，超出部分留到下一帧

### 7.4 生命周期处理（增强）
- 监听：`visibilitychange` + `pagehide` + `pageshow`
- hidden/pagehide：
  - 暂停 scene/tweens/计时器
  - 记录时间戳并立即保存
- visible/pageshow：
  - 计算 `dtMin`，执行离线补偿
  - 立即触发一次 FSM 决策（让猫马上去吃/睡）

---

## 8. 猫 FSM（规则 + 数值 + 性格）

### 8.1 属性范围
- `Energy / Hunger / Mood`：0-100

### 8.2 数值变化（默认）
- 基础漂移（按分钟定义，按 fixed tick 执行）：
  - `Energy -= 0.6 / min`
  - `Hunger += 0.8 / min`
- 等价到 1s tick：
  - `Energy -= 0.01 / tick`
  - `Hunger += 0.0133 / tick`
- Eat（到达饭盆交互点后）：
  - 每 1 秒 `Hunger -= 1`（等价每 10 秒 `-10`），最多 30 秒
- Sleep（到达床交互点后）：
  - 每 1 秒 `Energy += 1.2`（等价每 10 秒 `+12`），最多 60 秒
- Click：
  - `Mood += 5`，cooldown = 2s
- 所有属性每 tick 后 `clamp(0, 100)`

### 8.3 状态优先级（高 -> 低，带滞回）
1) Sleep  
- 进入：`Energy < 25`，或 `Night && Energy < 60`  
- 退出：`Energy >= 75` 或达到睡眠时长上限

2) Eat  
- 进入：`Hunger >= hungerEnter`  
- 退出：`Hunger <= hungerExit`（要求 `hungerExit < hungerEnter`）或达到吃饭时长上限

3) Wander  
- 条件：Idle 持续超过 `wanderInterval`

4) Idle  
- 默认

### 8.4 性格（初始化随机并持久化）
Profile：`calm / curious / greedy`  
参数：
- `wanderIntervalRange`
- `extraActionChance`
- `hungerEnter`
- `hungerExit`

建议默认值（可写入 `contentConfig`）：
- Calm：wander 20-45s / extra 10% / hungerEnter 75 / hungerExit 60
- Curious：wander 8-20s / extra 25% / hungerEnter 80 / hungerExit 65
- Greedy：wander 12-30s / extra 15% / hungerEnter 60 / hungerExit 45

---

## 9. 持久化与离线补偿（后台暂停 + 恢复）

### 9.1 localStorage 键（增强）
- 使用单键：`save.v1`

建议结构：
```ts
type SaveV1 = {
  version: 1;
  updatedAt: number; // ms
  cat: {
    pos: { gx: number; gy: number };
    stats: { energy: number; hunger: number; mood: number };
    personality: "calm" | "curious" | "greedy";
    state: "idle" | "wander" | "eat" | "sleep";
  };
  world: {
    layout: {
      bed: unknown;
      bowl: unknown;
      obstacles: unknown[];
      interactionPoints: unknown[];
    };
  };
  runtime: {
    lastTimestamp: number; // ms
  };
};
```

### 9.2 后台暂停与恢复
- hidden/pagehide：
  - 暂停 scene/tweens/计时器
  - 写入 `runtime.lastTimestamp`
  - 立即保存 `save.v1`
- visible/pageshow：
  - 读取 `runtime.lastTimestamp` -> 计算 `dtMin` -> 离线补偿
  - `dtMin` 上限：720（12 小时）
  - 立即触发一次 FSM 决策

离线补偿公式（分钟）：
- `Energy -= 0.6 * dtMin`
- `Hunger += 0.8 * dtMin`
- clamp 到 0..100

### 9.3 存档迁移（可选但推荐）
- 若存在旧多键（`cat.pos` / `cat.stats` / `cat.personality` / `world.layout` / `meta.lastTimestamp`）且不存在 `save.v1`：
  - 首次启动时组装为 `save.v1`
  - 写入后删除旧键

---

## 10. 配置驱动（contentConfig.ts 建议）
把可调参数集中管理，Codex 改配置不改逻辑：
- tile 参数
- bed/bowl 初始位置（occupyTiles + interactionPoint）
- personality 配置（含 `hungerEnter/hungerExit`）
- stats 变化速率（按分钟定义）
- `fixedTickSec`、`maxCatchUpTicksPerFrame`
- day/dusk/night overlay alpha
- persistence：`saveKey`、`saveVersion`
- debug：`enabled`、`toggleKey`

---

## 11. 开发顺序（最小可行路径）

### Milestone 1：能看到房间 + 资源能加载
- Phaser 初始化、竖屏适配、DPR cap
- floor/bed/bowl 正确显示
- depth sorting 生效（至少可观察）

### Milestone 2：猫能走（Wander）+ 固定步长
- Cat 实体 + walk 动画（可先用几何色块）
- GridMap + Pathfinder（MVP 用 BFS）
- `SimulationClock` 跑通（1s tick）
- 猫随机 wander 到可走点

### Milestone 3：Eat / Sleep（交互点策略 + 滞回）
- bed/bowl occupyTiles + interactionPoint 生效
- Hunger/Energy 驱动状态切换
- 进入/退出阈值生效（避免状态抖动）

### Milestone 4：时间滤镜 + 生命周期 + 离线补偿
- overlay 随时间切换
- `visibilitychange/pagehide/pageshow`：暂停/恢复 + dt 补偿
- 单键 `save.v1` 持久化与（可选）旧存档迁移

### Milestone 5：点击互动 + 调试面板 + 资源替换
- 点击猫触发 happy 动画 + 气泡 + cooldown
- DebugPanel 显示 state/target/stats/dt
- 几何色块替换为 atlas（cat/room）

---

## 12. 验收清单（MVP）
- [ ] 猫能在 8x8 可走区域随机游荡，避开阻挡物
- [ ] Hunger 高会去饭盆交互点吃饭（Hunger 下降）
- [ ] Energy 低或夜晚倾向会去床交互点睡觉（Energy 上升）
- [ ] 遮挡正确：猫走到床前后不会穿模、层级对
- [ ] 切后台 10 分钟回来：状态按离线补偿变化，且猫会立刻做决策
- [ ] `visibilitychange/pagehide/pageshow` 任一触发都不会丢补偿
- [ ] FSM 在阈值附近不会频繁来回切换（滞回有效）
- [ ] 持久化为单键 `save.v1`，重启后可完整恢复
- [ ] 点击猫：happy 动画 + 气泡出现 + 2 秒 cooldown
- [ ] DebugPanel 可开关，显示与真实状态一致

---

## 13. 给 Codex 的任务描述模板（可复制）
1) 用 Phaser 官方 `template-vite-ts` 初始化项目（保持默认热更新）。  
2) 按上述目录创建模块：RoomScene、Cat、GridMap、Pathfinder、SimulationClock、TimeSystem、Persistence、DepthSystem、DebugPanel。  
3) 先用几何色块跑通：floor（菱形）、bed（2格阻挡）、bowl（1格阻挡）、cat（圆/方块）。  
4) 实现 isoToScreen + depth=footY。  
5) 实现固定步长（1s tick）并让所有属性/FSM 在 tick 中推进。  
6) 实现 FSM（Idle/Wander/Eat/Sleep）+ 性格配置（hungerEnter/hungerExit）+ 滞回阈值。  
7) 实现单键 `save.v1` 持久化 + visibilitychange/pagehide/pageshow 暂停恢复 + 离线补偿。  
8) 最后替换为 atlas 资源（cat/room），并接入 DebugPanel 便于调参。  

---
