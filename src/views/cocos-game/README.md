# Cocos 游戏集成 — 技术文档

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [核心功能实现](#4-核心功能实现)
5. [集成指南](#5-集成指南)
6. [简历可用内容](#6-简历可用内容)
7. [文件结构](#7-文件结构)

---

## 1. 项目概述

一个基于 **Vue 3** 的 Cocos Creator HTML5 游戏集成 Demo，演示如何在 WebView/iframe 中嵌入 Cocos 构建的游戏，并实现宿主与游戏之间的双向通信。

### 功能列表

- **📦 游戏加载流程**：模拟 Cocos 引擎初始化、资源加载、启动就绪的完整过程
- **🎮 翻牌配对游戏**：Canvas 2D 渲染的 4×2 记忆翻牌，支持点击交互、翻牌动画、配对判定
- **⏸ 生命周期控制**：宿主通过 postMessage 向游戏发送 暂停/恢复/重置 指令
- **📊 实时数据同步**：游戏主动上报得分、步数、配对进度、游戏状态至宿主
- **💬 通信日志**：可视化展示宿主与游戏之间的每条 postMessage 收发记录
- **📖 集成指南**：内置 Cocos Creator 构建产物接入 WebView 的四步流程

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
| **游戏渲染** | Canvas 2D（模拟 Cocos Creator 构建产物） |
| **通信机制** | `window.postMessage` |
| **状态管理** | Composable 模式（无外部依赖） |

### 关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 游戏嵌入方式 | `<iframe>` | 隔离运行环境，与宿主应用互不干扰 |
| 通信协议 | `postMessage` | 跨域安全，兼容 WebView 环境 |
| 游戏引擎 | Canvas 2D 模拟 | 零外部依赖，模拟 Cocos 生命周期 |
| 宿主管理 | `useCocosGame` composable | 与 UI 解耦，可测试性强 |
| 日志记录 | 响应式数组 + readonly | 自动触发视图更新 |

---

## 3. 架构设计

### 3.1 整体架构

```
┌──────────────────────────────────────────────────────────────────┐
│                         Demo.vue (宿主)                          │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  状态栏 (阶段 / 计时 / 得分)                                │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │  游戏面板                                                    │  │
│  │  ┌──────────────────────────────────────────────────────┐  │  │
│  │  │  <iframe src="/cocos-game/index.html">               │  │  │
│  │  │  ┌──────────────────────────────────────────────┐  │  │  │
│  │  │  │  模拟 Cocos 游戏 (Canvas 2D 翻牌配对)         │  │  │  │
│  │  │  │  加载 → 翻牌 → 配对 → 通关                   │  │  │  │
│  │  │  └──────────────────────────────────────────────┘  │  │  │
│  │  └──────────────────────────────────────────────────────┘  │  │
│  │  控制栏 (加载 / 开始 / 暂停 / 恢复 / 重置)                 │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │  游戏数据面板 (得分 / 步数 / 配对 / 用时)                  │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │  通信日志面板 (📤 postMessage 收发记录)                    │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │  集成指南 (四步接入教程)                                    │  │
│  └────────────────────────────────────────────────────────────┘  │
│                           │                                      │
│              ┌────────────┴────────────┐                         │
│              │   useCocosGame          │                        │
│              │  (生命周期 / 通信 / 日志)│                       │
│              └─────────────────────────┘                         │
└──────────────────────────────────────────────────────────────────┘
```

### 3.2 通信流程

```
┌─────────────────────────┐          postMessage          ┌─────────────────────────┐
│   宿主 (Demo.vue)        │ ◄─────────────────────────►  │   游戏 (iframe)          │
│                          │                               │                          │
│  useCocosGame            │                               │  Canvas 翻牌游戏          │
│  ┌───────────────────┐  │                               │  ┌───────────────────┐  │
│  │ postToGame(action) │──┼───────────────────────────────┼─►│ handleHostCommand │  │
│  │  "pause"           │  │                               │  │  pause/resume/    │  │
│  │  "resume"          │  │                               │  │  reset/get-state  │  │
│  │  "reset"           │  │                               │  └───────────────────┘  │
│  │  "get-state"       │  │                               │                         │
│  └───────────────────┘  │                               │  ┌───────────────────┐  │
│                          │                               │  │ sendToHost(type)  │  │
│  ┌───────────────────┐  │◄───────────────────────────────┼──┤  game-mounted     │  │
│  │ onWindowMessage   │  │                               │  │  game-ready       │  │
│  │  game-mounted     │  │                               │  │  game-match       │  │
│  │  game-ready       │  │                               │  │  game-complete    │  │
│  │  game-match       │  │                               │  │  ...              │  │
│  │  game-complete    │  │                               │  └───────────────────┘  │
│  └───────────────────┘  │                               │                         │
└─────────────────────────┘                               └─────────────────────────┘
```

### 3.3 游戏阶段状态机

```
idle ──load()──► loading ──game-ready──► ready ──startPlaying()──► playing
                                                                      │
                                                                pause()│
                                                                      ▼
                                                                  paused
                                                                      │
                                                               resume()│
                                                                      ▼
                                                                  playing
                                                                      │
                                                            game-complete
                                                                      ▼
                                                                  ended
                                                                      │
                                                               reset()│
                                                                      ▼
                                                                  ready
```

---

## 4. 核心功能实现

### 4.1 游戏嵌入 (iframe)

```vue
<div class="game-wrapper">
  <iframe
    ref="iframeRef"
    class="game-iframe"
    src="/cocos-game/index.html"
    sandbox="allow-scripts allow-same-origin"
  />
</div>
```

- `sandbox="allow-scripts allow-same-origin"` 限制 iframe 权限，仅允许脚本执行
- `src` 为 `public/cocos-game/index.html`，由 Vite 开发服务器作为静态资源提供
- `aspect-ratio: 16 / 9` 保持固定宽高比

### 4.2 宿主 → 游戏 指令

```typescript
function postToGame(action: string, payload = {}) {
  iframeElement.contentWindow.postMessage({
    source: 'cocos-host',
    action,
    payload,
    timestamp: Date.now(),
  }, '*')
}
```

支持的 action:
| action | 用途 |
|--------|------|
| `pause` | 暂停游戏，弹出暂停覆盖层 |
| `resume` | 恢复游戏，关闭覆盖层 |
| `reset` | 重置游戏状态 |
| `get-state` | 请求游戏当前状态快照 |

### 4.3 游戏 → 宿主 事件

游戏内部调用 `sendToHost(type, payload)` 发送事件：

```typescript
function sendToHost(type, payload) {
  window.parent.postMessage({
    source: 'cocos-game',
    type,
    payload,
    timestamp: Date.now(),
  }, '*')
}
```

| 事件类型 | 触发时机 | 载荷 |
|----------|----------|------|
| `game-mounted` | 游戏 iframe 加载完毕 | `{}` |
| `game-ready` | 模拟加载完成，可交互 | `{ totalCards }` |
| `game-match` | 两张卡片配对成功 | `{ score, moves, matchedPairs }` |
| `game-complete` | 所有卡片配对完成 | `{ score, moves, time }` |
| `game-paused` | 游戏暂停 | `{}` |
| `game-resumed` | 游戏恢复 | `{}` |
| `game-reset` | 游戏重置 | `{}` |
| `game-state` | 响应 get-state 请求 | `{ score, moves, seconds, matchedPairs, ... }` |

### 4.4 通信日志

composable 维护一个响应式日志数组，每次收发都记录：

```typescript
const commLogs = ref<CommLog[]>([])

function addLog(direction: 'send' | 'receive', message: string) {
  commLogs.value = [log, ...commLogs.value].slice(0, 200)
}
```

### 4.5 Composable 设计

`useCocosGame()` 封装了完整的生命周期管理：

```typescript
const game = useCocosGame()

// 加载游戏到 iframe
game.load(iframeRef)

// 游戏事件监听
const unsub = game.onEvent((event) => {
  console.log(event.type, event.payload)
})

// 生命周期控制
game.startPlaying()
game.pause()
game.resume()
game.reset()

// 清理
game.cleanup()
unsub()
```

---

## 5. 集成指南

### 5.1 真实 Cocos Creator 项目集成

将本 Demo 中的模拟游戏替换为真实 Cocos 构建产物：

#### 步骤 1: 构建 Cocos 游戏

在 Cocos Creator 中打开项目，选择 **菜单栏 → 项目 → 构建发布**：
- **发布平台**: Web Mobile
- **构建路径**: 默认 `build/web-mobile`
- 点击 **构建**

#### 步骤 2: 复制构建产物

```
# 将 Cocos 构建产物复制到 public/
cp -r your-cocos-project/build/web-mobile/* public/cocos-game/
```

确保 `public/cocos-game/index.html` 存在。

#### 步骤 3: 添加通信代码

在 Cocos 脚本中添加 postMessage 通信：

```typescript
// Cocos 脚本 — GameBridge.ts
export class GameBridge {
  static sendToHost(type: string, payload: any) {
    if (window.parent) {
      window.parent.postMessage({
        source: 'cocos-game',
        type,
        payload,
        timestamp: Date.now(),
      }, '*')
    }
  }

  static init() {
    window.addEventListener('message', (event) => {
      const msg = event.data
      if (!msg || msg.source !== 'cocos-host') return
      switch (msg.action) {
        case 'pause': // 暂停游戏逻辑
        case 'resume': // 恢复游戏逻辑
        case 'reset': // 重置游戏逻辑
        case 'get-state': // 返回状态
      }
    })
  }
}
```

#### 步骤 4: 宿主对接

Demo.vue 中的 `useCocosGame` composable 无需修改，复用已有的 postMessage 协议即可。

### 5.2 协议规范

**消息格式（宿主 → 游戏）:**
```json
{
  "source": "cocos-host",
  "action": "pause | resume | reset | get-state",
  "payload": {},
  "timestamp": 1712345678901
}
```

**消息格式（游戏 → 宿主）:**
```json
{
  "source": "cocos-game",
  "type": "game-ready | game-match | game-complete | game-paused | ...",
  "payload": {},
  "timestamp": 1712345678901
}
```

---

## 6. 简历可用内容

### 项目描述

Cocos 游戏集成 Demo 演示了如何在 Vue 3 Web 应用中通过 iframe 嵌入 Cocos Creator 构建的 HTML5 游戏，并实现宿主与游戏之间的双向 postMessage 通信。包含模拟 Cocos 引擎加载流程、Canvas 翻牌配对游戏、生命周期控制（暂停/恢复/重置）、实时数据同步和通信日志可视化。

### 技术栈

| 类别 | 技术 |
|------|------|
| **前端框架** | Vue 3 (Composition API, `<script setup>`) |
| **开发语言** | TypeScript 5 (strict 模式) |
| **构建工具** | Vite 5 |
| **路由** | Vue Router 4 (lazy loading) |
| **样式方案** | Scoped CSS + CSS 变量（暗色主题） |
| **状态管理** | Composable 模式（无外部依赖） |
| **游戏渲染** | Canvas 2D / Cocos Creator HTML5 |
| **通信机制** | window.postMessage |
| **包管理** | pnpm |

### 项目职责

1. **架构设计**：将 Cocos 游戏生命周期管理封装为独立 `useCocosGame` composable，与 UI 视图完全解耦；设计基于 postMessage 的双向通信协议

2. **游戏嵌入**：使用 `<iframe>` + `sandbox` 安全隔离游戏运行环境，CSS `aspect-ratio` 保持 16:9 宽高比

3. **生命周期控制**：通过 postMessage 实现宿主对游戏的暂停/恢复/重置等指令下发，游戏主动上报状态事件

4. **通信日志**：响应式日志数组实时记录每条 postMessage 收发，区分方向、消息体和时间戳

5. **模拟游戏开发**：用 Canvas 2D 实现翻牌配对游戏，包含翻牌动画（模拟 3D 翻转）、配对判定、计时、计分

6. **集成指南**：提供 Cocos Creator 构建产物接入 WebView 的完整四步流程和 TypeScript 通信示例代码

### 项目亮点

1. **iframe 隔离嵌入**：sandbox 限制权限，游戏与宿主互不干扰
2. **postMessage 通信**：标准化双向通信协议，兼容真实 WebView 环境
3. **可视化通信日志**：每条消息收发清晰可见，方便调试
4. **可替换游戏引擎**：Canvas 模拟游戏可替换为真实 Cocos Creator 构建产物
5. **Composable 架构**：UI 与逻辑完全解耦，状态集中管理

### 关键词

Vue 3 Composition API · TypeScript · Cocos Creator · HTML5 游戏 · iframe · postMessage · Canvas 2D · 生命周期管理 · 双向通信

---

## 7. 文件结构

```
public/
└── cocos-game/
    └── index.html                  # 模拟 Cocos Creator 翻牌配对小游戏

src/
├── composables/
│   └── useCocosGame.ts             # 游戏宿主管理（生命周期/通信/日志）
└── views/
    └── cocos-game/
        ├── Demo.vue                # 主演示页面（iframe + 控制 + 日志 + 指南）
        └── README.md               # 本文档
```

---

## 8. 扩展方向

- **真实 Cocos 项目**：用实际的 Cocos Creator 构建产物替换 `public/cocos-game/index.html`
- **原生 JSBridge 集成**：在 WebView 中配合 `useJsBridge` composable，实现游戏调用 Native API（支付、登录、分享）
- **多游戏切换**：支持多个 Cocos 游戏场景，通过 postMessage 协议切换加载
- **性能监控**：统计 iframe 内游戏的 FPS、内存占用、加载耗时
- **错误恢复**：游戏崩溃时自动重新加载，异常状态上报

---

*最后更新: 2026-07-08*
