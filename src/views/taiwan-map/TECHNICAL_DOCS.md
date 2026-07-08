# 台湾旅游导览 — SVG 交互式地图 Demo 技术文档

---

## 目录

1. [项目概述](#1-项目概述)
2. [技术栈](#2-技术栈)
3. [架构设计](#3-架构设计)
4. [核心功能实现](#4-核心功能实现)
5. [Bug 修复记录](#5-bug-修复记录)
6. [简历可用内容](#6-简历可用内容)

---

## 1. 项目概述

一个基于 Vue 3 + SVG 的**交互式台湾旅游导览地图**，纯前端实现。用户可以通过鼠标拖拽、滚轮缩放浏览台湾地图，点击县市区域查看详情，点击景点标记弹出景点介绍，并支持按分类筛选景点。

### 功能列表

- **SVG 台湾地图**：绘制台湾本岛轮廓 + 澎湖/金门/马祖离岛，19 个县市区域
- **区域交互**：悬停高亮、点击选中，右侧信息面板联动展示区域详情
- **景点标记**：31 个景点覆盖全台，含 emoji 图标、分类标签，点击弹出详情弹窗
- **分类筛选**：6 个分类标签（全部/自然风光/人文历史/美食夜市/地标建筑/主题乐园）过滤地图标记
- **缩放平移**：鼠标滚轮缩放（以鼠标位置为中心）、拖拽平移、缩放控件按钮
- **响应式布局**：窄屏时自动切换为上下排列

### 文件结构

```
src/views/taiwan-map/
├── Demo.vue              # 主页面：布局 + 状态管理 + 交互协调
├── TaiwanMap.vue         # SVG 地图组件：渲染 + 缩放/平移 + 交互事件
├── InfoPanel.vue         # 信息面板：概况 / 区域详情 / 景点详情 三态切换
├── AttractionPopup.vue   # Teleport 模态弹窗：景点完整信息展示
├── data.ts               # 数据层：SVG path、县市区划、景点、台湾概况
├── constants.ts          # 配置：分类定义、配色主题、常量
├── types.ts              # TypeScript 类型定义
└── TECHNICAL_DOCS.md     # 本文档
```

---

## 2. 技术栈

| 层面 | 技术 |
|------|------|
| **前端框架** | Vue 3 (`<script setup lang="ts">`) |
| **构建工具** | Vite 5 |
| **语言** | TypeScript 5 (strict 模式) |
| **路由** | Vue Router 4 (lazy loading) |
| **地图渲染** | 原生 SVG (Scalable Vector Graphics) |
| **样式方案** | Scoped CSS + CSS 变量（深色主题） |
| **HTTP 客户端** | Axios（项目中其他模块使用，本 Demo 纯前端无需后端） |

### 关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 地图渲染 | SVG 而非 Canvas/WebGL | 原生 DOM 交互、事件处理简单、SEO 友好、无需第三方库 |
| 缩放实现 | SVG `<g>` transform | 与 viewBox 坐标系一致，无需 CSS transform 坐标转换问题 |
| 弹窗 | Teleport + `<Transition>` | 避免 z-index 层级问题，自带进出动画 |
| 数据类型 | TypeScript 严格模式 | 保证数据结构的类型安全 |
| 状态管理 | Vue `ref`/`computed` 组合 | 模块级状态，无需 Pinia/Vuex |

---

## 3. 架构设计

### 3.1 组件树

```
Demo.vue（主页面）
├── Header（标题 + 返回按钮 + 景点计数）
├── CategoryBar（分类筛选标签栏）
├── main-content
│   ├── TaiwanMap.vue（SVG 地图）
│   │   ├── SVG <g transform>（缩放/平移容器）
│   │   ├── 离岛 paths + labels
│   │   ├── 台湾本岛轮廓 path
│   │   ├── 县市 region paths（19 个）
│   │   ├── 景点 marker groups（31 个，含 hitarea + icon + label）
│   │   └── defs（滤镜）
│   └── InfoPanel.vue（信息面板）
│       ├── 台湾概况模式
│       ├── 区域详情模式
│       └── 景点详情模式
└── AttractionPopup.vue（Teleport 弹窗）
```

### 3.2 数据流

```
用户交互 → TaiwanMap emits → Demo.vue 状态更新
                                    ├── selectedRegionId → InfoPanel 显示区域详情
                                    ├── selectedAttraction + showPopup → AttractionPopup 弹窗
                                    └── selectedRegionId → TaiwanMap props 高亮区域
```

### 3.3 SVG 坐标系与缩放数学

地图使用 `viewBox="0 0 500 600"`，内部 `<g>` 的 transform 公式：

```
transform = translate(panX + 250*(1-scale), panY + 300*(1-scale)) scale(scale)
```

- `(250, 300)` 是 SVG viewBox 中心点
- `panX/panY` 是用户拖拽产生的偏移量
- 缩放以中心点为基准，保持地图居中

---

## 4. 核心功能实现

### 4.1 SVG 地图渲染

台湾本岛轮廓使用一条连续的贝塞尔曲线路径（`C` 命令），19 个县市各自有独立的封闭合路径。各县市的 SVG path 数据在 `data.ts` 中定义，配合 `getRegionColor()` / `getRegionStroke()` / `getRegionOpacity()` 函数实现悬停和选中的高亮效果。

### 4.2 景点标记点击（SVG pointer-events 解决方案）

**问题**：SVG 的 `<circle>` 元素会拦截 `<g>` 父元素的点击事件，导致难以点击到正确的标记。

**方案**：为每个标记组添加一个透明的大圆（r=20）作为点击命中区域（hit area），同时将视觉元素（光圈、外圈、图标、文字）的 `pointer-events` 设为 `none`：

```css
.marker-hitarea { pointer-events: all; cursor: pointer; }
.marker-ring,
.marker-glow,
.marker-icon,
.marker-label { pointer-events: none; }
```

这样点击事件由透明的 hit area 捕获，视觉元素只负责显示，互不干扰。

### 4.3 缩放与平移

实现功能：
- **滚轮缩放**：`@wheel.prevent` 捕获滚轮事件，以鼠标位置为中心缩放
- **拖拽平移**：`mousedown` → `mousemove` → `mouseup` 三件套
- **按钮控制**：`zoomIn()` / `zoomOut()` / `zoomReset()` 通过 `defineExpose` 暴露

缩放范围：0.5x ~ 4x，步进 0.15。详见下文 Bug 修复 #2。

### 4.4 分类筛选与信息面板联动

分类筛选通过 `activeCategory` 状态驱动：
- `TaiwanMap` 根据 `activeCategory` 计算 `visibleAttractions`，只渲染匹配的标记
- 点击标记时：弹窗显示景点详情 + 信息面板切换至对应区域详情
- 弹窗关闭后：信息面板保留区域详情，不丢失上下文

### 4.5 弹窗过渡动画

```vue
<Transition name="popup">
  <div v-if="attraction" class="popup-overlay">...</div>
</Transition>
```

```css
.popup-enter-active { transition: all 0.3s ease-out; }
.popup-enter-from .popup-card { transform: scale(0.85) translateY(20px); }
```

---

## 5. Bug 修复记录

### Bug #1: SVG 标记点点击被拦截

**现象**：点击一个景点标记时，附近另一个标记的圆形元素拦截了点击事件，导致无法选中目标标记。

**根因**：SVG 中后渲染的 `<circle>` 元素叠在前面的元素之上，`<g>` 元素的点击区域由其子元素决定，`<circle>` 占据了上方层级。

**修复**：
1. 在每个 `<g>` 内部添加一个透明的 `<circle r="20" fill="transparent" class="marker-hitarea">` 作为命中区域
2. 将视觉子元素（`marker-ring`、`marker-glow`、`marker-icon`、`marker-label`）的 `pointer-events` 设为 `none`
3. 只有 hit area 接收指针事件，视觉元素只负责渲染

**关键代码**：
```tsx
<g @click="emit('selectAttraction', att)">
  <circle r="20" fill="transparent" class="marker-hitarea" />
  <circle r="12" class="marker-ring" />
  <text class="marker-icon">{{ att.icon }}</text>
  <text class="marker-label">{{ att.name }}</text>
</g>
```

### Bug #2: 滚轮缩放后地图飞出可视区域

**现象**：鼠标滚轮一滚，地图就"飞"走了——要么缩到看不见的角落，要么大幅偏离鼠标位置。

---

#### 打个比方

> 你拿着一张台湾地图（SVG），想用放大镜看台北。放大镜对准台北（鼠标位置），但放大后却发现放大镜照到了海上——地图"跑"了。

#### 为什么会跑？

地图的缩放由一条数学公式控制。这个公式要回答一个问题：

> **"放大地图后，我应该往哪边挪，才能让鼠标指着的那个点原地不动？"**

公式需要三个信息：
- 当前地图位置（`oldTx`）— 单位：**地图坐标**（0~500）
- 缩放比例（`ratio`）
- 鼠标位置 — 单位：取决于你给它什么

#### 错误：把厘米当成米来算

原来的代码犯了一个**单位不统一**的错误：

```
鼠标位置 = e.clientX - rect.left  → 单位是"像素"（比如 350px）
地图位置 = panX + cx * (1 - scale) → 单位是"地图坐标"（0~500）
```

像素值和地图坐标值直接混在一起做加减乘除，就像：

> 量桌子长度时，用米尺量出 1.2 米，用英寸尺量出 47 英寸，然后把 `1.2 + 47` 当作总长度。

结果当然不对。

---

#### 坐标系图解

SVG 渲染管线涉及三个坐标系，Bug 就是因为搞混了它们：

```mermaid
flowchart LR
    A["🖱️ 鼠标像素坐标<br/>clientX: 350px"] 
    B["🗺️ SVG viewBox 坐标<br/>0 ~ 500"]
    C["🔄 &lt;g&gt; transform<br/>translate + scale"]
    D["📺 屏幕渲染"]

    A -- "需要映射" --> B
    B -- "经过 transform" --> C
    C -- "viewBox 映射" --> D
    
    style A fill:#fce4ec
    style B fill:#e3f2fd
    style C fill:#f3e5f5
    style D fill:#e8f5e9
```

| 坐标系 | 范围 | 含义 |
|--------|------|------|
| 鼠标像素坐标 `clientX` | 0 ~ 容器宽度（约 500~900px） | 鼠标在屏幕上的物理位置 |
| SVG viewBox 坐标 | 0 ~ 500 | 地图内部的世界坐标 |
| `<g>` 变换后坐标 | 由 `scale` 和 `translate` 决定 | 元素在 viewBox 中的最终位置 |

**Bug 的关键**：像素坐标 `(350px)` 被直接塞进了本该用 viewBox 坐标 `(0~500)` 的公式里。

---

#### 修复思路

**Step 1 — 单位转换**：把像素坐标换算成地图坐标

```
地图坐标 = 像素坐标 / 容器宽度 × 500
```

就像英寸转厘米：`47英寸 × 2.54 = 119.4厘米`，统一单位后再计算。

**Step 2 — 一次计算，不覆盖**：删掉重复的赋值逻辑，只算一次。

```
旧的地图位置 → 应用缩放比 → 新的地图位置 → 反推 panX/panY
```

---

#### 修复前后代码对比

**修复前（错误）**：

```ts
// ❌ 像素坐标 350px 直接与地图坐标 0~500 混算
const mxVp = e.clientX - rect.left           // 350px
const newTx = oldTx * ratio + mxVp * (1 - ratio)  // 350 × 0.15 ≈ 52.5

// ❌ 重复计算覆盖
panX.value = 第一次公式(...)
panX.value = 第二次公式(...)  // 覆盖了第一次
```

**修复后（正确）**：

```ts
// ✅ 先做单位换算：像素 → 地图坐标
const mxSvg = (e.clientX - rect.left) / rect.width * 500   // 350/700*500 = 250

// ✅ 统一单位后计算，只算一次
const newTx = oldTx * ratio + mxSvg * (1 - ratio)          // 0 + 250*(-0.15) = -37.5
panX.value = newTx - cx * (1 - newScale)                   // -37.5 + 37.5 = 0
```

---

#### 验证结果

| 测试场景 | 操作 | 鼠标漂移 |
|---------|------|---------|
| 🎯 地图中心放大 3 次 | 鼠标指中心，滚轮 3 次 | **0px** |
| 🎯 左上角放大 3 次 | 鼠标指左上角，滚轮 3 次 | **0px** |
| 🎯 右下角放大 3 次 | 鼠标指右下角，滚轮 3 次 | **0px** |
| 🔄 缩放往返测试 | 放大 5 次 → 缩小 5 次 | scale 回到 **1.0** |

无论在哪里缩放，鼠标下方的地图点都纹丝不动。

### Bug #3: 信息面板与弹窗内容冗余

**现象**：点击景点标记后，信息面板和弹窗同时显示完全相同的景点详情，体验冗余。

**修复**：将信息面板设计为跟随 `selectedRegionId` 展示区域详情，弹窗专门展示景点详情。点击标记时 `selectedRegionId` 同步更新为该景点所在区域，使得弹窗展示景点、面板展示区域，两者互补不重复。

---

## 6. 简历可用内容

### 项目描述

**SVG 交互式台湾旅游导览地图**

基于 Vue 3 + TypeScript + SVG 实现的纯前端交互式地图应用。绘制了包含 19 个县市、31 个景点的台湾旅游地图，支持区域点击高亮、景点标记弹窗、分类筛选、鼠标滚轮缩放与拖拽平移等功能。视觉效果参考日系旅游 App 风格，采用深色主题与圆润卡片 UI。

### 技术栈

```
Vue 3 · TypeScript · Vite 5 · Vue Router 4 · SVG · CSS Variables
```

### 项目职责

- **架构设计**：独立完成组件拆分（地图/信息面板/弹窗）、数据流设计（props down + events up）、状态管理方案
- **SVG 地图渲染**：使用 SVG path 绘制台湾本岛轮廓与县市区划，实现悬停高亮与点击选中交互
- **缩放/平移引擎**：基于 SVG `<g>` transform 实现鼠标滚轮缩放（以鼠标位置为中心）和拖拽平移，缩放范围 0.5x~4x
- **交互优化**：解决 SVG 元素 pointer-events 层级拦截问题，采用透明 hit area 方案优化点击体验
- **Bug 修复**：修复滚轮缩放坐标系不匹配导致的地图飞出问题（像素坐标→viewBox 坐标映射），确保多位置、多方向缩放的精确性
- **响应式适配**：使用 CSS Grid + media query 实现窄屏自动切换布局

### 可写在简历上的要点

```
• 精通 Vue 3 Composition API + TypeScript 组件开发
• 深入理解 SVG 坐标系与变换矩阵，独立实现以鼠标为中心的地图缩放算法
• 熟练解决 SVG 元素层级与 pointer-events 交互问题
• 具备完整的组件化架构设计能力（数据流、状态管理、组件拆分）
• 有滚动缩放、拖拽平移等复杂手势交互的开发经验
• 注重细节与用户体验，能系统性定位和修复边界 case 问题
```
