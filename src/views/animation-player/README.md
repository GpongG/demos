# SVGA & VAP 动效播放 — 技术文档

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [核心功能实现](#4-核心功能实现)
5. [Bug 修复记录](#5-bug-修复记录)
6. [简历可用内容](#6-简历可用内容)
7. [文件结构](#7-文件结构)

---

## 1. 项目概述

对比展示两种主流动效格式的 Web 端播放能力：

| 格式 | 出品方 | 渲染方式 | 特点 |
|------|--------|----------|------|
| **SVGA** | YY 直播 (JOYY) | Canvas 2D | 矢量动画，文件小，原生透明通道 |
| **VAP** | 腾讯企鹅电竞 | WebGL | 视频硬解，高压缩率，支持融合特效 |

提供统一的播放器控制接口（加载、播放、暂停、停止、销毁），支持预设动画快捷选择、URL 自定义输入、事件日志追踪。

---

## 2. 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Vue 3.5 (Composition API + `<script setup>`) |
| 构建工具 | Vite 5 + TypeScript 5.6 |
| SVGA 播放 | `svga.lite` 1.6.1（YY 出品，Canvas 渲染） |
| VAP 播放 | `video-animation-player` 1.0.5（腾讯出品，WebGL 渲染） |
| 路由 | vue-router 4 (lazy loading) |
| 样式 | 纯 CSS (深色主题，响应式布局) |

---

## 3. 架构设计

### 3.1 分层架构

```
┌─────────────────────────────────────────────────────┐
│                    Demo.vue                          │
│  (UI 层：布局、状态同步、用户交互)                     │
├─────────────────────────────────────────────────────┤
│              useAnimationPlayer.ts                   │
│  (业务层：统一播放器接口、生命周期管理、事件绑定)       │
├─────────────────────────────────────────────────────┤
│   svga.lite (Downloader / Parser / Player)          │
│   video-animation-player (Vap 工厂函数)              │
│  (基础设施层：第三方库)                               │
└─────────────────────────────────────────────────────┘
```

### 3.2 统一控制接口

两个播放器通过相同的 `AnimationPlayerControls` 接口对外暴露：

```typescript
interface AnimationPlayerControls {
  status: Ref<PlayerStatus>    // idle | loading | playing | paused | stopped | ended | error
  progress: Ref<number>        // 0-1
  error: Ref<string>
  events: Ref<{ type: string; time: Date }[]>
  load: (url: string, extra?: string) => Promise<void>
  start: () => void
  pause: () => void
  stop: () => void
  destroy: () => void
  clearEvents: () => void
}
```

---

## 4. 核心功能实现

### 4.1 SVGA 播放器（`createSVGAPlayer`）

```typescript
// 核心流程
const downloader = new Downloader()
const parser = new Parser()
const player = new Player(canvasElement)

const fileData = await downloader.get(url)     // 下载 .svga 文件
const svgaData = await parser.do(fileData)     // 解析二进制数据
await player.mount(svgaData)                   // 挂载到 Canvas
player.start()                                 // 开始播放
```

- **事件体系**：通过 `player.$on(event, callback)` 绑定 7 种生命周期事件（start/pause/resume/stop/end/clear/process）
- **Canvas 渲染**：直接传入 `<canvas>` 元素引用，播放器内部负责帧绘制
- **动态导入**：SVGA 库为 UMD 模块，通过 `await import('svga.lite')` 动态导入以适配 Vite 的 ESM 转换

### 4.2 VAP 播放器（`createVAPPlayer`）

```typescript
const createVap = (await import('video-animation-player')).default
const vap = createVap({ container, src, config, ... })
vap.play({ container, src, config, ... })
```

- **WebGL 渲染**：内部创建 `<video>` 元素解码视频帧，通过 WebGL Shader 融合透明通道
- **Config 配置**：VAP 需要 `.mp4` 视频文件 + `.json` 配置文件（描述帧布局、融合元素位置）
- **config 缓存**：load 时异步 fetch JSON 配置并缓存，play 时复用避免重复请求
- **实例化缓存**：通过 `type: Date.now()` 设置唯一 type 值，避免多实例缓存冲突

### 4.3 双面板布局

- CSS Grid 双列布局 (`grid-template-columns: 1fr 1fr`)
- 移动端 768px 断点自动切换单列
- 每个面板独立维护状态和事件日志

### 4.4 预设动画选择

- 8 个 SVGA 预设（来自 SVGAPlayer-Web-Lite 官方测试资源）
- 4 个 VAP 预设（来自 Tencent/vap 官方仓库）
- 所有动画文件通过 GitHub Raw CDN 加载

### 4.5 自动分段播放（auto-split）

解决长动画在低端机上的内存问题：将一个大 SVGA 文件在解析后按帧数自动切分为多段，每段独立 Player 实例播放，播完销毁再播下一段，避免单次占用大量内存。

**核心原理**：

```typescript
function splitVideoEntity(full: VideoEntity, maxFrames: number): VideoEntity[] {
  const total = full.frames
  const segments: VideoEntity[] = []

  for (let start = 0; start < total; start += maxFrames) {
    const end = Math.min(start + maxFrames, total)

    // 每个 sprite 只保留 [start, end) 范围内的帧
    const segSprites = full.sprites.map(sprite => ({
      ...sprite,
      frames: sprite.frames.slice(start, end),
    }))

    segments.push({
      ...full,                   // 复用 images、dynamicElements 等元数据
      frames: end - start,       // 更新帧数
      sprites: segSprites,       // 裁剪后的精灵帧
    })
  }
  return segments
}
```

**加载流程**：

```
load(url)
  → downloader.get(url)             下载完整 .svga 文件（仅一次）
  → parser.do(fileData)             解析为完整 VideoEntity
  → splitVideoEntity(entity, 50)    按每段 50 帧切分
  → loadSegment(segments[0])        创建 Player 挂载第一段
  → player.$on('end')               一段播完
    → destroy() 释放 Player         ← 关键：释放内存
    → loadSegment(segments[1])      挂载下一段
    → 循环直到全部播完
```

**关键设计**：

| 设计点 | 说明 |
|--------|------|
| **不复重下载** | 只下载和解析一次，切分在内存中完成，不额外请求 |
| **不复重解析** | 切分后的 VideoEntity 直接 `mount()`，无需再次 `parser.do()` |
| **内存及时释放** | 每段播完后 `player.destroy()` + 置空引用，GC 可回收 |
| **自动重播** | 全部播完后点击播放，`start()` 检测 `isAutoSplitMode`，从第一段重新开始 |
| **可调阈值** | UI 滑块调节每段最大帧数（10-200），粒度越细内存越低但切换越频繁 |

**适用场景**：帧数 > 100 的长动画，在低端机（Android 微信浏览器、旧 iPhone）上内存敏感时启用。

**与其他优化的关系**：

```
autoSplit + cacheFrames:    每段小，帧缓存总内存可控
autoSplit + frameSkip:      每段帧数进一步减少，适合极限低端机
autoSplit + useWorker:      解析不阻塞 UI，大文件下推荐开启
```

---

## 5. Bug 修复记录

### Bug 1：svga.lite UMD 模块的命名导入失败

**症状**：`TypeError: Cannot read properties of undefined (reading 'FORWARDS')`

**原因**：`svga.lite` 打包为 UMD 格式，其 TypeScript 类型声明（`index.d.ts`）声明了命名导出 `Downloader`、`Parser`、`Player`、`FILL_MODE` 等枚举。但实际运行时 Vite 无法从 UMD 模块中静态提取这些命名导出，导致导入值为 `undefined`。

**修复方案**：
```typescript
// ❌ 命名导入（运行时失败）
import { Downloader, Parser, Player, FILL_MODE } from 'svga.lite'

// ✅ 动态导入 + 从 default 解构（运行时正常）
const SVGA = await import('svga.lite')
const { Downloader, Parser, Player } = SVGA.default || SVGA

// ✅ 枚举使用字符串字面量替代
fillMode: 'forwards'   // 替代 FILL_MODE.FORWARDS
playMode: 'forwards'   // 替代 PLAY_MODE.FORWARDS
```

**关键点**：
- UMD 模块在 Vite 的 CJS-to-ESM 转换中，命名导出需通过 `default` 属性访问
- TypeScript 类型声明与实际运行时导出结构不一致
- 枚举值使用字符串字面量避免依赖枚举导入

### Bug 2：VAP 播放缺少 config 参数

**症状**：`options.config cannot be empty`

**原因**：VAP 播放器同时需要视频文件（`.mp4`）和配置文件（`.json`），但 `load(url)` 只接受一个 URL 参数。play 时再次调用 `vap.play()` 未传入 config，导致校验失败。

**修复方案**：
1. 扩展 `AnimationPlayerControls.load` 接口支持可选的第二个参数 `extra`（用于 config URL）
2. load 时异步 fetch JSON 并缓存到 `currentVapConfig` 变量
3. play 时从缓存读取 config 并传入

```typescript
// load 时
currentVapConfig = await (await fetch(configUrl)).json()

// play 时
vapInstance.play({ container, src, config: currentVapConfig, ... })
```

### Bug 3：VAP 视频播放被浏览器自动播放策略阻止

**症状**：`AbortError: The play() request was interrupted because video-only background media was paused to save power`

**原因**：Chrome 的自动播放政策要求视频播放必须由用户手势触发。VAP 内部创建 `<video>` 元素并调用 `.play()`，若播放调用链不在用户点击事件的同步上下文中，Chrome 会阻止播放。

**修复方案**：
- 确保 `load()` 和 `play()` 都由用户按钮点击触发（已满足）
- 将 `mute: true` 添加到播放选项（部分浏览器允许静音视频自动播放）
- 实际限制由浏览器策略决定，页面中已做错误状态提示

### Bug 4：Parser 构造函数参数类型不匹配

**症状**：`Expected 0 arguments, but got 1`

**原因**：`svga.lite` 的类型声明中 `Parser` 构造函数签名无参数，但实际运行时支持 `{ disableWorker: true }` 配置。

**修复方案**：使用 `@ts-expect-error` 忽略类型检查，运行时正常传入配置对象。

```typescript
// @ts-expect-error Parser 构造函数实际支持 disableWorker 参数
parser = new Parser({ disableWorker: true })
```

---

## 6. 简历可用内容

### 项目描述

**SVGA & VAP 动效播放器集成**：在 Vue 3 前端项目中集成两种主流的 Web 动效播放方案（SVGA Canvas 渲染与 VAP WebGL 渲染），封装统一的播放器控制接口，实现动画文件的加载、播放、暂停、停止等功能，并通过双面板对比页面直观展示两种技术方案的差异与优劣。

### 技术栈

Vue 3 / TypeScript / Vite / svga.lite / video-animation-player (VAP) / Canvas / WebGL / CSS Grid

### 项目职责

- **统一播放器抽象**：设计 `AnimationPlayerControls` 接口，将 SVGA（Canvas 渲染）和 VAP（WebGL 视频渲染）两种完全不同的播放器 API 抽象为统一的控制层，提供一致的 `load/start/pause/stop/destroy` 方法
- **第三方库集成**：调研并集成 `svga.lite` 和 `video-animation-player` 两个 npm 包，处理 UMD 模块的 ESM 适配问题（动态导入、枚举值字符串化）
- **复杂状态管理**：使用 Vue 3 Composition API 封装响应式播放状态（7 种状态机），同步事件日志、播放进度，处理异步加载中的竞态条件
- **交互式演示页面**：基于 Vue 3 `<script setup>` 开发双面板对比页面，支持预设动画快捷选择、URL 自定义输入、事件日志追踪、技术特性对比表
- **疑难 Bug 修复**：
  - 修复 `svga.lite` UMD 模块命名导入在 Vite 下失败的兼容性问题
  - 解决 VAP 播放器 `config` 参数缺失导致的校验失败，设计 config 缓存机制
  - 处理浏览器自动播放策略对 VAP 视频播放的限制
  - 处理第三方库类型声明与运行时行为不一致的问题
- **深色主题 UI**：纯手写 CSS 实现深色主题响应式布局，桌面端双列 / 移动端单列自适应

---

## 7. 文件结构

```
src/views/animation-player/
├── Demo.vue                          # 演示页面（双面板布局、交互逻辑）
├── README.md                         # 本文档

src/composables/
├── useAnimationPlayer.ts              # 统一播放器封装（SVGA + VAP）

src/types/
├── video-animation-player.d.ts        # VAP 模块类型声明
```
