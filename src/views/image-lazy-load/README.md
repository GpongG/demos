# 图片懒加载 — 技术文档

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [核心功能实现](#4-核心功能实现)
5. [性能对比分析](#5-性能对比分析)
6. [简历可用内容](#6-简历可用内容)

---

## 1. 项目概述

### 1.1 功能

- **即时加载**（对照组）：`<img src="...">`，所有图片立即发起请求
- **Native `loading="lazy"`**：使用浏览器原生 HTML 属性延迟加载
- **IntersectionObserver 自定义指令**：基于 `v-lazy` 全局指令，进入视口时才加载

### 1.2 交互特性

- 三面板并排对比，每面板 15 张图片
- 每个图片格显示状态徽章（等待中 ✓ / 已加载 ✓ / 加载失败 ✗）
- 全局加载进度条实时反映总加载完成数
- 骨架屏占位 + 脉冲光效 + 加载淡入动画 + 加载失败灰显
- 回到顶部按钮

### 1.3 文件结构

```
src/
├── composables/
│   └── useLazyLoad.ts              # v-lazy 指令定义
├── views/
│   └── image-lazy-load/
│       ├── Demo.vue                # 主 Demo 页面
│       └── README.md               # 本文档
├── main.ts                         # 全局指令注册
├── router/index.ts                 # 路由
└── views/Home.vue                  # 入口卡片
```

---

## 2. 技术栈

| 层面 | 技术 |
|------|------|
| 前端框架 | Vue 3 (`<script setup lang="ts">`) |
| 构建工具 | Vite 5 |
| 类型系统 | TypeScript 5 |
| 路由 | Vue Router 4 (createWebHistory) |
| 懒加载实现 | IntersectionObserver API |
| 图片源 | picsum.photos（外部占位图服务） |

### 关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 指令 vs 组件 | 全局自定义指令 `v-lazy` | 与项目中 `v-permission` 模式一致；无需封装额外组件，直接作用于 `<img>` |
| 图片服务 | picsum.photos | 稳定免费，`/seed/` 支持确定性 URL，确保刷新后图片不变 |
| 加载状态管理 | reactive 数组 + @load/@error | 轻量，无需额外状态库 |
| 骨架屏 | CSS `@keyframes` 脉冲动画 | 纯 CSS 实现，零 JS 开销 |

---

## 3. 架构设计

### 3.1 组件树

```
App.vue
 └── router-view
      ├── Home.vue                      ← 入口卡片
      └── ImageLazyLoad/Demo.vue        ← 本 Demo
           ├── status-bar               ← 全局加载进度
           ├── panel 1 (immediate)       ← 即时加载 × 15
           ├── panel 2 (native)          ← loading="lazy" × 15
           └── panel 3 (observer)        ← v-lazy × 15
```

### 3.2 数据流

```
Demo.vue (reactive imageStates)
  │
  ├── panel 0: <img :src="url" @load="onImageLoad(0, i)" />
  ├── panel 1: <img :src="url" loading="lazy" @load="onImageLoad(1, i)" />
  └── panel 2: <img v-lazy="url" @load="onImageLoad(2, i)" />
                    │
                    └── useLazyLoad.ts
                         ├── mounted: 保存 URL → 移除 src → 开始 IntersectionObserver 观察
                         ├── onIntersect: el.src = el.dataset.src → 停止观察
                         ├── onLoad: data-loaded="true" + .lazy-loaded class
                         └── unmounted: 断开 Observer
```

### 3.3 全局指令注册流程

```ts
// main.ts
import { vLazy } from './composables/useLazyLoad'
app.directive('lazy', vLazy)
```

```ts
// useLazyLoad.ts
export const vLazy: Directive<HTMLImageElement, string | { src: string; rootMargin?: string }> = {
  mounted(el, { value }) { /* ... */ },
  unmounted(el) { /* ... */ },
}
```

---

## 4. 核心功能实现

### 4.1 `v-lazy` 指令生命周期

```typescript
export const vLazy: Directive<HTMLImageElement, string | { src: string; rootMargin?: string }> = {
  mounted(el, { value }) {
    // 1. 保存真实 URL，移除 src 阻止提前加载
    el.dataset.src = typeof value === 'string' ? value : value.src
    el.removeAttribute('src')

    // 2. 标记占位状态（骨架屏样式钩子）
    el.classList.add('lazy-placeholder')

    // 3. 监听加载完成 / 失败（各一次）
    el.addEventListener('load', () => { /* 切换为 loaded 状态 */ }, { once: true })
    el.addEventListener('error', () => { /* 切换为 error 状态 */ }, { once: true })

    // 4. IntersectionObserver 监视
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const img = entry.target as HTMLImageElement
          img.src = img.dataset.src!  // ← 真正加载图片
          observer.unobserve(img)     // ← 加载后停止观察
        }
      }
    }, { rootMargin })

    observer.observe(el)
  },

  unmounted(el) {
    // 组件卸载时断开 Observer，防止内存泄漏
    const observer = elObserverMap.get(el)
    if (observer) {
      observer.unobserve(el)
      elObserverMap.delete(el)
    }
  },
}
```

### 4.2 CSS 骨架屏动效

```css
.lazy-placeholder {
  background: linear-gradient(90deg, #2a2a2a 25%, #353535 50%, #2a2a2a 75%);
  background-size: 200% 100%;
  animation: lazy-shimmer 1.5s ease-in-out infinite;
}

@keyframes lazy-shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.lazy-loaded {
  animation: lazy-fadein 0.35s ease;
}
```

> 骨架屏样式定义在**非 scoped** `<style>` 块中，因为 `v-lazy` 指令动态添加的 class 需要全局生效才能被正确应用。

### 4.3 三种策略的模板渲染

```vue
<!-- 面板 1：即时加载 -->
<img :src="img.url" @load="..." @error="..." />

<!-- 面板 2：Native Lazy -->
<img :src="img.url" loading="lazy" @load="..." @error="..." />

<!-- 面板 3：IntersectionObserver -->
<img v-lazy="img.url" @load="..." @error="..." />
```

每个面板共用相同的 `onImageLoad` / `onImageError` 回调，通过 `panelIndex` 区分，更新 `reactive` 状态数组。

---

## 5. 性能对比分析

| 维度 | 即时加载 | Native `loading="lazy"` | IntersectionObserver `v-lazy` |
|------|----------|------------------------|-------------------------------|
| **加载时机** | 页面渲染即加载 | 距视口一定距离（浏览器决定） | 进入视口时（可配置 rootMargin） |
| **额外 JS** | 无 | 无 | 约 1KB（指令代码） |
| **触发阈值控制** | — | ❌ 不可定制 | ✅ `rootMargin` 参数 |
| **加载状态可视化** | ❌ 原生支持有限 | ❌ 原生支持有限 | ✅ `.lazy-placeholder` / `.lazy-loaded` / `.lazy-error` |
| **SEO 友好** | ✅ | ✅（浏览器保留预加载提示） | ⚠️ 需要 SSR / 预渲染配合 |
| **兼容性** | ✅ 全部 | ✅ 现代浏览器 | ✅ 现代浏览器（Polyfill 可降级） |
| **内存泄漏风险** | — | — | 需手动 `unobserve`（本实现已处理） |

### 场景推荐

- **首屏关键图片** → 即时加载（减少 LCP）
- **长列表非首屏图片** → Native `loading="lazy"`（零成本，够用）
- **需要加载动效 / 自定义阈值 / 错误回退** → IntersectionObserver 指令（最佳控制力）
- **需要兼容低版本浏览器** → IntersectionObserver + polyfill（或降级为即时加载）

---

## 6. 简历可用内容

### 项目描述

> 实现了一个图片懒加载技术 Demo，对比 Native `loading="lazy"` 和基于 IntersectionObserver 的自定义 `v-lazy` 指令两种延迟加载方案。支持骨架屏占位、加载淡入动画、错误回退，以及全局加载进度追踪。

### 技术栈

- Vue 3 + TypeScript + Vite
- IntersectionObserver API
- Vue 全局自定义指令

### 项目职责

- 设计并实现 `v-lazy` 全局自定义指令，支持 `rootMargin` 参数
- 注册为全局指令，与项目中 `v-permission` 模式保持一致
- 实现骨架屏脉冲光效动画 + 加载淡入过渡 + 错误灰显降级
- 三策略对比面板：实时加载进度追踪，可视化加载行为差异
- 严格处理 Observer 内存泄漏（WeakMap + unmounted 清理）
