# 低清占位图 (LQIP) — 技术文档

## 📖 目录

- [概述](#概述)
- [技术栈](#技术栈)
- [架构设计](#架构设计)
  - [文件结构](#文件结构)
  - [状态机](#状态机)
  - [数据流](#数据流)
- [核心功能实现](#核心功能实现)
  - [useLqip composable](#1-userlqip-composable)
  - [requestIdleCallback 调度](#2-requestidlecallback-调度)
  - [CSS crossfade 过渡](#3-css-crossfade-过渡)
- [性能分析](#性能分析)
- [简历可用内容](#简历可用内容)
  - [项目描述](#项目描述)
  - [技术栈](#技术栈)
  - [项目职责](#项目职责)

---

## 概述

本 Demo 演示**低清占位图（Low Quality Image Placeholder, LQIP）**方案，一种经典的用户体验优化技术。

### 核心思想

| 步骤 | 操作 | 预期效果 |
|------|------|---------|
| 1 | 立即加载 20×15px 超小缩略图（≈1KB） | 快速展示模糊占位，用户立即看到内容轮廓 |
| 2 | 通过 `requestIdleCallback` 调度原图加载 | 不阻塞首屏渲染、不干扰用户交互 |
| 3 | 高清图加载完成后 crossfade 切换 | 从模糊到清晰的平滑过渡动画 |

### 适用场景

- 图片为主的页面（相册、商品列表、内容流）
- 首屏渲染时间敏感的页面
- 弱网环境 / 大图较多的场景

### 与懒加载的区别

| 方案 | 触发时机 | 首屏体验 |
|------|---------|---------|
| IntersectionObserver 懒加载 | 元素进入视口 | 白屏 / 骨架屏，需等待 |
| Native `loading="lazy"` | 浏览器策略决定 | 不可控 |
| **LQIP + requestIdleCallback** | 缩略图立即 + 原图空闲时 | **即时可见（模糊）→ 逐步清晰** |

---

## 技术栈

| 项目 | 内容 |
|------|------|
| 前端框架 | Vue 3 (Composition API + `<script setup>`) |
| 构建工具 | Vite 5 |
| 语言 | TypeScript |
| 空闲调度 | `requestIdleCallback`（fallback `setTimeout`） |
| 图片源 | picsum.photos |
| 过渡动画 | CSS `opacity` crossfade |

---

## 架构设计

### 文件结构

```
src/
├── composables/
│   └── useLqip.ts                  # LQIP composable（状态机 + 空闲调度）
└── views/
    └── image-lqip/
        ├── Demo.vue                # 主 Demo 页面（12 张图片 + 日志）
        └── README.md               # 本文档
```

### 状态机

```mermaid
stateDiagram-v2
    [*] --> loading-thumb : 组件挂载
    loading-thumb --> thumb-ready : 缩略图加载完成
    loading-thumb --> error : 缩略图加载失败
    thumb-ready --> loading-full : requestIdleCallback 触发
    loading-full --> full-ready : 高清图加载完成
    loading-full --> error : 高清图加载失败
    error --> loading-thumb : retry()
    full-ready --> loading-thumb : retry()
```

### 数据流

```mermaid
flowchart LR
    A[Demo.vue] -->|创建 composable| B[useLqip]
    B -->|phase / thumbLoaded / fullLoaded| A
    A -->|渲染 img| C[<img> DOM]
    B -->|请求| D[picsum.photos 20x15]
    B -->|空闲时请求| E[picsum.photos 800x600]
    A -->|日志| F[加载时间线面板]

    G[用户点击重置] -->|retry()| B
    G -->|清空| F
```

---

## 核心功能实现

### 1. `useLqip` composable

```typescript
export function useLqip(options: LqipOptions): LqipReturn {
  const phase = ref<LqipPhase>('loading-thumb')
  const thumbLoaded = ref(false)
  const fullLoaded = ref(false)
  const error = ref<string | null>(null)

  let abortController = new AbortController()

  function startLoading(signal: AbortSignal) {
    // Step 1: 立即加载缩略图
    loadImage(thumbSrc.value, signal).then(() => {
      thumbLoaded.value = true
      phase.value = 'thumb-ready'

      // Step 2: 空闲时调度高清图
      return scheduleFullLoad(signal)
    })
  }

  // 组件卸载时自动取消
  onUnmounted(() => abortController.abort())

  return { phase, thumbLoaded, fullLoaded, error, retry, thumbSrc, fullSrc }
}
```

#### 关键设计

- **AbortController**：每次 `retry()` 重新创建，`onUnmounted` 取消，确保不会出现竞态条件
- **loadImage 工具函数**：将 Image 对象的 onload/onerror 包装为 Promise，支持 `AbortSignal`
- **retry()**：重置所有状态，取消旧请求，从头开始

### 2. `requestIdleCallback` 调度

```typescript
/**
 * requestIdleCallback 的 Promise 封装
 * 不支持 rIC 的环境 fallback 到 setTimeout
 */
function idleCallback(timeout = 2000): Promise<IdleDeadline> {
  const ric = (window as any).requestIdleCallback
    ?? ((cb: Function) => setTimeout(cb, timeout))
  return new Promise((resolve) => ric(resolve))
}
```

#### 为什么选择 requestIdleCallback？

| 方案 | 优点 | 缺点 |
|------|------|------|
| `setTimeout(fn, 0)` | 兼容性好 | 不关心浏览器负载，始终排队执行 |
| `requestAnimationFrame` | 与渲染帧同步 | 更适合动画，不用于空闲调度 |
| **`requestIdleCallback`** | **浏览器空闲时执行，不阻塞渲染和交互** | 兼容性需 fallback |

`requestIdleCallback` 会在浏览器完成一帧的渲染、事件处理、布局计算后，**没有更高优先级任务**时才执行回调。搭配 `timeout` 参数（此处 2000ms）确保即使浏览器一直繁忙，最迟 2 秒后也会开始加载原图。

#### 支持的图片加载

```typescript
function loadImage(src: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => reject(new Error(`图片加载失败: ${src}`))

    signal?.addEventListener('abort', () => {
      img.onload = null
      img.onerror = null
      img.src = '' // 中止请求
      reject(new DOMException('Aborted', 'AbortError'))
    }, { once: true })

    img.src = src
  })
}
```

> 注意：`img.src = ''` 用于取消正在进行的 HTTP 请求，避免浪费带宽。

### 3. CSS Crossfade 过渡

```css
.img-thumb {
  filter: blur(12px) brightness(1.05);
  transform: scale(1.05);  /* 扩大消除模糊边缘 */
  transition: opacity 0.6s ease;
}

.img-thumb.img-crossfade {
  opacity: 0;              /* 高清图就绪后淡出缩略图 */
  pointer-events: none;
}

.img-full {
  opacity: 0;
  animation: fade-in 0.5s ease forwards;
}

@keyframes fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}
```

#### crossfade 动画机制

1. 缩略图加载完成 → 显示模糊的 `img-thumb`（`blur(12px)` + `scale(1.05)`）
2. 高清图加载完成 → 显示 `img-full`（`fade-in` 0.5s）
3. 缩略图 `opacity` 从 1 → 0（0.6s ease），实现平滑交叉淡入淡出

---

## 性能分析

### 加载大小对比

| 图片类型 | 尺寸 | 典型大小 | 加载速度 |
|---------|------|---------|---------|
| 缩略图 | 20×15 | ≈1 KB | 即时（<50ms） |
| 高清图 | 800×600 | 50-200 KB | 数百毫秒 |

### 首屏渲染影响

```
传统方案（直接加载原图）:
  ┌─────────────────────────────────────────┐
  │  HTML → CSS → JS → 原图请求 → 原图下载    │ ← 首屏渲染被大图阻塞
  └─────────────────────────────────────────┘
                    ↓ 时间轴

LQIP 方案:
  ┌──────────────────┐ ┌────────────────────┐
  │ 缩略图(即时)展示   │ │ 空闲调度 → 原图加载  │ ← 首屏渲染不被阻塞
  └──────────────────┘ └────────────────────┘
                    ↓ 时间轴
```

### 浏览器空闲时间利用

`requestIdleCallback` 的回调会在以下时机执行：
- 用户交互暂停（停止滚动、点击、输入）
- 动画/渲染帧之间有空闲时间
- 页面完全加载后

通过 Performance 面板可以观察到 `requestIdleCallback` 在浏览器空闲时间片内执行，与主线程的渲染任务互不干扰。

---

## 简历可用内容

### 项目描述

**低清占位图（LQIP）组件**：实现了一套基于 `requestIdleCallback` 的 LQIP 图片加载方案，先加载 20×15px 超小缩略图（≈1KB）作为模糊占位，再在浏览器空闲时通过 `requestIdleCallback` 调度高清原图加载，避免阻塞首屏渲染。核心 composable 使用 AbortController+Promise 管理加载流程，支持错误重试和组件卸载自动清理。Demo 页面展示 12 张 4 种内容类型的图片，配合加载时间线日志面板和 CSS crossfade 过渡动画，直观呈现从模糊到清晰的渐进式加载过程。

### 技术栈

- **前端框架**: Vue 3 (Composition API + `<script setup>`, TypeScript)
- **构建工具**: Vite 5
- **核心技术**: requestIdleCallback、AbortController、CSS crossfade
- **图片源**: picsum.photos

### 项目职责

- **架构设计**：设计 LQIP 状态机（5 阶段：loading-thumb → thumb-ready → loading-full → full-ready → error），分离加载逻辑与渲染逻辑
- **核心 composable 开发**：封装 `useLqip`，使用 `AbortController` + Promise 管理异步加载流程，支持 `retry()` 重置和 `onUnmounted` 自动清理
- **空闲调度实现**：使用 `requestIdleCallback` 调度高清图加载，提供 `setTimeout` fallback 兼容不支持 rIC 的浏览器
- **Demo 页面开发**：12 张图片网格展示，加载时间线日志面板，阶段指示器，重试/重置控制栏
- **CSS 动画**：实现 `blur(12px)` 模糊效果 + crossfade 过渡动画，从模糊到清晰的平滑切换
