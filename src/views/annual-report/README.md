# 2025 开发者年度报告 — 技术文档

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

一个基于 **Vue 3** 的互动式年度报告 Demo，模拟"年度开发者报告"的交互体验。用户通过点击"下一步"或回答问题，页面平滑向上滚动逐节展示内容，包含数据统计动画、趣味问答和成就系统。

### 功能列表

- **📊 四页报告流程**：封面 → 数据统计 → 趣味问答 → 成就总结
- **🔓 内容逐步解锁**：通过 `v-if` 控制 DOM 渲染，未出现的章节不在 DOM 中
- **🖱️ 自由滚动回看**：已解锁的章节支持上下滚动浏览，`scroll-snap` 实现精确分页对齐
- **🔢 数字动画**：RAF 驱动的数字从 0 递增到目标值（cubic ease-out）
- **📈 CSS 柱状图**：纯 CSS 实现的语言使用分布图
- **❓ 互动问答**：选择题交互，选后自动前进到总结页
- **🏆 成就系统**：根据问答结果展示 4 种不同成就徽章和评语
- **🔄 重新开始**：一键重置，回到封面重新体验
- **🔢 数字动画**：RAF 驱动的数字从 0 递增到目标值（cubic ease-out）
- **📈 CSS 柱状图**：纯 CSS 实现的语言使用分布图
- **❓ 互动问答**：选择题交互，选后自动前进
- **🏆 成就系统**：根据问答结果展示不同成就徽章和评语
- **🔄 重新开始**：返回封面页重新体验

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
| **动画驱动** | CSS `scroll-snap` + `requestAnimationFrame` |

### 关键技术决策

| 决策 | 选择 | 原因 |
|------|------|------|
| 页面切换 | `scrollIntoView` + CSS `scroll-snap` | 原生滚动体验，支持用户自由上下回看 |
| 内容按需渲染 | `v-if` + `unlockedSteps` | 未解锁章节不在 DOM 中，无法被查看或滚动到 |
| 分页对齐 | `scroll-snap-type: y mandatory` | 每个 section 自动吸附，不会停在半页位置 |
| 数字动画 | RAF 驱动 + cubic ease-out | 60fps 流畅动画，独立可复用 composable |
| 数据图表 | 纯 CSS | 零额外依赖，视觉一致 |
| 流程控制 | `useAnnualReport` composable | 与 UI 解耦，状态集中管理 |

---

## 3. 架构设计

### 3.1 整体架构

```
┌──────────────────────────────────────────────────────────────┐
│                        Demo.vue                               │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  顶部栏 (← 返回 | 标题)                                 │  │
│  ├────────────────────────────────────────────────────────┤  │
│  │  进度条 (0% ████░░░░░░ 100%)                          │  │
│  ├────────────────────────────────────────────────────────┤  │
│  │  scroll-viewport (overflow-y: auto, scroll-snap)        │  │
│  │  ┌── scroll-wrapper (flex column) ────────────────┐   │  │
│  │  │  [0] 封面    (100vh)  ← v-if="0 < unlocked"   │   │  │
│  │  │  [1] 数据    (100vh)  ← v-if="1 < unlocked"   │   │  │
│  │  │  [2] 问答    (100vh)  ← v-if="2 < unlocked"   │   │  │
│  │  │  [3] 总结    (100vh)  ← v-if="3 < unlocked"   │   │  │
│  │  └────────────────────────────────────────────────┘   │  │
│  └────────────────────────────────────────────────────────┘  │
│                           │                                   │
│              ┌────────────┴────────────┐                      │
│              │   useAnnualReport        │                     │
│              │  (流程 / 步骤 / 问答)    │                    │
│              └────────────┬────────────┘                      │
│              ┌────────────┴────────────┐                      │
│              │   useAnimatedCounter     │                     │
│              │  (RAF 数字滚动动画)      │                    │
│              └─────────────────────────┘                      │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 数据流

```
用户点击"开始回顾"
    → handleNext()
        → report.revealNext()       # unlockedSteps++ → v-if 渲染 stats section
        → await nextTick()           # 等 Vue 完成 DOM 渲染
        → report.next()              # currentStep = 1, 进度条更新至 33%
        → scrollIntoView(stats)      # 平滑滚动到数据页
            ↓
    用户看到数据页，计数器开始 RAF 动画
    用户点击"下一步"
    → handleNext() 重复流程解锁问答页
            ↓
    用户选择问答选项
    → handleQuizAnswer()
        → report.revealNext()       # 预解锁总结页
        → report.answerQuiz()       # 记录答案
        → setTimeout 1.2s 后:
            → report.next()         # currentStep = 3
            → scrollIntoView(summary)  # 滚动到总结页
```

### 3.3 内容解锁机制

```
unlockedSteps = 1   → 仅封面在 DOM 中
        ↓  点击"开始回顾"
unlockedSteps = 2   → 封面 + 数据页在 DOM 中
        ↓  点击"下一步"
unlockedSteps = 3   → 封面 + 数据 + 问答页在 DOM 中
        ↓  选择问答选项
unlockedSteps = 4   → 全部章节在 DOM 中
```

未解锁的章节通过 `v-if` 完全不在 DOM 中，无法被滚动到或查看到。

---

## 4. 核心功能实现

### 4.1 滚动分页系统

```vue
<div class="scroll-viewport">
  <div class="scroll-wrapper">
    <section v-if="0 < unlockedSteps" class="report-section">...</section>
    <section v-if="1 < unlockedSteps" class="report-section">...</section>
    ...
  </div>
</div>
```

```css
.scroll-viewport {
  flex: 1;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
}

.report-section {
  height: 100vh;
  scroll-snap-align: start;
  flex-shrink: 0;
}
```

`scroll-snap-type: y mandatory` 确保每次滚动结束后，section 自动对齐到视口顶部。每个 section 固定 100vh 高度，填满视口。

### 4.2 内容按需解锁

```typescript
const unlockedSteps = ref(1)  // 初始仅封面可用

function revealNext() {
  if (unlockedSteps.value < totalSteps.value) {
    unlockedSteps.value++
  }
}
```

模板通过 `v-if` 控制渲染：
- `v-if="0 < report.unlockedSteps.value"` — 封面始终可用
- `v-if="1 < report.unlockedSteps.value"` — 数据页在点击"开始回顾"后出现
- `v-if="2 < report.unlockedSteps.value"` — 问答页在点击"下一步"后出现
- `v-if="3 < report.unlockedSteps.value"` — 总结页在选择问答选项后出现

### 4.3 翻页流程

```typescript
async function handleNext() {
  const nextStep = report.currentStep.value + 1
  // Step 1: 解锁下一章节（v-if 使其进入 DOM）
  report.revealNext()
  // Step 2: 等 Vue 渲染 + 浏览器排版
  await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  // Step 3: 更新状态（进度条）
  report.next()
  // Step 4: 平滑滚动到目标 section
  const sections = document.querySelectorAll('.report-section')
  const target = sections[nextStep]
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
```

先解锁 DOM，等待渲染完成，再滚动到目标位置。

### 4.4 数字动画（RAF 驱动）

```typescript
function animate(timestamp: number) {
  const elapsed = timestamp - startTime
  const progress = Math.min(1, elapsed / duration)
  const eased = 1 - Math.pow(1 - progress, 3) // cubic ease-out
  value.value = Math.round(startValue + (target - startValue) * eased)
  if (progress < 1) rafId = requestAnimationFrame(animate)
}
```

### 4.5 进度条

```typescript
const progress = computed(() =>
  (currentStep.value / (totalSteps.value - 1)) * 100,
)
```

CSS transition 0.6s 平滑变化。

### 4.6 问答与成就系统

4 种开发者类型（前端/后端/全栈/算法），选择后 1.2s 延迟自动滚动到总结页，展示对应成就徽章和评语。

---

## 5. Bug 修复记录

### Bug 1: section 高度不匹配导致翻页定位错误

**问题描述：** 点击"开始回顾"后页面空白，后续内容无法显示。

**根因分析：** flexbox column 容器中 `height: 100%` 未按预期工作——每个 section 实际只有内容高度（300-600px），而非 100% 视口高度，导致 `translateY` 定位完全错乱。

```
wrapperScrollHeight = 1979px（仅等于一个视口）
期望 4 个 section 总高度 = 4 × 1979 = 7916px
```

尝试 `flex: 1 0 100%`、`height: 100vh`、`flex: 0 0 100vh` 均因 flex 尺寸覆盖机制未完全生效。

**修复：** 改用 `height: 100vh` + `scrollIntoView` 原生滚动替代 translateY，弃用 flex 容器。

### Bug 2: 进场动画导致内容空白

**问题描述：** 翻页后内容不可见，显示为黑色空白。

**根因分析：** `opacity: 0` 初始态 + CSS transition（或 `@keyframes` animation）在触发前内容不可见。`animation-fill-mode: both` 在 delay 期间仍保持 `from` keyframe（opacity: 0）。

**修复：** 移除进场动画，内容始终默认可见。

### Bug 3: translateY 百分比基准错误

**问题描述：** `translateY(-100%)` 移动距离与预期不符。

**根因分析：** `translateY(-100%)` 使用元素自身 CSS height，而非内容高度。当 section 实际高度远小于视口时，移动距离错误。

**修复：** 改用 `scrollIntoView`，消除百分比基准歧义。

### Bug 4: 内容按需渲染时标签缺失

**问题描述：** 添加 `section-header` / `section-body` 结构后 Vite 构建失败。

**根因分析：** 问答页 `section-inner` 缺少闭合 `</div>`。

**修复：** 补全标签。

### Bug 5: composable 返回值遗漏

**问题描述：** `report.revealNext()` 报错 `not a function`。

**根因分析：** `revealNext` 定义在 `return` 之后，虽被提升但未加入 return 对象。

**修复：** 在 return 中添加 `revealNext`。

### 经验教训

1. **flexbox 百分比高度**：column 容器中子元素 `height: 100%` 可能不按预期工作，使用 `100vh` 或 `flex-basis` 替代
2. **进场动画空白**：`opacity: 0` 初始态容易导致内容短暂不可见，优先考虑内容默认可见
3. **translateY 基准**：基于元素自身尺寸，多子元素布局中需注意
4. **composable 返回值**：新增方法后务必确认已加入 return

---

## 6. 简历可用内容

### 项目描述

2025 开发者年度报告是一个基于 Vue 3 + TypeScript 的互动式年度回顾 Demo。用户通过点击"下一步"或回答问题，逐节解锁并查看个人编码数据统计、趣味问答和成就总结。包含 RAF 驱动的数字动画、CSS 柱状图、scroll-snap 分页滚动等交互体验。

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

1. **架构设计**：将报告流程封装为独立 `useAnnualReport` composable，与 UI 视图完全解耦；抽离 RAF 驱动的 `useAnimatedCounter` 通用数字动画 composable

2. **分页滚动系统**：使用 `scroll-snap-type: y mandatory` + `scrollIntoView` 实现原生分页滚动体验，支持用户自由上下回看已解锁内容，`scroll-snap-align: start` 确保精确对齐

3. **内容按需解锁**：通过 `v-if` + `unlockedSteps` 状态控制 DOM 渲染，未到达的章节完全不在 DOM 中，无法被查看或滚动到

4. **数字滚动动画**：基于 `requestAnimationFrame` 实现 60fps 数字递增动画，cubic ease-out 缓动曲线，独立可复用的 composable

5. **问答与成就系统**：选择题交互，选后延迟自动翻页；4 种开发者类型对应不同成就徽章和评语

6. **CSS 数据可视化**：纯 CSS 柱状图展示语言使用分布，零额外依赖

7. **Bug 排查**：定位并修复 flexbox 百分比高度不生效、进场动画 opacity 导致内容空白、translateY 百分比基准偏差、composable 返回值遗漏等多个问题

### 项目亮点

1. **原生分页滚动**：`scroll-snap` + `scrollIntoView` 实现类 PPT 翻页体验，用户可自由回看
2. **内容安全解锁**：`v-if` 控制 DOM 渲染，未解锁内容不可见不可达
3. **RAF 数字动画**：60fps 流畅计数，cubic ease-out 缓动，独立可复用
4. **零外部依赖**：图表、动画、状态管理均为原生实现
5. **Composable 架构**：UI 与逻辑完全解耦，状态集中管理，可测试性强

### 关键词

Vue 3 Composition API · TypeScript · CSS Scroll Snap · requestAnimationFrame · 动画编排 · 状态机 · 按需渲染 · 前端工程化

---

## 7. 文件结构

```
src/
├── composables/
│   ├── useAnnualReport.ts          # 报告流程管理（章节/步骤/问答/解锁）
│   └── useAnimatedCounter.ts       # RAF 数字滚动动画（可复用）
└── views/
    └── annual-report/
        ├── Demo.vue                # 主页面 UI（4 页滚动报告）
        └── README.md               # 本文档
```

---

## 8. 衍生思路

此 Demo 的核心机制（`scroll-snap` 分页 + `v-if` 按需解锁 + composable 状态管理）可复用于：

- **产品介绍页**：逐节展示产品功能亮点，用户可自由上下浏览
- **教程/引导页**：分步教学，每步学完点下一步，可回看已学内容
- **问卷/测评**：一题一页，答题后自动翻页，可回看修改
- **故事线/H5**：章节式叙事，逐段揭示剧情，支持回看

### 扩展方向

- 添加手势滑动切换（touch 事件监听 scroll 位置变化）
- 集成 ECharts 图表增强数据页面
- 添加分享海报生成功能
- 接入真实数据源

---

*最后更新: 2026-07-08*
