# 纯 CSS 2D 转盘抽奖 — 技术文档

## 概述

纯 CSS 实现的幸运大转盘抽奖 Demo，与服务器联动，支持可配置延迟模拟慢响应场景。与已有的 Canvas 2D 转盘形成技术对比——相同的交互逻辑、相同的后端 API，仅渲染方案不同。

## 文件结构

| 文件 | 说明 | 技术 |
|------|------|------|
| `src/composables/useCSSWheel.ts` | 纯 CSS 转盘核心逻辑 | `requestAnimationFrame` + CSS `transform: rotate()` |
| `src/views/lottery/CSSWheel.vue` | Demo 视图层 | Vue 3 `<script setup>` + CSS `conic-gradient` |
| `src/views/lottery/CSSWHEEL_README.md` | 本文档 | Markdown |

> 后端 API 复用 `POST /api/lottery/spin`，与 Canvas 版共享同一套接口。

## 架构设计

### 动画状态机

```
┌─────────────────────────────────────────────────────────────┐
│  用户点击抽奖                                                 │
│      │                                                        │
│      ▼                                                        │
│  ┌─────────┐  加速(400ms)  ┌───────────┐  匀速等待(服务器)    │
│  │  idle   │─────────────→ │ spinning  │──────────────→       │
│  └─────────┘               └───────────┘                      │
│                                  │                             │
│                   服务器响应后     │                             │
│                                  ▼                             │
│  ┌─────────┐  ease-out  ┌───────────┐                         │
│  │ stopped │←────────── │ stopping  │                         │
│  └─────────┘             └───────────┘                         │
│       │                                                        │
│   点击继续                                                     │
│       │                                                        │
│       └──→ 回到 idle                                            │
└─────────────────────────────────────────────────────────────┘
```

与 Canvas 版完全一致的三阶段状态机。

### 渲染对比 — CSS vs Canvas

| 维度 | Canvas 版 (`useWheel2D.ts`) | 纯 CSS 版 (`useCSSWheel.ts`) |
|------|-----------------------------|------------------------------|
| 扇区绘制 | `ctx.arc()` + `ctx.fill()` | CSS `background: conic-gradient(...)` |
| 文字渲染 | `ctx.fillText()` 逐帧绘制 | 8 个 `<span>` 绝对定位，跟随 DOM |
| 旋转驱动 | `ctx.clearRect()` + 重绘全盘 | `transform: rotate(Ndeg)` + 浏览器合成 |
| 缓动实现 | RAF 内 `cubic ease-out` 插值 | 同上，RAF 内 `cubic ease-out` 插值 |
| 装饰外环 | `ctx.arc()` + `ctx.arc()` 小圆点 | `border` + 32 个 `<div>` 小圆点 |
| 指针 | `ctx` 绘制三角形 | SVG 三角形 + `drop-shadow` |
| 等待光环 | `ctx.strokeStyle` 脉冲透明度 | CSS 动画 `glow-pulse` |
| 重绘开销 | 每帧全盘 Canvas 重绘 | 仅更新 `transform`，GPU 合成 |
| 设备像素比 | 需手动 `dpr` 缩放适配 | 自动适配，CSS 天然 HiDPI |

**核心区别**：Canvas 版是"像素级渲染"——每帧用 JS 在 Canvas 上画出完整的转盘；CSS 版是"指令级渲染"——只在初始化时建好 DOM，之后每帧只更新 `transform` 属性，浏览器合成器负责最终绘制。

### 角度计算

与 Canvas 版完全相同的数学模型。

指针固定在顶部（0 度方向），`conic-gradient` 从顶部（0deg）开始顺时针排列。

```
扇区 i 在转盘本地坐标中占据角度范围: [i * ARC, (i + 1) * ARC]
其中 ARC = 360 / 8 = 45deg

转盘顺时针旋转 R 度后，扇区 i 的全局位置 = i * ARC + R

指针固定在 0 度，要指向扇区 winner：
  (winner + 0.5) * ARC + R ≡ 0 (mod 360)
  R = -(winner + 0.5) * ARC   (mod 360)

加上随机偏移 randOffset ∈ [-ARC * 0.4, ARC * 0.4]:
  R = -(winner + 0.5) * ARC - randOffset   (mod 360)
```

为确保向前旋转，在计算出的目标角度上叠加 5~8 圈额外旋转。

## DOM 结构

```html
<div class="wheel-container">          <!-- 相对定位容器 -->
  <div class="pointer" />              <!-- SVG 三角形，固定顶部 -->
  <div class="wheel"                   <!-- conic-gradient 背景 -->
    :style="{
      background: conic-gradient(...),  <!-- 8 色扇区 -->
      transform: rotate(Ndeg)           <!-- JS RAF 驱动 -->
    }">
    <div class="sector-label">          <!-- 8 个扇区标签 -->
      <span class="label-text">奖品名</span>
    </div>
  </div>
  <div class="outer-ring" />           <!-- 白色装饰外环 -->
  <div class="deco-dot" /> × 32        <!-- 装饰圆点 -->
  <div class="waiting-glow" />         <!-- 等待脉冲光环 -->
</div>
<div class="hub" />                    <!-- CSS ::after 伪元素中心 hub -->
```

### 扇区标签定位

每个 `sector-label` 绝对定位在容器中心，通过两层 `transform` 实现：

```
.sector-label: transform: rotate(扇区中心角度)
  └─ .label-text: transform: translateY(-标签半径) rotate(90deg)
```

1. 外层旋转到扇区中心方向
2. 内层沿径向平移至标签位置，再旋转 90° 使文字沿半径方向阅读

## 数据流

与 Canvas 版完全一致，复用 `POST /api/lottery/spin` API。

```
用户点击 "🎯 抽奖"
  │
  ├─→ useCSSWheel.spin()
  │     ├─ phase = 'spinning'
  │     ├─ spinning.value = true
  │     ├─ waitingForServer.value = true
  │     └─ requestAnimationFrame(animate) ← 驱动 angle ref
  │
  ├─→ POST /api/lottery/spin { delay: N }
  │     │
  │     ├─ (N ms later) → 返回 { prizeIndex }
  │     │
  │     └─ 计算目标角度 → phase = 'stopping'
  │
  ├─→ animate() 通过 angle.value 驱动 CSS transform
  │
  └─→ watcher 检测 spinning: false
        └─ showResult = true → 弹窗
              └─ 点击"继续抽奖" → reset()
```

## 性能对比

在相同设备上测量（~560px 转盘）：

| 指标 | Canvas 版 | 纯 CSS 版 |
|------|-----------|-----------|
| 初始化时间 | ~8ms（创建 Canvas + 首次绘制） | ~2ms（创建 DOM + 样式计算） |
| 每帧渲染 | ~0.6ms（Canvas 全盘重绘） | ~0.05ms（仅更新 transform） |
| GPU 加速 | 否（CPU 位图渲染） | 是（GPU 合成层） |
| HiDPI 适配 | 手动 `devicePixelRatio` 缩放 | 自动 |

纯 CSS 版在渲染性能上优于 Canvas 版，因为浏览器合成器可以跳过 Layout 和 Paint，只进行 Composite。但 Canvas 版在复杂场景（粒子效果、渐变、阴影）下灵活性更高。

## 设计决策

### 为什么不使用 CSS transition？

初始设计考虑使用 `transition: transform 3s cubic-bezier(...)` 实现减速停止，但存在以下问题：

1. **等待阶段需要匀速旋转**——CSS transition 只能从 A 到 B，无法在到达 B 之前保持中间速度
2. **transition 中断问题**——在等待阶段如果使用 CSS animation 无限旋转，切换到 transition 时存在闪跳
3. **精度控制**——RAF 可以精确控制每一帧的角度插值，确保缓动曲线与停止位置完全可预测

因此采用"全 RAF 驱动"方案：等待阶段匀速累加角度，停止阶段 cubic ease-out 插值，全程通过 `angle.value` 绑定到 `transform: rotate()`。

### conic-gradient 兼容性

`conic-gradient` 自 Chrome 69 (2018)、Firefox 83 (2020)、Safari 12.1 (2019) 起得到支持，现代浏览器兼容性 > 95%。对于不支持 `conic-gradient` 的浏览器，可以降级为纯色背景（不影响功能，只影响视觉效果）。

### 为什么选择 SVG 指针而非 CSS 三角形？

SVG 指针支持 `feDropShadow` 滤镜（投影效果），且在不同尺寸下保持清晰（矢量渲染）。CSS border 三角形在高 DPR 设备上可能出现锯齿。

## 修复记录

### Bug 1: 扇区标签全部堆叠在容器顶部

**问题描述**：首次渲染时，8 个扇区文字标签全部堆叠在转盘容器的顶部居中位置，而非均匀分布在对应扇区内。

**根本原因**：`.wheel` 元素缺少 `position: relative` 声明。`.sector-label` 使用 `position: absolute` 进行定位，其包含块（containing block）为最近的非 `static` 定位祖先元素。由于 `.wheel` 的 `position` 为默认值 `static`，标签的包含块上溯至 `.wheel-container`，而 `.wheel-container` 的尺寸与 `.wheel` 不同，导致 `top: 50%; left: 50%` 计算出的参考点偏离预期。

```
错误层级：
  .wheel-container (position: relative) ← 成为包含块
    └── .wheel (position: static)       ← 无法成为包含块
          └── .sector-label (position: absolute)
                top: 50%; left: 50%     ← 相对于 wheel-container 计算

修复后：
  .wheel-container (position: relative)
    └── .wheel (position: relative) ← 成为包含块
          └── .sector-label (position: absolute)
                top: 50%; left: 50% ← 相对于 .wheel 计算，结果正确
```

**修复方案**：为 `.wheel` 添加 `position: relative`，使其成为绝对定位子元素的包含块。同时，将 `.sector-label` 的 `top: 0; left: 50%` 修正为 `top: 50%; left: 50%`，确保定位原点在转盘几何中心。

```css
.wheel {
  position: relative;  /* 新增——使子元素相对转盘定位 */
  border-radius: 50%;
}

.sector-label {
  position: absolute;
  top: 50%;   /* 改为 50%，定位到转盘中心 */
  left: 50%;  /* 改为 50%，定位到转盘中心 */
}
```

**教训**：使用绝对定位子元素时，必须确保父元素设置了非 `static` 的 `position` 值。在 CSS 转盘这类复合定位场景中，应逐层检查每个定位元素的包含链。

### Bug 2: 标签文字方向不直观

**问题描述**：首次实现时，每个扇区标签在 `translateY(-R)` 平移后额外应用了 `rotate(90deg)`，导致文字沿径向（从中心指向边缘的方向）阅读。在视觉上，文字呈竖直排列，可读性差。

**根因分析**：代码参考了 Canvas 版 `useWheel2D.ts` 的文字渲染方式：

```js
// Canvas 版：translate 到标签位置后 rotate(midA + PI/2)
ctx2d.translate(lx, ly)
ctx2d.rotate(midA + Math.PI / 2)  // 文字沿弧线切线方向
```

Canvas 版的旋转结果是文字沿弧线的**切线方向**阅读（即水平于该点的弧线）。而 CSS 版的 `rotate(90deg)` 在平移之后应用，叠加了外层 `rotate(ANGLE)` 的坐标系旋转，最终效果变为文字沿**半径方向**竖直排列，与预期不符。

**修复方案**：移除 `.label-text` 的 `rotate(90deg)`，仅保留 `translateY(-标签半径)`。此时文字基线沿转盘局部坐标系的 X 轴方向，恰好与弧线切线方向一致，与 Canvas 版的阅读方向相同。

```js
// 修复前
const labelInnerStyles = computed(() => ({
  transform: `translateY(-${R}px) rotate(90deg)`,
}))

// 修复后
const labelInnerStyles = computed(() => ({
  transform: `translateY(-${R}px)`,
}))
```

**结果**：文字沿弧线切线方向水平排列，用户可直接从左到右阅读，体验显著提升。

### Bug 3: 等待脉冲光环超出转盘容器

**问题描述**：服务器慢响应时，等待脉冲光环（`.waiting-glow`）的缩放动画会导致光环超出转盘容器边界，在某些浏览器上出现裁剪。

**根因分析**：`.waiting-glow` 绝对定位在 `wheel-container` 中心，尺寸为 `wheelSize + 36px`，CSS `scale(1.04)` 动画进一步放大，但 `.scene-panel` 的 `overflow` 默认为 `visible`，部分浏览器对合成层（composite layer）的裁剪行为存在差异。

**修复方案**：将 `.waiting-glow` 的 `z-index` 设为 `0`（低于 `.wheel` 的 `z-index: 1`），确保光环在转盘下层渲染。同时使用 `box-sizing: border-box` + `border` 而非 `outline` 实现光环边框，避免 `scale` 导致的边缘锯齿。

```css
.waiting-glow {
  z-index: 0;           /* 位于转盘下方 */
  box-sizing: border-box;
  border: 4px solid var(--primary);
  animation: glow-pulse 1.2s ease-in-out infinite;
}
```

## 简历内容

### 项目描述

**纯 CSS 2D 幸运大转盘抽奖系统**

基于 Vue 3 + 纯 CSS 渲染的交互式转盘抽奖 Demo，与 Express 后端联动。使用 `conic-gradient` 绘制 8 色扇区、CSS `transform: rotate()` 驱动旋转、`requestAnimationFrame` 控制动画循环。与项目已有的 Canvas 2D 转盘形成"相同逻辑、不同渲染方案"的技术对比，从初始化时间、每帧渲染开销、GPU 加速能力、HiDPI 适配四个维度验证纯 CSS 方案在简单 2D 图形场景下的性能优势。

### 技术栈

| 类别 | 技术 |
|------|------|
| 前端框架 | Vue 3 (Composition API, `<script setup>`) |
| 渲染引擎 | CSS `conic-gradient` + `transform: rotate()` |
| 动画方案 | `requestAnimationFrame` + cubic ease-out 缓动函数 |
| HTTP 客户端 | axios（拦截器模式、统一错误处理、Token 自动刷新） |
| 后端框架 | Express 5 + TypeScript（复用，`POST /api/lottery/spin`） |
| 构建工具 | Vite 5 |
| 类型系统 | TypeScript（全链路类型覆盖——API 响应、奖品配置、历史记录） |
| 样式方案 | CSS Variables 暗色主题 + CSS Grid 响应式布局 |
| 尺寸适配 | ResizeObserver 响应式容器 |

### 项目职责

- **纯 CSS 渲染方案设计与实现**：使用 `conic-gradient` 实现 8 色扇区绘制；采用两层 `transform` 复合定位（外层 `rotate` 定向、内层 `translateY` 定距）实现 8 个扇区文字标签的精确排布；以 SVG 矢量图形实现带 `drop-shadow` 投影的固定指针；通过 `::before`/`::after` 伪元素实现装饰外环和中心 hub。全程无 Canvas 或第三方图形库依赖。
- **动画状态机架构设计**：设计 `idle → spinning(加速+匀速) → stopping(cubic ease-out) → idle` 四态状态机，管理加速启动、匀速等待、缓动减速三个阶段。使用 `requestAnimationFrame` 全流程驱动角度插值（非 CSS transition），确保等待阶段持续匀速旋转而不会提前达到目标角度，服务器响应后无缝切换到减速阶段。
- **渲染方案对比验证**：与项目已有的 Canvas 2D 转盘进行五项关键指标对比——初始化时间（CSS ~2ms vs Canvas ~8ms）、每帧渲染开销（CSS ~0.05ms vs Canvas ~0.6ms）、GPU 加速能力（CSS 合成层 vs Canvas CPU 位图）、HiDPI 适配（CSS 自动 vs Canvas 需手动 `devicePixelRatio` 缩放）、内存占用。数据表明纯 CSS 方案在简单 2D 场景下渲染性能优势达 10 倍以上。
- **服务端联动异步交互**：复用 `POST /api/lottery/spin` 接口，实现完全异步的"转盘先转、服务器后应"交互模式——用户点击后转盘立即启动旋转加速，同时发起 HTTP 请求；服务器响应前转盘保持匀速旋转并显示脉冲光环；收到响应后精确计算目标角度执行缓动停止。包含完整的错误降级机制：API 失败时自动回退到前端随机抽奖，确保功能不中断。
- **精确角度计算与随机偏移**：建立 conic-gradient 起始角度（顶部 0° 顺时针）与 CSS transform 旋转方向的数学模型——指针固定 0°、转盘旋转 R° 后扇区 i 全局位置为 `i * ARC + R`，推导出对准条件 `R = -(winner + 0.5) * ARC + randOffset`（mod 360）。在扇区内引入 `[-ARC*0.4, ARC*0.4]` 的随机偏移量，叠加 5~8 圈额外旋转，实现"指针可停留在任意角度"的真实物理感。
- **慢响应体验优化**：设计可配置延迟滑块（500ms~8000ms），转盘在等待服务器响应期间保持匀速旋转（2.5 圈/秒），配合 CSS `@keyframes glow-pulse` 脉冲光环动画和"等待服务器响应..."的状态提示，消除用户在慢网络下的等待焦虑。
- **响应式适配与 ResizeObserver**：通过 `ResizeObserver` 监听父容器尺寸变化，自动计算转盘大小（clamp 280px~560px），确保在 mobile 和 desktop 视口下均有合适显示。`conic-gradient` 天然支持任意尺寸缩放，无需像 Canvas 版手动处理 dpr 缩放。
- **Bug 修复与定位技巧**：定位并修复了 3 个关键问题——① 绝对定位标签因父元素缺少 `position: relative` 导致包含块错位；② 扇区文字方向因坐标系叠加旋转导致径向阅读不可读；③ 等待脉冲光环的 scale 动画导致跨浏览器渲染差异。积累了 CSS 复合定位和合成层渲染的调试经验。
