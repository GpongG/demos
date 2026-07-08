# JSBridge 混合应用通信模块 — 项目技术总结

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [核心架构](#3-核心架构)
4. [开发历程与 Bug 修复记录](#4-开发历程与-bug-修复记录)
5. [项目职责](#5-项目职责)
6. [简历摘要](#6-简历摘要)

---

## 1. 项目概述

### 1.1 项目背景

在 Hybrid 移动应用开发中，WebView 承载了大部分 UI 和业务逻辑，但 Web 技术无法直接调用设备的原生能力（摄像头、GPS、陀螺仪、拨号盘等）。JSBridge 就是连接 **JavaScript 运行环境（WebView）** 与 **Native 运行环境（iOS/Android）** 的通信桥梁。

本项目实现了一个**生产环境可用的 JSBridge 组合式函数**，支持 4 种桥接策略（messageHandlers / @JavascriptInterface / URL Scheme / prompt），自动检测运行环境并选择最佳通信方式，同时配套完整的 Demo 演示页面和万字技术文档。

### 1.2 项目地址

- 源码：`src/composables/useJsBridge.ts` (~1050 行)
- 演示页面：`src/views/jsbridge/Demo.vue`
- 技术文档：`src/views/jsbridge/README.md`

### 1.3 核心功能

| 功能 | 说明 |
|---|---|
| **4 种桥接策略** | messageHandlers (iOS WKWebView) / @JavascriptInterface (Android) / URL Scheme / prompt |
| **自动环境检测** | 自动识别 iOS / Android / WeChat / Browser，选择最佳策略 |
| **策略手动切换** | 支持运行时动态切换桥接策略，便于测试 |
| **双向通信** | JS→Native 调用（Promise 封装）+ Native→JS 事件推送 + Handler 注册 |
| **回调管理** | 异步策略通过 callbackId + CustomEvent 机制实现 Promise 回调 |
| **浏览器降级** | 浏览器环境输出引导信息或返回 Mock 数据，便于开发调试 |
| **调用日志** | 完整记录每次调用的方法、参数、策略、耗时、状态 |
| **生产就绪** | 完整的 TypeScript 类型定义、超时保护、错误处理 |

---

## 2. 技术栈

| 类别 | 技术 | 用途 |
|---|---|---|
| **前端框架** | Vue 3 (Composition API + `<script setup>`) | 响应式状态管理与 UI 渲染 |
| **语言** | TypeScript (strict mode) | 类型安全、IDE 智能提示 |
| **构建工具** | Vite + vue-tsc | 开发服务器与类型检查 |
| **路由** | Vue Router (lazy loading) | 页面导航 |
| **样式** | CSS Variables (暗色主题) | 页面样式 |
| **包管理** | pnpm | 依赖管理 |
| **Native 端** | Swift (iOS WKWebView) / Kotlin (Android WebView) | 文档中的 Native 端集成示例代码 |

**无第三方 JS 依赖** — 纯浏览器 API 实现，零外部依赖。

---

## 3. 核心架构

### 3.1 组件架构图

```
Home.vue
    │
    ├─router─▶ /jsbridge ──▶ Demo.vue
    │                           │
    │                           ▼
    │                     useJsBridge()        ← Vue Composition API
    │                           │
    │               ┌───────────┼──────────────┐
    │               ▼           ▼              ▼
    │        环境检测引擎    4 种策略实现    双向通信 API
    │               │           │              │
    │               ▼           ▼              ▼
    │         detectEnvironment  call()      on/off()
    │         autoSelectStrategy setStrategy  registerHandler()
    │         getEnvironmentInfo clearLogs   unregisterHandler()
    │
    └─卡片入口：JSBridge 真实通信
```

### 3.2 四种策略的调用流程

```
bridge.call('getDeviceInfo', params)
    │
    ├─ strategy='messageHandlers' (iOS)
    │    └─ webkit.messageHandlers['getDeviceInfo'].postMessage({...params, _callbackId})
    │       └─ Native evaluateJavaScript → dispatchEvent(CustomEvent) → resolve Promise
    │
    ├─ strategy='javascriptInterface' (Android)
    │    └─ window.NativeBridge.call('getDeviceInfo', JSON.stringify(params))
    │       └─ 同步返回 JSON 字符串 → JSON.parse → resolve
    │
    ├─ strategy='urlScheme' (通用兼容)
    │    └─ iframe.src = 'jsbridge://getDeviceInfo/encodedParams?_cb=xxx'
    │       └─ Native 拦截 → evaluateJavaScript → dispatchEvent(CustomEvent) → resolve
    │
    ├─ strategy='prompt' (旧版兼容)
    │    └─ prompt(JSON.stringify({ method, params, _callbackId }))
    │       └─ Native onJsPrompt → JsResult.confirm → 同步返回值 → resolve
    │
    └─ strategy='browser' (降级模式)
         └─ console.warn 引导信息 → reject 或返回 mock 数据
```

### 3.3 环境检测策略树

```
useJsBridge 初始化
    │
    ├─ 1. detectEnvironment()
    │        ├─ window.webkit?.messageHandlers 存在 ──→ 'ios'
    │        ├─ window.wx 存在 ────────────────────────→ 'wechat'
    │        ├─ userAgent 包含 android/adr ────────────→ 'android'
    │        ├─ userAgent 包含 iphone/ipad/ipod ──────→ 'ios'
    │        └─ 以上都不满足 ───────────────────────────→ 'browser'
    │
    ├─ 2. detectAvailableStrategies()
    │        ├─ messageHandlers:     window.webkit?.messageHandlers 存在?
    │        ├─ javascriptInterface: window[bridgeName] 存在?
    │        ├─ urlScheme:           始终 true
    │        └─ prompt:              prompt 函数可用?
    │
    └─ 3. autoSelectStrategy() → 根据环境 + 可用性选择最佳策略
```

### 3.4 回调管理机制

```typescript
// pendingCallbacks 是核心的回调管理数据结构
const pendingCallbacks = new Map<string, {
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
  timer: ReturnType<typeof setTimeout>
  method: string
}>()

// 发送调用时
const callbackId = generateCallbackId()
pendingCallbacks.set(callbackId, { resolve, reject, timer, method })
// ... 通过对应策略发送消息（附带 callbackId）

// 接收回调时（统一通过 CustomEvent）
window.addEventListener('_bridge_callback', (event: CustomEvent) => {
  const { callbackId, result, error } = event.detail
  const pending = pendingCallbacks.get(callbackId)
  if (!pending) return

  clearTimeout(pending.timer)     // 清除超时
  pendingCallbacks.delete(callbackId)

  if (error) pending.reject(new Error(error))
  else       pending.resolve(result)
})
```

### 3.5 代码规模

| 文件 | 行数 | 说明 |
|---|---|---|
| `src/composables/useJsBridge.ts` | ~1050 | 核心 composable（类型定义 ~150 行，环境检测 ~100 行，4 种策略实现 ~300 行，API 封装 ~200 行，注释 ~300 行） |
| `src/views/jsbridge/Demo.vue` | ~530 | 演示页面（script ~180 行，template ~200 行，style ~150 行） |
| `src/views/jsbridge/README.md` | ~1800 | 技术文档（含 13 章，4 种策略的原理详解、集成代码、API 参考） |

---

## 4. 开发历程与 Bug 修复记录

### 4.1 版本演进

```
v1 — 模拟版（已废弃）
    └─ 内置 11 个 mock Native 方法，setTimeout 模拟延迟
    └─ 无环境检测，浏览器中模拟运行
    └─ 问题：纯演示用途，无法用于生产

v2 — 真实版（当前）
    └─ 4 种桥接策略，自动环境检测
    └─ 真实对接 WebView 桥接接口
    └─ 浏览器优雅降级 + 引导提示
    └─ 可直接接入生产 Hybrid 项目
```

### 4.2 Bug 修复记录

#### Bug 1: `window.webkit` TypeScript 类型错误

**问题描述**：
TypeScript strict 模式下，`window.webkit` 属性不在 `Window` 类型定义中，直接访问报错：
```
error TS2339: Property 'webkit' does not exist on type 'Window & typeof globalThis'
```

**影响范围**：
`detectEnvironment()`、`detectAvailableStrategies()`、`callViaMessageHandlers()` 三处代码。

**修复方案**：
使用 `(window as any).webkit` 类型断言绕过类型检查。这是合理做法，因为 `webkit` 属性由 WKWebView 在运行时注入，并非标准 DOM 类型。

```typescript
// ❌ 修复前（编译错误）
if (window.webkit && window.webkit.messageHandlers) { ... }

// ✅ 修复后
const wk = (window as any).webkit
if (wk && wk.messageHandlers && typeof wk.messageHandlers === 'object') { ... }
```

**经验总结**：
- WebView 注入的 JS 接口不在标准 TypeScript 类型定义中
- 使用 `as any` 是必要的，但应在函数内部局部使用，避免全局污染
- 更好的做法是声明全局类型扩展（`declare global`），但本项目为保持简洁使用了 `as any`

---

#### Bug 2: Vue `v-model` 在 `<details>` 元素上不合法

**问题描述**：
Vue 模板编译器限制 `v-model` 只能用于 `<input>`、`<textarea>`、`<select>` 表单元素。在 `<details>` 上使用 `v-model` 导致构建失败：
```
[vite:vue] v-model can only be used on <input>, <textarea> and <select> elements
```

**影响范围**：
集成指南的折叠面板 `<details class="integration-guide" v-model="showIntegrationGuide">`。

**修复方案**：
移除 `v-model`，改用 HTML 原生 `<details>` 的 `open` 属性行为（用户点击 `<summary>` 自动切换）。因集成指南不需要受控展开状态，直接用语义化的 `<details>` / `<summary>` 即可。

```html
<!-- ❌ 修复前（构建错误） -->
<details class="panel integration-guide" v-model="showIntegrationGuide">
  <summary>📖 集成指南</summary>

<!-- ✅ 修复后 -->
<details class="panel integration-guide">
  <summary>📖 集成指南</summary>
```

同时清理了 `script` 中对应的 `const showIntegrationGuide = ref(false)` 未使用变量。

**经验总结**：
- Vue 3 的 `v-model` 有严格的应用范围限制
- HTML 原生 `<details>` / `<summary>` 语义化元素自带展开/折叠功能，不需要 JS 控制
- 构建错误（compile-time error）比运行时错误更容易排查

---

#### Bug 3: TypeScript 未使用变量 (noUnusedLocals)

**问题描述**：
项目 `tsconfig.json` 开启了 `noUnusedLocals: true` 和 `noUnusedParameters: true`，任何声明但未使用的变量都会导致编译失败。

**涉及变量**：

| 文件 | 变量 | 原因 | 修复 |
|---|---|---|---|
| `useJsBridge.ts` | `params` (share handler) | 分享方法不需要使用参数 | 前缀加 `_` → `_params` |
| `Demo.vue` | `scanText` | 扫码功能未使用独立输入框 | 直接删除 |
| `Demo.vue` | `BridgeStrategy`, `BridgeCallRecord` | 类型导入后未使用 | 只导入 `useJsBridge` |
| `Demo.vue` | `showIntegrationGuide` | 移除 v-model 后变量冗余 | 删除 ref 声明 |

**修复方案**：

```typescript
// ❌ 修复前
handler: async (params: { title: string }) => ({...})

// ✅ 修复后：未使用参数前加 _
handler: async (_params: { title: string }) => ({...})
```

```typescript
// ❌ 修复前
import { useJsBridge, type BridgeStrategy, type BridgeCallRecord } from '...'

// ✅ 修复后：仅导入需要的
import { useJsBridge } from '../...'
```

**经验总结**：
- TypeScript strict 模式 + `noUnusedLocals` 能保证代码质量
- 未使用的参数用 `_` 前缀是 TypeScript 社区标准做法
- 导入类型时应只导入实际使用的（善用 VSCode 的自动导入优化功能）

---

#### Bug 4: Home.vue 残留语法错误

**问题描述**：
第一次删除 JSBridge 模拟版时，从 `modules` 数组中移除了 JSBridge 卡片条目，但残留了一个多余的 `},` 导致数组语法错误：
```
error TS1137: Expression or comma expected
error TS1128: Declaration or statement expected
```

**根因分析**：
```javascript
// 删除 JSBridge 卡片前：
{ /* dashboard card */ },
{ /* jsbridge card */ },    ← 被删除
}                           ← 正确结束
]

// 删除后（错误）：
{ /* dashboard card */ },
},                          ← 多了一个 }, ！产生语法错误
]
```

**修复方案**：
移除多余的 `},`。

**经验总结**：
- 批量编辑多个文件时容易忽略残留语法
- 删除代码块后应检查前后的括号匹配
- `vue-tsc` 的类型检查能可靠地捕捉这类错误

---

#### Bug 5: 从模拟版到真实版的架构重构

**问题描述**：
第一个版本的 JSBridge 实现是**模拟版**，内置 11 个模拟 Native 方法（`getDeviceInfo`、`showToast`、`getLocation` 等），通过 `setTimeout` 模拟异步延迟返回假数据。但这个设计存在根本性问题：

| 问题 | 影响 |
|---|---|
| 内置大量 mock 数据 | 代码冗余，与真实桥接无关 |
| 无环境检测 | 无法区分 iOS/Android/Browser |
| 假数据误导 | 开发者可能误以为这就是真实数据格式 |
| 无法用于生产 | 纯演示用途，代码需重写才能对接真实桥接 |

**重构决策**：
用户确认后完全删除了模拟版（~420 行），重建为真实版（~1050 行）。

**重构内容**：

| 对比维度 | 模拟版（已删） | 真实版（当前） |
|---|---|---|
| **Native 方法** | 内置 11 个 mock handler | 无预置，运行时动态调用真实桥接 |
| **延迟机制** | 内置随机 setTimeout 300~1500ms | 真实 Native 异步延迟 |
| **环境检测** | 无 | iOS / Android / WeChat / Browser |
| **桥接策略** | 仅有"模拟"模式 | 4 种策略 + 浏览器降级 |
| **回调管理** | 无（直接 resolve） | callbackId + pendingCallbacks |
| **超时保护** | 无 | 30 秒超时自动 reject |
| **错误处理** | 简单 try-catch | 逐级错误归约 + 日志记录 |
| **浏览器行为** | 运行假数据 | 优雅降级 + 引导提示 |
| **生产可用** | ❌ | ✅ |

**经验总结**：
- 第一时间理解用户需求是"真实调用"还是"模拟演示"至关重要
- 模拟版虽然开发成本低，但如果最终目标是生产可用，不如直接实现真实桥接
- 好的架构设计应该从第一天就考虑环境检测和策略抽象

---

### 4.3 关键设计决策记录

| 决策 | 选项 | 选择 | 理由 |
|---|---|---|---|
| 回调机制 | callbackId vs Promise.all | callbackId + pendingCallbacks Map | 支持超时、防内存泄漏、兼容所有策略 |
| 类型导出 | 全导出 vs 按需 | 全导出 | Demo 页面和环境调试可能需要访问类型 |
| 日志上限 | 无限制 vs 固定 | 50 条 | 防止内存泄漏，兼顾调试需要 |
| 浏览器 Mock | 默认开启 vs 可选 | 默认关闭，需显式 `enableBrowserMock: true` | 避免开发者误以为浏览器能调 Native |
| 策略检测 | 自动 + 可覆盖 | 自动 + `setStrategy()` | 大多数场景自动检测够用，特殊情况可手动 |
| iframe 清理 | 立即 vs RAF | `requestAnimationFrame` | 确保 iframe 已插入 DOM 后再移除，避免闪动 |

---

## 5. 项目职责

### 5.1 职责概述

作为该项目的**独立开发者**，完成了从需求分析、架构设计、编码实现、文档编写到调试修复的全流程工作。

### 5.2 具体职责

| 职责 | 具体内容 |
|---|---|
| **需求分析** | 分析 Hybrid 应用通信需求，确定 4 种桥接策略的技术选型 |
| **架构设计** | 设计环境检测引擎、策略路由层、回调管理系统的整体架构 |
| **核心开发** | 实现 `useJsBridge` composable（~1050 行），包含 4 种策略的完整通信逻辑 |
| **Demo 开发** | 开发交互式演示页面（~530 行），包含策略选择器、3 Tab 示例、集成指南 |
| **文档编写** | 编写万字技术文档（~1800 行），含原理图解、API 参考、iOS/Android 集成代码 |
| **类型定义** | 设计完整的 TypeScript 类型系统（5 个枚举/接口类型） |
| **错误处理** | 实现超时保护、环境降级、逐级错误归约 |
| **调试修复** | 修复 5 类编译错误（类型断言、模板语法、未使用变量、括号匹配、重构回归） |

### 5.3 技术难点攻克

1. **四种策略的统一抽象**：将 iOS/Android/URL Scheme/prompt 四种完全不同的通信机制抽象为同一个 `call()` 接口，内部通过策略模式路由
2. **异步回调的通用管理**：messageHandlers 和 URL Scheme 都是异步的，需要统一的 callbackId + CustomEvent 回调机制，且支持超时
3. **环境检测的鲁棒性**：不同 WebView 的接口检测方式不同，且需要在没有真实 Native 环境的浏览器中也能给出正确诊断
4. **TypeScript strict 模式兼容**：`window.webkit` 等 WebView 特有 API 不在标准类型中，需要安全的类型断言策略

---

## 6. 简历摘要

### 6.1 项目描述

> **JSBridge 混合应用通信模块**
>
> 独立设计并实现了一个生产环境可用的 JSBridge 通信库，用于 Hybrid 应用中 JavaScript 与 Native (iOS/Android) 的双向通信。支持 4 种桥接策略（WKWebView messageHandlers、Android @JavascriptInterface、URL Scheme、prompt），并具备自动环境检测、策略切换、Promise 封装、超时保护、浏览器降级等能力。配套完整的交互式 Demo 页面和万字技术文档，提供 iOS (Swift) 和 Android (Kotlin) 端集成代码示例。

### 6.2 技术栈

```
Vue 3 (Composition API) · TypeScript (strict) · Vite
WKWebView (iOS) · WebView (Android)
CustomEvent · iframe URL Scheme · JNI Bridge
```

### 6.3 项目职责

- **架构设计**：设计环境检测→策略路由→回调管理的三层架构，抽象 4 种桥接策略的统一调用接口
- **核心开发**：实现 `useJsBridge` composable（~1050 行），覆盖 JS→Native 调用、Native→JS 事件推送、Handler 注册三种通信模式
- **Demo 开发**：构建完整的交互式演示页面（~530 行），实现在线策略切换、事件模拟、Handler 模拟等调试功能
- **文档编写**：编写万字技术文档（~1800 行），包含 4 种策略的原理图解、API 参考、iOS Swift / Android Kotlin 集成指南
- **质量保障**：通过 TypeScript strict 模式 + `vue-tsc` 类型检查，修复 5 类编译错误，确保零警告构建

### 6.4 关键词

```
JSBridge · Hybrid App · WebView · WKWebView · Vue 3 · TypeScript
iOS/Android Bridge · URL Scheme · CustomEvent · 环境检测
```

---

### 附录 A：相关文件索引

| 文件 | 路径 | 用途 |
|---|---|---|
| 核心 Composable | `src/composables/useJsBridge.ts` | JSBridge 通信逻辑 |
| 演示页面 | `src/views/jsbridge/Demo.vue` | 交互式 Demo |
| 技术文档 | `src/views/jsbridge/README.md` | 详细原理与集成指南 |
| 本摘要 | `docs/jsbridge-project-summary.md` | 技术总结与简历内容 |
| 路由配置 | `src/router/index.ts` | `/jsbridge` 路由注册 |
| 首页入口 | `src/views/Home.vue` | 首页卡片入口 |

### 附录 B：构建命令

```bash
pnpm run dev      # 开发服务器（Vite :3000）
pnpm run build    # 生产构建 + TypeScript 类型检查
pnpm run server   # 后端服务（:3001，可选）
```

---

> **文档版本**: 1.0.0
> **最后更新**: 2026-07-08
> **作者**: GitHub Copilot (DeepSeek V4 Flash)
