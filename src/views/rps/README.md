# 剪刀石头布实时对战 — 技术文档

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [WebSocket 消息协议](#4-websocket-消息协议)
5. [核心功能实现](#5-核心功能实现)
6. [Bug 修复记录](#6-bug-修复记录)
7. [简历可用内容](#7-简历可用内容)

---

## 1. 项目概述

一个基于 **WebSocket** 的剪刀石头布（Rock-Paper-Scissors）实时对战 Demo。玩家可以输入昵称加入匹配队列，系统自动配对对手，进行三局两胜制的实时对战。服务端负责匹配调度、回合裁决和结果广播，客户端实现完整的对战交互 UI。

### 功能列表

- **实时匹配**：双玩家先后加入队列，服务端自动匹配建房间
- **回合对战**：5 秒准备倒计时 → 出拳选择（🪨📄✂️）→ 结果揭晓
- **三局两胜**：先赢 2 局者胜，比分实时更新
- **出拳超时**：10 秒未出拳自动判负
- **对手断线**：对方断开连接自动获胜
- **再来一局**：游戏结束后双方确认可重新开局
- **对战日志**：完整记录每回合对战过程

### 文件结构

```
server/
├── games/
│   └── rps.ts              # RPS 游戏引擎（匹配队列、房间管理、回合裁决）
└── index.ts                 # 服务端入口（集成 RPS 消息路由）

src/
├── composables/
│   └── useRPSGame.ts        # 客户端游戏状态管理（封装 useWebSocket）
└── views/
    └── rps/
        ├── Demo.vue         # 对战 UI（匹配/出拳/结果/GameOver 四面板）
        └── README.md        # 本文档
```

---

## 2. 技术栈

| 层面 | 技术 |
|------|------|
| **前端框架** | Vue 3 (`<script setup lang="ts">`) |
| **构建工具** | Vite 5 |
| **语言** | TypeScript 5 (strict 模式) |
| **路由** | Vue Router 4 (lazy loading) |
| **WebSocket 客户端** | 原生 WebSocket API（封装于 `useWebSocket` composable） |
| **WebSocket 服务端** | `ws` 库（v8） |
| **HTTP 服务端** | Express 5（与 WebSocket 共享 HTTP Server） |
| **运行环境** | Node.js + `tsx`（TypeScript 直接执行） |
| **样式方案** | Scoped CSS + CSS 变量（深色主题） |
| **包管理** | pnpm |

### 关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 消息协议 | JSON `{ type, payload }` | 结构化通信，便于扩展新消息类型 |
| 游戏规则 | 三局两胜制 | 平衡单局运气成分与对战时长 |
| 出拳超时 | 10 秒 | 给予玩家合理思考时间，防止无限等待 |
| 出拳 UI | Emoji 按钮 + CSS 动画 | 轻量无需 Canvas/Three.js，聚焦 WebSocket 通信演示 |
| 状态管理 | Vue composable | 模块级响应式状态，无需 Pinia/Vuex |
| 部署方式 | 单服务器共享 HTTP + WS 端口 | 简化部署，Vite proxy 统一管理前端/后端 |

---

## 3. 架构设计

### 3.1 整体架构

```
┌─────────────────────────────────────────────────────────────┐
│                   浏览器 A (玩家A)                           │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Demo.vue ──→ useRPSGame (状态机) ──→ useWebSocket   │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────┬───────────────────────────────────┘
                          │ WebSocket (JSON)
                          ▼
┌─────────────────────────────────────────────────────────────┐
│               Vite Dev Server (:3000)                        │
│               proxy /ws → ws://localhost:3002                │
└─────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│              Express + WebSocket 混合服务器 (:3002)          │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  ws.on('message')                                     │   │
│  │    ├── JSON.parse → type startsWith("rps:")?          │   │
│  │    │     └── RPSGameManager.handleMessage(ws, msg)    │   │
│  │    └── 原有逻辑 (heartbeat/broadcast/echo)            │   │
│  │                                                       │   │
│  │  ws.on('close')                                       │   │
│  │    └── RPSGameManager.onDisconnect(ws)                │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                   浏览器 B (玩家B)                           │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 客户端状态机

```
       ┌────────────────────────────────────────────┐
       │                                            │
       ▼                                            │
    ┌──────┐   joinQueue()   ┌───────────┐          │
    │ idle │ ─────────────→  │ matching  │          │
    └──┬───┘                 └─────┬─────┘          │
       │                           │ matched        │
       │                     ┌─────▼──────┐         │
       │                     │  countdown  │        │
       │                     └─────┬──────┘         │
       │                           │ 5s countdown   │
       │                     ┌─────▼──────┐         │
       │                     │  choosing   │        │
       │                     └─────┬──────┘         │
       │                           │ both chose     │
       │                     ┌─────▼──────┐         │
       │                     │   result    │────────┘
       │                     └─────┬──────┘ (round < 2 wins)
       │                           │ 2 wins
       │                     ┌─────▼──────┐
       │                     │  gameOver   │
       │                     └─────┬──────┘
       │                           │ restart / quit
       └───────────────────────────┘
```

### 3.3 服务端游戏管理器

`RPSGameManager` 类维护三个核心数据结构：

```
RPSGameManager
├── matchingQueue: WebSocket[]        // 匹配队列
├── rooms: Map<string, RPSRoom>       // 游戏房间
│   └── RPSRoom
│       ├── id: string
│       ├── players: [Player, Player]
│       ├── currentRound: number
│       ├── rounds: Round[]
│       ├── state: 'playing' | 'finished'
│       ├── roundTimer: Timeout (10s 出拳超时)
│       └── countdownInterval: Interval (1s 倒计时)
└── wsToPlayer: Map<WebSocket, { roomId, index }>
```

匹配流程：
1. 玩家发送 `rps:join` → 加入 `matchingQueue`
2. `tryMatch()` 检查队列 ≥ 2 人 → 取出两人创建 `RPSRoom`
3. 发送 `rps:matched` 通知双方
4. 5 秒倒计时 → 进入出拳阶段
5. 双方出拳后裁决 / 10 秒超时判决 → 发送 `rps:round_result`
6. 检查是否有人达到 2 分 → 是则 `endGame()`，否则继续下一回合

---

## 4. WebSocket 消息协议

所有消息采用 JSON 格式：`{ type: string, payload: object }`。

### 客户端 → 服务端

| type | payload | 说明 |
|------|---------|------|
| `rps:join` | `{ name: string }` | 加入匹配队列 |
| `rps:leave` | `{}` | 退出匹配队列 |
| `rps:choice` | `{ choice: 'rock'\|'paper'\|'scissors' }` | 提交出拳 |
| `rps:restart` | `{}` | 请求下一局 |
| `rps:quit` | `{}` | 退出当前房间 |

### 服务端 → 客户端

| type | payload | 说明 |
|------|---------|------|
| `rps:waiting` | `{ message }` | 正在匹配中 |
| `rps:matched` | `{ roomId, opponent: { name }, round }` | 匹配成功，游戏开始 |
| `rps:countdown` | `{ remaining }` | 倒计时（5→0） |
| `rps:choose` | `{ timeout, round }` | 出拳阶段开始 |
| `rps:opponent_ready` | `{}` | 对手已出拳 |
| `rps:round_result` | `{ myChoice, opponentChoice, result, scores, round }` | 回合结果 |
| `rps:game_over` | `{ winner, finalScores, rounds }` | 整局结束 |
| `rps:opponent_left` | `{ message }` | 对手断开连接 |
| `rps:restarted` | `{ message }` | 新的一局开始 |
| `rps:error` | `{ message }` | 错误信息 |

### 消息路由

服务端在 `ws.on('message')` 中先尝试 `JSON.parse`，若 `type` 以 `rps:` 开头则转发给 `RPSGameManager.handleMessage()`，否则按原有逻辑处理（心跳检测/广播/回显）。非 RPS 消息不受影响。

---

## 5. 核心功能实现

### 5.1 实时匹配系统

匹配系统基于一个先入先出的 `WebSocket[]` 队列。当队列长度 ≥ 2 时，自动取出前两名玩家创建游戏房间。每个房间有唯一 ID（随机 6 位字母数字），服务端通过 `wsToPlayer` WeakMap 追踪每个 WebSocket 归属的房间和角色（index 0/1）。

**关键代码**（`server/games/rps.ts`）：
```typescript
private tryMatch() {
  while (this.matchingQueue.length >= 2) {
    const ws1 = this.matchingQueue.shift()!
    const ws2 = this.matchingQueue.shift()!
    // 创建房间、发送 rps:matched、开始倒计时
  }
}
```

断线处理：`onDisconnect(ws)` 检查该连接是否在队列或房间中，若在房间中则通知对手 `rps:opponent_left` 并清理房间。

### 5.2 回合裁决逻辑

裁决规则：`rock > scissors > paper > rock`，相同为平局。

```typescript
function determineWinner(c1: Choice, c2: Choice): 'p1' | 'p2' | 'draw' {
  if (c1 === c2) return 'draw'
  if ((c1 === 'rock' && c2 === 'scissors') ||
      (c1 === 'scissors' && c2 === 'paper') ||
      (c1 === 'paper' && c2 === 'rock')) return 'p1'
  return 'p2'
}
```

三局两胜检查：每回合结束后检查 `player.roundScore >= 2`，若达成则调用 `endGame()`，否则递增 `currentRound` 并开始下一轮。

### 5.3 出拳超时处理

每回合出拳阶段设置 10 秒定时器：
- 双方都未出拳 → 平局（draw）
- 一方未出拳 → 已出拳方获胜（详见 Bug 修复 #1）
- 双方都已出拳 → 取消定时器，立即裁决

### 5.4 客户端状态机 (`useRPSGame.ts`)

composable 内部封装 `useWebSocket`，通过 `location.host` 动态构造 WebSocket URL（适配 Vite proxy）。服务器消息通过 `onMessage` 回调注入，解析 JSON 后根据 `type` 分发到不同处理函数，更新响应式状态。

关键响应式状态：
- `phase` — 当前游戏阶段（驱动 UI 显示对应面板）
- `scores` — 双方分数（自动响应更新计分板）
- `countdown` — 倒计时数字（驱动大号数字动画）
- `messages` — 对战日志（最多保留 50 条）

### 5.5 前端 UI

Demo.vue 包含四个条件渲染面板，由 `phase` 状态驱动：

| phase | 面板 | 关键交互 |
|-------|------|---------|
| `idle` | 匹配面板 | 昵称输入 + 开始匹配按钮 |
| `matching` | 等待面板 | 旋转加载动画 + 取消匹配按钮 |
| `countdown` | 对战面板 | 大号数字倒计时 + 计分板 |
| `choosing` | 对战面板 | 三个 Emoji 出拳按钮 |
| `result` | 对战面板 | 双方出拳展示 + 胜负文字 |
| `gameOver` | 结束面板 | 最终比分 + 再来一局/退出按钮 |

---

## 6. Bug 修复记录

### Bug #1: 超时时 winnerIndex 未传递导致双方都判负

**现象**：玩家出拳超时后，已出拳的玩家也被判负（"❌ 负"），而不是判胜。

**复现步骤**：
1. 玩家 A 出拳（石头）
2. 等待 10 秒，玩家 B 未出拳
3. 结果显示双方都"❌ 负"，分数不变

**根因**：`handleRoundTimeout()` 调用 `finalizeRound()` 时未传递 `winnerIndex` 参数。

```typescript
// ❌ 错误代码
} else if (p1Choice === null) {
  this.finalizeRound(room, null, p2Choice!, 'lose')  // winnerIndex 未传
} else if (p2Choice === null) {
  this.finalizeRound(room, p1Choice!, null, 'win')   // winnerIndex 未传
}
```

`finalizeRound` 内部通过 `winnerIndex` 计算每个玩家的胜负：
```typescript
const getResultForPlayer = (index: number): RoundResult => {
  if (result === 'draw') return 'draw'
  return winnerIndex === index ? 'win' : 'lose'  // winnerIndex 为 undefined 时永远 false
}
```

**修复**：在超时处理中明确指定 `winnerIndex`（已出拳方的索引）：
```typescript
// ✅ 正确代码
} else if (p1Choice === null) {
  this.finalizeRound(room, null, p2Choice!, 'win', 1)   // p2 获胜
} else if (p2Choice === null) {
  this.finalizeRound(room, p1Choice!, null, 'win', 0)   // p1 获胜
}
```

### Bug #2: `sendToBoth` 第三个参数传入对象而非函数

**现象**：玩家匹配成功后，倒计时结束进入出拳阶段时服务端崩溃，错误信息 `TypeError: makePayload is not a function`。

**根因**：`sendToBoth` 函数签名要求第三个参数是 `(index: number) => Record<string, unknown>` 类型的工厂函数，用于为不同玩家生成不同的 payload（例如区分"我方"和"对方"视角）。但在 `startChoicePhase` 中，传入了一个普通对象而非函数。

```typescript
// 函数签名
function sendToBoth(room: RPSRoom, type: string,
  makePayload: (index: number) => Record<string, unknown>)

// ❌ 错误调用 — 传入了对象
sendToBoth(room, 'rps:choose', {
  timeout: 10,
  message: '请出拳！',
})

// ✅ 正确调用 — 传入箭头函数
sendToBoth(room, 'rps:choose', () => ({
  timeout: 10,
  message: '请出拳！',
}))
```

**修复**：将所有 `sendToBoth` 调用改为箭头函数形式。这是一个 TypeScript 编译时无法捕获的运行时报错（因为 `tsx` 运行时类型擦除），需要在代码审查中特别注意。

### Bug #3: 回合号未在客户端同步更新

**现象**：第二回合开始时，UI 仍然显示"第 1 回合"。

**根因**：客户端 `useRPSGame` composable 中的 `currentRound` 只在 `rps:matched` 消息中初始化（设为 1），后续回合的 `rps:choose` 消息未携带 `round` 字段，客户端也未更新该值。

**修复**（两处修改）：

**服务端** — `startChoicePhase()` 在 `rps:choose` 消息中加入回合号：
```typescript
sendToBoth(room, 'rps:choose', () => ({
  timeout: 10,
  message: '请出拳！',
  round: room.currentRound,   // ✨ 新增
}))
```

**客户端** — `rps:choose` 处理函数更新 `currentRound`：
```typescript
case 'rps:choose':
  phase.value = 'choosing'
  currentRound.value = (payload.round as number) || currentRound.value  // ✨ 新增
  // ...
```

---

## 7. 简历可用内容

### 项目描述

**剪刀石头布实时对战系统**（WebSocket Real-Time RPS Game）

基于 WebSocket 实现的实时多人对战游戏系统，支持玩家匹配、实时出拳、回合裁决和结果广播。服务端采用 Node.js + `ws` 库实现游戏引擎（匹配队列、房间管理、三局两胜制裁决），客户端使用 Vue 3 composable 封装 WebSocket 通信与状态机驱动 UI。系统支持 10 秒出拳超时判负、对手断线检测、再来一局等功能，消息协议采用统一 JSON 格式。

### 技术栈

| 类别 | 技术 |
|------|------|
| **前端** | Vue 3 (Composition API + `<script setup>`), TypeScript (strict), Vite 5, Vue Router 4 |
| **后端** | Node.js, Express 5, `ws` 库 (WebSocket Server) |
| **协议** | 自定义 JSON 消息协议 (`{ type, payload }`) |
| **工具** | `tsx` (TypeScript 直接执行), pnpm |
| **构建** | Vite proxy (WebSocket 代理 `/ws` → `ws://localhost:3002`) |

### 项目职责

- **架构设计**：设计并实现客户端-服务端全双工通信的 WebSocket 消息协议，涵盖 6 种上行和 10 种下行消息类型
- **游戏引擎开发**：实现服务端 `RPSGameManager`，包含匹配队列调度、游戏房间生命周期管理、回合裁决算法（rock > scissors > paper > rock）和三局两胜积分逻辑
- **状态管理**：封装 `useRPSGame` composable，以有限状态机（`idle → matching → countdown → choosing → result → gameOver`）驱动 UI 面板切换
- **超时处理**：实现 10 秒出拳超时检测 + 5 秒准备倒计时，使用 `setTimeout` / `setInterval` 精确控制回合节奏
- **断线容错**：处理 WebSocket `close` 事件，自动清理匹配队列和游戏房间，通知对手获得胜利
- **Bug 修复**：排查并修复 3 个关键 Bug（winnerIndex 未传递导致双方判负、sendToBoth 参数类型错误、客户端回合号未同步更新）
- **UI/UX**：使用 Emoji + CSS 动画实现对战交互界面，支持暗色主题，无需图形库即可获得良好的视觉反馈

### 亮点

> 设计并实现了一个基于 WebSocket 的实时对战游戏系统，从零搭建服务端游戏引擎与客户端状态管理，独立排查并修复了多个并发交互相关的深层 Bug，积累了 WebSocket 全双工通信、有限状态机设计和 Node.js 实时应用的实战经验。
