# 虚拟列表演示

## 📖 目录

- [概述](#概述)
- [技术栈](#技术栈)
- [架构设计](#架构设计)
  - [文件结构](#文件结构)
  - [自实现架构](#自实现架构)
  - [数据流](#数据流)
- [核心功能实现](#核心功能实现)
  - [数据生成](#1-数据生成-usevirtuallistdata)
  - [自实现虚拟滚动](#2-自实现虚拟滚动-customvirtualscroll)
  - [vue-virtual-scroller 实现](#3-vue-virtual-scroller-实现-vuevirtualscrollerimpl)
- [Bug 修复记录](#bug-修复记录)
- [两种方案对比](#两种方案对比)
- [简历可用内容](#简历可用内容)
  - [项目描述](#项目描述)
  - [技术栈-1](#技术栈)
  - [项目职责](#项目职责)

---

## 概述

本 Demo 展示了两种虚拟滚动（Virtual Scroll）实现方案，均支持**不定高列表项**，通过 Tab 切换对比体验。

| 实现方式 | 核心依赖 | 不定高方案 | 代码量 |
|---------|---------|-----------|-------|
| 自实现 | 无第三方依赖 | ResizeObserver + 位置缓存 | ~200 行 |
| vue-virtual-scroller | vue-virtual-scroller v3 | RecycleScroller + sizeField 预估高度 | ~40 行 |

## 技术栈

| 项目 | 内容 |
|------|------|
| 前端框架 | Vue 3 (Composition API + `<script setup>`) |
| 构建工具 | Vite 5 |
| 语言 | TypeScript |
| 第三方库 | vue-virtual-scroller v3 (RecycleScroller) |
| 数据生成 | 自实现 composable，4 种内容类型 |

## 架构设计

### 文件结构

```
src/
├── composables/
│   └── useVirtualListData.ts          # 不定高模拟数据生成 + 预估高度
└── views/
    └── virtual-list/
        ├── Demo.vue                    # 主页面（Tab 切换）
        ├── CustomVirtualScroll.vue     # 自实现虚拟滚动
        ├── VueVirtualScrollerImpl.vue  # vue-virtual-scroller 封装
        ├── VirtualListItemRenderer.vue # 列表项渲染器（共享）
        └── README.md                   # 本文档
```

### 自实现架构

```mermaid
flowchart TD
    A[用户滚动] --> B[onScroll 事件]
    B --> C[更新 scrollTop]
    C --> D[二分查找 visibleRange]
    D --> E[计算 offsetY]
    E --> F[渲染可见 items + buffer]

    G[Item 挂载] --> H[ResizeObserver 测量实际高度]
    H --> I[更新 measuredHeights Map]
    I --> J[scheduleRebuild 重建 positions]
    J --> D
```

### 数据流

```mermaid
flowchart LR
    A[useVirtualListData] -->|items| B[Demo.vue]
    B -->|items| C[CustomVirtualScroll]
    B -->|items| D[VueVirtualScrollerImpl]
    C & D -->|item| E[VirtualListItemRenderer]
```

## 核心功能实现

### 1. 数据生成 (useVirtualListData)

生成 4 种内容类型的模拟数据，天然产生不同高度：

| 类型 | 内容 | 预估高度 |
|------|------|---------|
| `text` | 短/中/长文本段落 | 56 / 80 / 200 px |
| `image` | 标题 + 不同宽高比占位图 | 230-380 px（根据比例） |
| `card` | 标题 + 描述 + 标签 + 元信息 | 180 px |
| `mixed` | 周报风格：总结 + 进度条 + 统计 | 250 px |

数据生成时同步计算 `estimatedHeight` 字段，供 `RecycleScroller` 定位使用。

### 2. 自实现虚拟滚动 (CustomVirtualScroll)

#### 核心算法

```
1. 初始化 positions[] 数组：每个 item 预估默认高度 100px
   positions[i] = { top, height: 100, bottom: top + 100 }

2. Item 挂载后，ResizeObserver 测量实际 DOM 高度
   → 更新 measuredHeights Map
   → requestAnimationFrame 批量重建 positions[]

3. 滚动时二分查找：
   - findStartIndex: positions[mid].bottom > scrollTop
   - findEndIndex: positions[mid].top < scrollTop + containerHeight

4. 渲染可见范围 ± buffer（默认 5 个）
   → translateY(positions[start].top) 定位

5. 幽灵元素撑开滚动条：totalHeight = positions[last].bottom
```

#### 位置缓存重建

```typescript
function rebuildPositions() {
  let top = 0
  for (let i = 0; i < items.length; i++) {
    const h = measuredHeights.get(i) ?? defaultHeight
    positions[i] = { top, height: h, bottom: top + h }
    top += h
  }
  totalHeight = top
}
```

#### 二分查找

```typescript
function findStartIndex(scrollTop: number): number {
  let lo = 0, hi = positions.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (positions[mid].bottom <= scrollTop) lo = mid + 1
    else hi = mid
  }
  return lo
}
```

#### 关键设计

- **`scheduleRebuild`**：使用 `requestAnimationFrame` + `dirty` 标志批量重建位置，避免同一帧内多次 ResizeObserver 回调触发重复计算
- **`buffer` 机制**：可见区域上下各多渲染 5 个 item，防止快速滚动白屏
- **`handleItemRef`**：通过函数 ref 在 item 挂载/卸载时管理 ResizeObserver 生命周期，防止内存泄漏

### 3. vue-virtual-scroller 实现 (VueVirtualScrollerImpl)

使用 `RecycleScroller`，通过 `sizeField` 读取数据预置的预估高度，配合 `buffer` 实现无缝滚动：

- **RecycleScroller**: 库的核心虚拟滚动组件，`sizeField` 指定 item 上存储高度的字段名
- **预估高度**: 数据生成时根据内容类型和长度计算（`estimatedHeight`），无需 ResizeObserver 异步测量
- **buffer=10**: 可见区域外预渲染少量 item

```vue
<RecycleScroller
  :items="items"
  size-field="estimatedHeight"
  :buffer="10"
  key-field="id"
>
  <template #default="{ item }">
    <VirtualListItemRenderer :item="item" />
  </template>
</RecycleScroller>
```

## Bug 修复记录

### Bug 1: DynamicScroller 快速滚动空白

**问题**：使用 `DynamicScroller` + `DynamicScrollerItem`（官方推荐的不定高方案）时，快速滚动出现明显空白。

**根因**：`DynamicScrollerItem` 使用 `ResizeObserver` 异步测量 item 实际高度。在快速滚动时，新 item 挂载后需要等待下一个 frame 的 ResizeObserver 回调才能确定高度，期间 scroller 无法正确定位，导致空白。

**尝试过的方案**：

| 尝试 | 结果 |
|------|------|
| 降低 `minItemSize`（54→24）让池子更大 | 无效 |
| 透传 `buffer="80"` 给内部 RecycleScroller | 空白时间缩短但仍可见 |
| 加 `prerender="30"` + `update-interval="0"` | 改善有限 |
| `DynamicScrollerItem` 加 `:emit-resize="true"` | 无效 |

**最终方案**：放弃 `DynamicScroller`，改用 `RecycleScroller` + `sizeField`。数据生成时根据内容类型和文本长度预计算 `estimatedHeight`，scroller 直接读取无需测量，从根本上消除了异步延迟。

### Bug 2: RecycleScroller + itemSize=null 不渲染

**问题**：初次尝试 `RecycleScroller` 时传入 `:item-size="null"`，页面全空白。

**根因**：`itemSize=null` 表示"未知尺寸"，但 `RecycleScroller` 本身不具备测量能力——测量需要 `DynamicScrollerItem` 配合。没有尺寸信息时 scroller 无法计算布局，渲染结果为空。

**修复**：改用 `size-field="estimatedHeight"`，提供具体数值而非 null。

### Bug 3: ResizeObserver 未正确清理

**问题**：自实现方案中，item 移出可见区域时 ResizeObserver 仍持有引用，造成内存泄漏。

**根因**：函数 ref 只处理了挂载（element 非 null），未处理卸载（element 为 null）。

**修复**：在 `handleItemRef` 中处理 null 分支，调用 `observer.disconnect()` 并从 `observerMap` 中移除。

## 两种方案对比

| 维度 | 自实现 | vue-virtual-scroller |
|------|--------|---------------------|
| 不定高方案 | ResizeObserver + 位置缓存 | RecycleScroller + sizeField 预估高度 |
| 快速滚动 | ✅ 无缝衔接 | ✅ 预估高度 + buffer 无空白 |
| 高度精度 | ✅ ResizeObserver 实时测量 | ⚠️ 依赖数据预估，可能有偏差 |
| 查找算法 | 二分查找 O(log n) | 内部优化（双向链表 + 缓存） |
| 内存管理 | 手动管理 ResizeObserver 生命周期 | 库自动处理 |
| Bundle 大小 | ~3 KB | ~15 KB (gzip) |
| 功能丰富度 | 基础（仅垂直滚动） | Grid、Page Mode、Window Scroller |
| 可定制性 | 完全控制每一行代码 | 受限于暴露的 Props/API |
| 维护成本 | 自维护算法 | 依赖社区更新 |
| 学习曲线 | 需要理解核心原理 | 学习库 API |
| 适用场景 | 学习原理、定制需求、轻量场景 | 快速集成、数据可预估高度 |

## 简历可用内容

### 项目描述

**虚拟列表组件库**：从零实现了一套支持不定高列表项的虚拟滚动组件，同时集成 `vue-virtual-scroller` 库实现对比方案，通过 Tab 切换直观展示两种实现方式的差异。自实现方案核心包括 ResizeObserver 高度测量、二分查找定位、位置缓存重建等算法；库方案使用 `RecycleScroller` + `sizeField` 预估高度实现无缝滚动。项目包含 10,000 条模拟数据、4 种内容类型（文本/图片/卡片/混合），在生产构建中验证通过。

### 技术栈

- **前端框架**: Vue 3 (Composition API + `<script setup>`, TypeScript)
- **构建工具**: Vite 5
- **第三方库**: vue-virtual-scroller v3
- **核心技术**: 虚拟滚动、ResizeObserver、二分查找、DOM 池化复用

### 项目职责

- **架构设计**：设计 composable 层分离数据生成与渲染逻辑，共享列表项渲染组件，Tab 切换两种实现便于对比
- **自实现虚拟滚动**：从零实现核心算法，包括位置缓存数组管理、二分查找 O(log n) 可见范围定位、ResizeObserver 异步高度测量、requestAnimationFrame 批量重建
- **库集成与问题排查**：集成 vue-virtual-scroller v3，解决 DynamicScroller 快速滚动空白问题（最终通过 RecycleScroller + sizeField 方案根治），排查 ResizeObserver 内存泄漏
- **性能优化**：使用 dirty 标志防抖、requestAnimationFrame 批量更新、合理设置 buffer 值平衡 DOM 节点数与滚动流畅度
- **Demo 页面开发**：实现 Tab 切换、数据量级控制（1K/5K/10K）、实时滚动日志、方案对比表等功能
