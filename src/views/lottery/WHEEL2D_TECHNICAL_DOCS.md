# 2D 转盘抽奖 — 技术文档

## 概述

基于 Canvas 2D 的幸运大转盘抽奖 Demo，与服务器联动，支持可配置延迟模拟慢响应场景。与项目已有的 Three.js 3D 转盘形成技术对比。

## 文件结构

| 文件 | 说明 | 技术 |
|------|------|------|
| `src/composables/useWheel2D.ts` | 2D 转盘核心逻辑 | Canvas 2D API + `requestAnimationFrame` |
| `src/views/lottery/Wheel2D.vue` | Demo 视图层 | Vue 3 `<script setup>` + CSS Grid |
| `server/api/routes/lottery.ts` | 抽奖 API | Express 5 + `setTimeout` 模拟延迟 |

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

### 三个核心阶段

1. **spinning（旋转等待）**
   - 加速阶段：0 → maxSpeed，400ms cubic ease-out
   - 匀速等待阶段：保持 `maxSpinSpeed = 10 rad/s`，直到 `axios POST /api/lottery/spin` 返回
   - 若服务器慢（如 8s 延迟），转盘持续匀速旋转，UI 显示"等待服务器响应..."

2. **stopping（减速停止）**
   - 收到服务器响应后立即启动
   - cubic ease-out `1 - (1 - t)³`，时长 2.5~4s
   - 目标角度 = 中奖扇区中心 ± 随机偏移，实现"指针停在任意位置"

3. **stopped（完成）**
   - 更新历史记录、播放计数
   - 触发 Vue watcher 弹出结果模态框

### 角度计算

指针固定在 Canvas 顶部（-π/2，即 12 点钟方向），转盘顺时针旋转。

```
扇区 i 在转盘本地坐标系中占据角度范围: [i * ARC, (i + 1) * ARC]
其中 ARC = 2π / 扇区数

转盘旋转 θ 后，扇区 i 的全局角度 = i * ARC + θ

指针固定在 -π/2，要指向扇区 winner：
  (winner + 0.5) * ARC + θ ≡ -π/2  (mod 2π)
  θ = -π/2 - (winner + 0.5) * ARC   (mod 2π)

加上随机偏移 randOffset ∈ [-ARC * 0.4, ARC * 0.4]:
  θ = -π/2 - (winner + 0.5) * ARC - randOffset   (mod 2π)
```

为确保向前旋转，在计算出的目标角度上叠加 5~8 圈额外旋转。

### Canvas 绘制管线

每帧 `render()` 调用顺序：

```
render(timestamp)
  ├── 更新 phase 状态（spinning / stopping 角度插值）
  ├── drawWheel(angle)
  │   ├── 清空 Canvas
  │   ├── 绘制 8 个彩色扇区（arc + moveTo 闭合到圆心）
  │   ├── 绘制白色半透明分割线
  │   ├── 绘制径向文字标签（旋转后沿半径方向）
  │   ├── 绘制白色外环
  │   ├── 绘制装饰圆点（24 个，交替颜色）
  │   └── 绘制中心 hub
  ├── drawPointer(size)
  │   └── 红色三角形（固定在顶部，带阴影）
  ├── drawWaitIndicator(size)  [仅 waitingForServer 时]
  │   └── 脉冲光环（正弦波控制透明度）
  └── requestAnimationFrame(render)
```

### 数据流

```
用户点击 "🎯 抽奖"
  │
  ├─→ useWheel2D.spin()
  │     ├─ phase = 'spinning'
  │     ├─ spinning.value = true
  │     └─ waitingForServer.value = true
  │
  ├─→ POST /api/lottery/spin { delay: N }
  │     │
  │     ├─ (N ms later) → 返回 { prizeIndex }
  │     │
  │     └─ 计算目标角度 → phase = 'stopping'
  │
  ├─→ render() 循环驱动动画
  │
  └─→ watcher 检测 spinning: false
        └─ showResult = true → 弹窗
              └─ 点击"继续抽奖" → reset()
```

### 服务器 API

```
POST /api/lottery/spin
Body: { delay?: number }
Response: { code: 0, message: 'ok', data: { prizeIndex: number } }

- delay 不传时使用随机延迟 800~5000ms
- 8 个奖品，随机均匀分布
```

## 修复记录

### Bug: Canvas 尺寸循环依赖

**问题描述**：转盘尺寸在 320~350px 之间，无法放大。修改 `getSize()` 上限从 480 到 600 后无效果。

**根因分析**：DOM 结构存在尺寸循环依赖：

```
.panels (CSS grid: 1fr 300px)
  └── .scene-panel (display: flex)
        └── .canvas-wrapper (display: inline-flex) ← 尺寸由内容决定
              └── canvas (尺寸由 getSize() 决定) ← 依赖父容器尺寸
```

`canvas-wrapper` 使用 `inline-flex`，其宽高由子元素（canvas）决定。但 `getSize()` 又读取父容器尺寸来决定 canvas 大小，形成**循环依赖**。

第一次 `resizeCanvas()` 时，canvas 默认尺寸为 300×150（浏览器默认），父容器宽度因此只有 300px，`getSize()` 返回 `Math.min(300, 150, 600) = 150`。此后 canvas 被锁定在 150×150，无法增长。

**修复方案**（3 处改动）：

1. **`getSize()` 改用祖父节点**：读取 `.scene-panel`（CSS grid 列）的 `clientWidth`，grid 列宽由父容器决定，不受子元素影响，打破循环。

2. **`.canvas-wrapper` 从 `inline-flex` 改为 `flex`**：添加 `width: 100%; height: 100%` 撑满父容器，使其不再由子元素决定尺寸。

3. **`.scene-panel` 添加 `flex-direction: column`**：确保等待提示（`waiting-hint`）在转盘下方正常排列，而非与 canvas 水平并列。

**结果**：转盘从 ~350px 增大到 ~560px，文字和指针等比缩放。

### Bug: 服务器 500 错误（API 路由未注册）

**问题描述**：首次测试抽奖时，浏览器控制台报 `POST /api/lottery/spin 500 (Internal Server Error)`。

**根因分析**：新建 `server/api/routes/lottery.ts` 并修改 `server/api/index.ts` 注册路由后，未重启 `tsx server/index.ts` 进程。Express 在启动时加载所有路由中间件，运行中的进程不会感知文件变更。

**修复方案**：`pkill -f "tsx server/index.ts"` 后再启动，新路由生效。

**教训**：修改后端代码后必须重启 Node.js 进程（除非使用 `nodemon` 或 `tsx watch`）。

## 简历内容

### 项目描述

**2D Canvas 幸运大转盘抽奖系统**

基于 Vue 3 + Canvas 2D API 开发的交互式转盘抽奖 Demo，与 Express 后端联动，实现服务端主导的抽奖逻辑。转盘支持 8 个奖品扇区，指针可停留在任意连续角度，动画过程包含加速启动、匀速等待、缓动减速三个阶段。特有的"慢服务器等待"机制确保转盘持续旋转直到收到服务端响应，提供流畅的用户体验。

### 技术栈

| 类别 | 技术 |
|------|------|
| 前端框架 | Vue 3 (Composition API, `<script setup>`) |
| 渲染引擎 | HTML5 Canvas 2D API |
| 动画方案 | `requestAnimationFrame` + cubic ease-out 缓动函数 |
| HTTP 客户端 | axios（拦截器模式、统一错误处理） |
| 后端框架 | Express 5 + TypeScript |
| 构建工具 | Vite 5 |
| 类型系统 | TypeScript（全链路类型覆盖） |
| 样式方案 | CSS Variables 暗色主题 + CSS Grid 响应式布局 |

### 项目职责

- **Canvas 2D 渲染引擎**：实现转盘 8 扇区的扇形绘制、径向文字标签、分割线、装饰外环和固定指针的全流程 Canvas 渲染管线
- **动画状态机设计**：设计 `idle → spinning → stopping → stopped` 四态状态机，管理加速、匀速等待、缓动减速三个阶段，确保状态转换流畅无竞态
- **服务端联动架构**：对接 `POST /api/lottery/spin` 接口，实现"服务器响应前持续旋转—响应后缓动停止"的异步交互流程，包含降级方案（API 失败时回退到前端随机）
- **精确角度计算**：基于指针固定 -π/2 的坐标系，推导出中奖扇区与目标旋转角度的数学关系，支持扇区内任意连续位置停止（非固定扇区中心），提升真实感
- **慢响应体验优化**：设计可配置延迟滑块（500ms~8000ms），转盘在等待期间保持匀速旋转并显示脉冲光环，消除用户等待焦虑
- **响应式 Canvas 适配**：解决 Canvas 父容器 `inline-flex` 导致的尺寸循环依赖问题，实现 CSS Grid 驱动的自适应 Canvas 缩放
- **TypeScript 类型覆盖**：Composable 返回 `readonly(Ref)` 确保单向数据流，API 响应体、奖品配置、历史记录均有完整类型定义
