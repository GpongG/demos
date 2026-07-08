# 大富翁小游戏 — 技术文档

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [核心功能实现](#4-核心功能实现)
5. [Bug 修复记录](#5-bug-修复记录)
6. [简历可用内容](#6-简历可用内容)

---

## 1. 项目概述

一个基于 **Vue 3** 的简化版大富翁棋盘小游戏。单玩家在 6×6 的棋盘上掷骰走棋，每个格子触发不同效果：奖励弹窗、后退、返回原点等。支持一键 10 连快速游玩。

### 功能列表

- **🎲 掷骰走棋**：点击掷骰子，棋子逐格移动，循环走棋（超出 19 回到 0）
- **🎁 奖励格**：走到奖励格弹出祝贺弹窗（6 个不同奖励）
- **⏪ 后退格**：走到后退格自动后退 2-3 步
- **🔙 返回原点**：走到返回格自动回到起点
- **⚡ 一键 10 连**：快速连续执行 10 回合，结束后弹出汇总面板
- **📋 游戏记录**：左侧面板滚动显示操作历史

### 文件结构

```
src/
├── composables/
│   └── useMonopolyGame.ts     # 游戏核心逻辑（棋盘数据、状态机、回合逻辑）
└── views/
    └── monopoly/
        ├── Demo.vue            # 游戏 UI（棋盘渲染、骰子交互、弹窗）
        └── README.md           # 本文档
```

---

## 2. 技术栈

| 层面 | 技术 |
|------|------|
| **前端框架** | Vue 3 (`<script setup lang="ts">`) |
| **构建工具** | Vite 5 |
| **语言** | TypeScript 5 (strict 模式) |
| **路由** | Vue Router 4 (lazy loading) |
| **样式方案** | Scoped CSS + CSS 变量（深色主题） |
| **包管理** | pnpm |
| **状态管理** | Vue composable（无 Pinia/Vuex） |

### 关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 棋盘渲染 | CSS Grid 6×6 | 零依赖，响应式布局友好 |
| 格子定位 | `grid-row` / `grid-column` | 精确定位 20 个外围格，中心镂空 |
| 动画 | CSS @keyframes + JS delay | 轻量无额外依赖 |
| 弹窗 | Teleport to body | 避免 z-index 层级问题 |
| 游戏逻辑 | 独立 composable | 与 UI 解耦，可测试 |

---

## 3. 架构设计

### 3.1 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                    Demo.vue                              │
│  ┌───────────────┐  ┌────────────────────────────────┐  │
│  │   棋盘 (左)    │  │        右侧面板                │  │
│  │  ┌─────────┐  │  │  ┌──────────┐ ┌───────────┐   │  │
│  │  │ 6×6 Grid│  │  │  │ 骰子区域  │ │ 当前位置  │   │  │
│  │  │ 20 格   │  │  │  │ [掷骰子]  │ │ 格子信息  │   │  │
│  │  │ + 棋子   │  │  │  │ [一键10连]│ │           │   │  │
│  │  └─────────┘  │  │  └──────────┘ └───────────┘   │  │
│  └───────────────┘  │  ┌────────────────────────┐    │  │
│                     │  │   游戏记录 (滚动)       │    │  │
│                     │  └────────────────────────┘    │  │
│                     └────────────────────────────────┘  │
│                              │                           │
│                              ▼                           │
│              ┌──────────────────────────────┐            │
│              │    useMonopolyGame            │            │
│              │  (棋盘数据 / 状态 / 回合逻辑) │            │
│              └──────────────────────────────┘            │
└─────────────────────────────────────────────────────────┘
                         │
                         ▼
              ┌──────────────────────┐
              │  Teleport 弹窗       │
              │  ├─ 奖励弹窗         │
              │  └─ 10连汇总弹窗     │
              └──────────────────────┘
```

### 3.2 数据流

```
用户点击"掷骰子"
    → takeTurn()
        → rollDice()        # 骰子动画 (60ms × 8 帧)
        → moveForward()     # 逐格前进 (150ms/格)
        → handleLanding()   # 落地判定
            ├─ reward → rewardModal.visible = true
            ├─ backward → moveBackward()
            └─ return → returnToStart()
    → 渲染更新
```

### 3.3 棋盘定位方案

6×6 网格中外围 20 格顺时针排列：

```
 0🏁   1🏪   2🎁   3⏪   4🧃   5🎪
  🧑←  ←  ←  ←  ←  ←  ←  ←  ←  ←  │
19🎊   ↑                   ↓   6📚
18🕹️   ↑   中心区域         ↓   7🔙
17🔙   ↑   (2-5行,2-5列)   ↓   8☕
16🏋️   ↑                   ↓   9🎊
  │→  →  →  →  →  →  →  →  →  →  │
15🎡  14🎬  13🎁  12🍞  11⏪  10💐
```

每个格子通过 `grid-row` / `grid-column` 在 `cellPositions` 映射表中精确定位。

---

## 4. 核心功能实现

### 4.1 棋盘渲染

```vue
<div class="board">
  <!-- 中心装饰 -->
  <div class="board-center" style="grid-row: 2/6; grid-column: 2/6">...</div>

  <!-- 外围格子 -->
  <div
    v-for="cell in cells"
    :key="cell.id"
    class="cell"
    :style="{
      gridRow: cellPositions[cell.id].row,
      gridColumn: cellPositions[cell.id].col,
      background: cellColorMap[cell.type],
    }"
  >
    <div class="cell-emoji">{{ cell.emoji }}</div>
    <div class="cell-name">{{ cell.name }}</div>
    <div v-if="isPlayerHere" class="player-piece">🧑</div>
  </div>
</div>
```

棋盘使用 `display: grid; grid-template-columns: repeat(6, 80px)` 实现 6×6 网格。中心区域（2-5 行、2-5 列）展示装饰内容，外围 20 格通过 `grid-row`/`grid-column` 精确放置。

### 4.2 格子系统

4 种格子类型在 `useMonopolyGame` 的 `CELLS` 数组中定义：

```typescript
const CELLS: Cell[] = [
  { id: 0,  type: 'start',    name: '起点',       emoji: '🏁' },
  { id: 2,  type: 'reward',   name: '奖金红包',   emoji: '🎁', rewardText: '获得奖金 $200', rewardEmoji: '💰' },
  { id: 3,  type: 'backward', name: '时光倒流',   emoji: '⏪', steps: 2 },
  { id: 7,  type: 'return',   name: '返回原点',   emoji: '🔙' },
  // ...共 20 格
]
```

每种类型有独立的配色和边框色。

### 4.3 回合流程

```typescript
async function takeTurn(fast = false): Promise<TurnResult> {
  // 1. 掷骰子
  const dice = fast ? await rollDiceFast() : await rollDice()
  // 2. 前进
  await moveForward(dice, fast)
  // 3. 落地处理
  const result = fast ? handleLandingMulti(pos) : handleLanding(pos)
  // 4. 处理特殊效果
  if (result.triggeredBackward) await moveBackward(steps, fast)
  if (result.triggeredReturn) await returnToStart(fast)
  return result
}
```

`fast` 参数控制是否为多连模式，多连模式下骰子动画和移动动画均加速，且奖励不弹窗。

### 4.4 一键 10 连

```typescript
async function takeMultiTurns(count: number) {
  isMultiRolling.value = true
  const summary = { totalTurns: count, rewardCount: 0, ... }

  for (let i = 0; i < count; i++) {
    const dice = await rollDiceFast()           // 快速掷骰
    await moveForward(dice, true)               // 快速移动
    const result = handleLandingMulti(pos)      // 不弹窗
    // 累计统计
    if (result.triggeredReward) summary.rewardCount++
    if (result.triggeredBackward) await moveBackward(steps, true)
    if (result.triggeredReturn) await returnToStart(true)
  }

  multiRollSummary.value = summary
  isMultiRolling.value = false
}
```

10 连期间：
- 骰子动画从 480ms 缩短至 150ms
- 每格移动从 150ms 缩短至 60ms
- 奖励格不弹窗，仅累计计数
- 按钮显示 `进行中 (x/10)` 并 disabled

### 4.5 弹窗系统

使用 `<Teleport to="body">` 将弹窗渲染到 body 层级，避免父容器 overflow 或 z-index 影响：

```vue
<Teleport to="body">
  <div v-if="rewardModal.visible" class="modal-overlay" @click.self="close">
    <div class="reward-modal">
      <div class="reward-emoji">{{ modal.emoji }}</div>
      <div class="reward-text">{{ modal.text }}</div>
      <button @click="close">太好了！🎉</button>
    </div>
  </div>
</Teleport>
```

弹窗入场使用 `scaleIn` CSS 动画（0.3s 缩放），奖励 emoji 持续弹跳。

### 4.6 循环走棋算法

```typescript
// 前进（循环）
playerPosition.value = (playerPosition.value + 1) % TOTAL_CELLS

// 后退（循环）
playerPosition.value = (playerPosition.value - 1 + TOTAL_CELLS) % TOTAL_CELLS

// 返回起点
while (playerPosition.value !== 0) {
  playerPosition.value = (playerPosition.value - 1 + TOTAL_CELLS) % TOTAL_CELLS
}
```

位置超出 0-19 范围时自动循环，经过起点时有提示。

---

## 5. Bug 修复记录

### Bug 1: Composable 返回值在模板中错误使用 `.value`

**问题描述：**

10 连掷完成后弹出汇总面板时，控制台报错：

```
TypeError: Cannot read properties of undefined (reading '10')
    at Proxy._sfc_render (Demo.vue:492:57)
```

**原因分析：**

`useMonopolyGame` composable 返回的 `cells` 是一个静态常量数组（`const CELLS: Cell[]`），而非 `ref` 或 `computed`。但在模板中错误地使用了 `.value` 访问：

```vue
<!-- ❌ 错误：cells 是普通数组，没有 .value -->
<span>{{ game.cells.value[finalPosition]?.emoji }}</span>
```

当 10 连完成、`multiRollSummary` 被设置后，Vue 重新渲染模板，执行到 `game.cells.value[10]`（`finalPosition` 恰好为 10）时，`game.cells.value` 为 `undefined`，触发 `Cannot read properties of undefined (reading '10')`。

**修复方案：**

去除 `cells` 和 `totalCells` 模板访问中的 `.value`，因为它们不是 ref：

```vue
<!-- ✅ 正确：直接访问数组 -->
<span>{{ game.cells[finalPosition]?.emoji }}</span>
```

涉及修改的位置：
- `v-for="cell in game.cells.value"` → `v-for="cell in game.cells"`
- `game.cells.value[multiRollSummary.value.finalPosition]?.emoji` → `game.cells[...]?.emoji`

**经验教训：**

- Composable 的返回值中，只有 `ref()` / `computed()` / `readonly(ref())` 创建的值需要在模板中使用 `.value`
- 静态常量、普通变量直接返回即可，模板中直接访问不使用 `.value`
- 在 `<script setup>` 中引入整个 composable 对象（`const game = useXxx()`）时，需特别注意每个返回值的类型

---

## 6. 简历可用内容

### 项目描述

大富翁小游戏是一个基于 Vue 3 + TypeScript 的前端棋盘游戏 Demo。玩家在 6×6 CSS Grid 棋盘上掷骰走棋，格子触发奖励弹窗、后退、返回原点等不同效果。支持一键 10 连快速游玩，包含完整的游戏状态机管理、异步动画编排和响应式 UI 交互。

### 技术栈

| 类别 | 技术 |
|------|------|
| **前端框架** | Vue 3 (Composition API, `<script setup>`) |
| **开发语言** | TypeScript 5 (strict 模式) |
| **构建工具** | Vite 5 |
| **路由** | Vue Router 4 (lazy loading) |
| **样式方案** | Scoped CSS + CSS 变量（暗色主题） |
| **状态管理** | Composable 模式（无外部依赖） |
| **包管理** | pnpm |

### 项目职责

1. **架构设计**：将游戏逻辑封装为独立 `useMonopolyGame` composable，与 UI 视图完全解耦，状态集中管理，职责清晰
2. **棋盘渲染**：使用 CSS Grid 6×6 配合 `grid-row`/`grid-column` 实现 20 格外围环形布局，中心镂空，零依赖实现复杂棋盘
3. **游戏状态机**：设计 `ready → rolling → moving → result` 四阶段状态机，精确控制用户交互时机，防止重复操作
4. **异步动画编排**：基于 `async/await` + `delay()` 实现骰子跳动、逐格移动、后退/返回等连贯动画，支持普通/快速双模式切换
5. **批量操作模式**：实现一键 10 连功能，包括快速模式切换、结果汇总统计、UI 互斥状态管理（按钮 disabled + 进度展示）
6. **弹窗系统**：使用 Vue Teleport 将奖励弹窗和 10 连汇总面板渲染到 body 层级，`scaleIn` 入场动画提升用户体验
7. **Bug 排查**：定位并修复 `.value` 误用导致的运行时渲染崩溃，加深了对 Vue 3 响应式系统和模板编译的理解

### 项目亮点

1. **CSS Grid 棋盘布局**：6×6 CSS Grid 精确排列 20 个外围格子，中心镂空，纯 CSS 零依赖
2. **异步游戏循环**：`async/await` + `delay()` 实现动画驱动的回合流程，支持双速模式
3. **Composable 架构**：游戏逻辑与 UI 完全解耦，状态集中管理，可测试性强
4. **批量操作模式**：10 连功能展示批量操作架构 — 快速模式、结果汇总、互斥状态管理
5. **Vue Teleport 弹窗**：避免层叠上下文问题，入场动画流畅

### 关键词

Vue 3 Composition API · TypeScript · CSS Grid · 游戏开发 · 状态机 · 动画编排 · 异步流程控制

---

*最后更新: 2026-07-08*
