# Flexbox 布局用法 — 交互式演示

> **目录**
>
> - [📋 项目概述](#-项目概述)
> - [🎯 技术栈](#-技术栈)
> - [🏗 架构设计](#-架构设计)
> - [🎮 Tab 详解](#-tab-详解)
>   - [Tab 1: 弹性项目](#tab-1-弹性项目)
>   - [Tab 2: 排列对齐](#tab-2-排列对齐)
>   - [Tab 3: 常见布局](#tab-3-常见布局)
> - [💡 Flexbox 核心概念速查](#-flexbox-核心概念速查)
>   - [容器属性](#容器属性)
>   - [项目属性](#项目属性)
> - [📁 文件结构](#-文件结构)

---

## 📋 项目概述

**Flexbox 布局用法**是一个交互式 CSS Flexbox 学习演示工具。通过三个 Tab 分别展示弹性项目属性控制、容器排列对齐、以及四种常见布局模式（圣杯布局 / 导航栏 / 卡片网格 / 粘性底部），每个 Tab 都配有实时预览和对应的 CSS 代码片段，帮助直观理解 Flexbox 各属性的作用。

### 交互特性

| 功能 | Tab | 说明 |
|---|---|---|
| 🧩 **弹性项目控制** | 弹性项目 | 每个 item 独立调节 grow / shrink / basis / align-self / order |
| 🎯 **排列对齐** | 排列对齐 | 以 pill 按钮切换 justify-content / align-items / flex-direction / flex-wrap / gap |
| 🏗️ **常见布局展示** | 常见布局 | 4 种子布局切换，每个附带结构预览和 CSS 代码 |
| 📝 **CSS 实时代码** | 全部 | 每次控件变化，下方代码区同步更新对应的 CSS 片段 |

---

## 🎯 技术栈

| 层面 | 技术 |
|---|---|
| **前端框架** | Vue 3 (`<script setup lang="ts">`) |
| **构建工具** | Vite 5 |
| **类型系统** | TypeScript 5 |
| **路由** | Vue Router 4 (lazy loading) |
| **状态管理** | `useFlexLayout` Composable |
| **样式** | 纯 CSS (Flexbox 本身) + CSS 变量 + 深色主题 |
| **布局** | 左侧导航栏 + 右侧内容区（Tab 切换） |

---

## 🏗 架构设计

### 组件树

```
App.vue
 └── router-view
      ├── Home.vue                     ← 入口卡片
      └── flex-layout/Demo.vue         ← 本 Demo
           ├── sidebar                 ← 左侧 Tab 导航
           │    ├─ 弹性项目 (Tab 0)
           │    ├─ 排列对齐 (Tab 1)
           │    └─ 常见布局 (Tab 2)
           └── main-content
                ├── topbar             ← 标题栏
                ├── preview-panel      ← 实时预览（Tab 0/1）
                ├── controls-panel     ← 属性控制（Tab 0/1）
                ├── code-panel         ← CSS 代码（Tab 0/1）
                └── layout-demo        ← 布局展示（Tab 2）
                     ├─ 圣杯布局
                     ├─ 导航栏
                     ├─ 卡片网格
                     └─ 粘性底部
```

### 数据流

```
useFlexLayout Composable
  │
  ├── items[]          ← reactive 数组，每个元素含 grow/shrink/basis/alignSelf/order
  ├── container        ← reactive 对象，含 direction/wrap/justify/align/gap
  ├── activeTab        ← reactive 对象 ({ value: number })
  ├── activeLayout     ← reactive 对象 ({ value: LayoutMode })
  │
  ├── containerStyle   ← computed → 转为 flex container 行内样式
  ├── itemStyles       ← computed → 每个 item 的行内样式数组
  ├── itemCssText      ← computed → 当前 items 配置的 CSS 代码字符串
  └── containerCssText ← computed → 当前 container 配置的 CSS 代码字符串
         │
         ▼
  模板渲染 + CSS 代码展示区
```

---

## 🎮 Tab 详解

### Tab 1: 弹性项目

**目的**：交互式理解 `flex-grow`、`flex-shrink`、`flex-basis`、`align-self`、`order` 五个项目属性。

**界面布局**：
1. **预览区**：4 个带颜色标识的弹性项目（A/B/C/D），每个显示 `grow/shrink/basis` 值
2. **控制区**：每个项目一张独立卡片，卡片左侧色条区分项目
   - `flex-grow`：滑块 0~5 步进 1
   - `flex-shrink`：滑块 0~5 步进 1
   - `flex-basis`：下拉选择 auto / 0 / 50px / 100px / 200px
   - `align-self`：下拉选择 auto / stretch / flex-start / center / flex-end / baseline
   - `order`：数字输入 -5~5
3. **代码区**：自动生成当前配置对应的 CSS 代码

**关键交互**：
- 调整任意滑块或下拉选项，预览区立即响应
- 点击「重置」按钮恢复所有项目到默认值（全部 grow:1 / shrink:1 / basis:auto）

---

### Tab 2: 排列对齐

**目的**：交互式理解 `justify-content`、`align-items`、`flex-direction`、`flex-wrap`、`gap` 五个容器属性。

**界面布局**：
1. **预览区**：4 个不同大小的弹性项目（D 项目特意加宽加高，便于观察对齐效果）
2. **控制区**：每个属性一组 pill 按钮
   - `justify-content`：6 个选项（flex-start / center / flex-end / space-between / space-around / space-evenly）
   - `align-items`：5 个选项（stretch / flex-start / center / flex-end / baseline）
   - `flex-direction`：4 个选项（row / row-reverse / column / column-reverse）
   - `flex-wrap`：3 个选项（nowrap / wrap / wrap-reverse）
   - `gap`：滑块 0~40px 步进 2
3. **代码区**：自动生成当前配置对应的 CSS 代码

**关键交互**：
- 点击 pill 按钮切换属性值，预览区实时响应
- 选中 pill 高亮显示，当前值旁显示中文语义标签（如 `justify-content space-between` → "两端对齐"）
- 点击「重置」按钮恢复所有容器属性到默认值

---

### Tab 3: 常见布局

**目的**：展示 Flexbox 在真实项目中的四种典型应用模式。

| 子布局 | 核心技巧 | 说明 |
|---|---|---|
| **🍷 圣杯布局** | `flex-direction: column` + `flex: 1` 中间弹性 | Header → Nav/Main/Aside → Footer |
| **🧭 导航栏** | `justify-content: space-between` + `align-items: center` | Logo / 链接 / 操作区三段式 |
| **📇 卡片网格** | `flex-wrap: wrap` + `flex: 1 1 180px` | 自动换行、响应式、无媒体查询 |
| **📌 粘性底部** | `min-height: 100vh` + `margin-top: auto` | 内容不足时 Footer 自动贴底 |

每个子布局包含：
- **标题 + 说明文字**：解释使用的 flexbox 技巧
- **可视化结构**：带有颜色编码和尺寸标注的预览
- **CSS 代码**：核心布局代码片段

---

## 💡 Flexbox 核心概念速查

### 容器属性

| 属性 | 可选值 | 作用 |
|---|---|---|
| `display` | `flex` / `inline-flex` | 启用 Flexbox 布局 |
| `flex-direction` | `row` / `row-reverse` / `column` / `column-reverse` | 主轴方向 |
| `flex-wrap` | `nowrap` / `wrap` / `wrap-reverse` | 是否换行 |
| `justify-content` | `flex-start` / `center` / `flex-end` / `space-between` / `space-around` / `space-evenly` | 主轴对齐 |
| `align-items` | `stretch` / `flex-start` / `center` / `flex-end` / `baseline` | 交叉轴对齐 |
| `align-content` | 同上 + `stretch` | 多行时的交叉轴对齐（需要 flex-wrap） |
| `gap` | `<length>` | 项目间距 |

### 项目属性

| 属性 | 可选值 | 作用 |
|---|---|---|
| `flex-grow` | `<number>` (默认 0) | 剩余空间分配比例 |
| `flex-shrink` | `<number>` (默认 1) | 空间不足时收缩比例 |
| `flex-basis` | `auto` / `<length>` (默认 auto) | 初始主轴尺寸 |
| `flex` | **简写** `grow shrink basis` | 三合一推荐使用 |
| `align-self` | `auto` / `stretch` / `flex-start` / `center` / `flex-end` / `baseline` | 单个项目交叉轴对齐 |
| `order` | `<integer>` (默认 0) | 排列顺序 |

> **💡 `flex: 1` 等价于 `flex: 1 1 0%`**，意味着项目可以拉伸和收缩，初始尺寸为 0。

---

## 📁 文件结构

```
src/
├── composables/
│   └── useFlexLayout.ts          # Flexbox 状态管理 Composable
├── views/
│   └── flex-layout/
│       ├── Demo.vue               # 主 Demo 页面
│       └── README.md              # 本文档
├── router/
│   └── index.ts                   # 路由注册
└── views/
    └── Home.vue                   # 入口卡片
```
