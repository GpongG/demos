# 直播收益结算平台 — 技术文档

## 目录

1. [项目概述](#1-项目概述)
2. [技术架构](#2-技术架构)
3. [数据概览模块：ECharts 图表集成](#3-数据概览模块echarts-图表集成)
4. [主播收益模块：搜索与汇总](#4-主播收益模块搜索与汇总)
5. [结算记录模块：状态管理与操作弹窗](#5-结算记录模块状态管理与操作弹窗)
6. [提现管理模块：筛选与审批流程](#6-提现管理模块筛选与审批流程)
7. [认证与布局复用](#7-认证与布局复用)
8. [API 参考](#8-api-参考)
9. [简历摘要](#9-简历摘要)

---

## 1. 项目概述

直播收益结算平台是一个面向直播平台的收益管理与结算演示系统，涵盖数据概览、主播收益查询、结算记录管理和提现审批等核心功能。

### 1.1 核心挑战

| 挑战 | 解决方案 |
|---|---|
| 多维度收益数据需直观呈现（总收入、趋势、构成） | **ECharts 图表** — 折线图展示月度趋势，饼图展示收入构成 |
| 主播列表数据量大，需快速搜索定位 | **关键词搜索** — 前端输入 + 后端过滤，实时返回匹配结果 |
| 结算状态多样（待结算/结算中/已完成/失败），需清晰区分 | **状态标签系统** — 颜色映射 + 语义化标签，直观区分状态 |
| 提现审批流程包含通过/驳回两种操作，驳回需填写原因 | **模态弹窗 + 异步审批** — 驳回弹窗收集原因，审批结果即时刷新列表 |
| 多 Tab 页面结构需统一管理登录态和布局 | **认证复用 + 侧边栏布局** — 复用现有 `useAuth` composable，侧边栏导航 + 内容区隔离 |

### 1.2 功能模块

| 模块 | 功能 |
|---|---|
| 📊 数据概览 | 汇总卡片（总收入/待结算/已结算/平台抽成/活跃主播）+ 收入趋势折线图 + 收入构成饼图 |
| 🎤 主播收益 | 主播列表表格（粉丝数、礼物收入、订阅收入、广告分成、总收入、抽成比例、实付金额），支持名称搜索 |
| 💰 结算记录 | 结算批次列表（结算单号、主播、周期、收入、抽成、实付金额、状态），支持手动发起结算 |
| 💳 提现管理 | 提现申请卡片列表，支持按状态筛选（全部/待审批/已通过/已驳回），支持审批通过和驳回（含原因）操作 |

---

## 2. 技术架构

```
┌──────────────────────────────────────────────────┐
│            Demo.vue（主容器 + 登录遮罩）           │
│  ┌───────────┐  ┌────────────────────────────┐  │
│  │  Sidebar   │  │       Content Area         │  │
│  │  ┌───────┐ │  │  ┌──────────────────────┐ │  │
│  │  │数据概览│ │  │  │ Overview.vue         │ │  │
│  │  │主播收益│ │  │  │ StreamerList.vue     │ │  │
│  │  │结算记录│ │  │  │ SettlementRecords.vue│ │  │
│  │  │提现管理│ │  │  │ WithdrawalManagement │ │  │
│  │  └───────┘ │  │  └──────────────────────┘ │  │
│  └───────────┘  └────────────────────────────┘  │
└──────────────────────────────────────────────────┘

Composable 层:
┌────────────────────────────────────────────────┐
│  useAuth（登录态管理）                            │
│  HTTP 工具层: get / post（基于 axios 封装）      │
└────────────────────────────────────────────────┘

服务端层:
┌────────────────────────────────────────────────┐
│  Express RESTful API (/api/live-revenue/*)      │
│  内存模拟数据（15 主播 + 30 结算 + 10 提现）    │
└────────────────────────────────────────────────┘
```

### 2.1 数据流

```
用户操作 → Tab 切换 / 搜索 / 审批按钮
              ↓
       组件 onMounted / 事件处理
              ↓
       HTTP 请求 (get/post → /api/live-revenue/*)
              ↓
       Express 路由处理（内存数据 CRUD）
              ↓
       JSON 响应 → 更新 Vue ref → 视图重渲染
```

### 2.2 路由注册

```typescript
// src/router/index.ts
{
  path: '/live-revenue',
  name: 'live-revenue',
  component: () => import('../views/live-revenue/Demo.vue'),
}
```

---

## 3. 数据概览模块：ECharts 图表集成

### 3.1 功能描述

数据概览模块通过 5 个汇总卡片 + 2 个 ECharts 图表，呈现平台的总体经营状况。

### 3.2 汇总卡片

| 指标 | 数据来源 | 格式化 |
|---|---|---|
| 累计总收入 | `overview.totalRevenue` | ¥1256.8万（万为单位缩略） |
| 待结算金额 | `overview.pendingSettlement` | ¥234.0万（黄色高亮） |
| 已结算金额 | `overview.settledAmount` | ¥1022.8万 |
| 平台抽成 | `overview.platformCommission` | ¥188.5万 |
| 活跃主播 | `overview.activeStreamers` | 128 人 |

卡片采用 CSS Grid 自适应布局（`repeat(auto-fill, minmax(190px, 1fr))`），各卡片 hover 时边框高亮。

### 3.3 收入趋势折线图

```typescript
// ECharts 核心配置
series: [{
  type: 'line',
  smooth: true,                          // 平滑曲线
  symbol: 'circle',
  symbolSize: 8,
  areaStyle: {
    color: new LinearGradient(0, 0, 0, 1, [
      { offset: 0, color: 'rgba(66, 184, 131, 0.3)' },
      { offset: 1, color: 'rgba(66, 184, 131, 0.02)' },  // 渐变填充
    ]),
  },
}]
```

- **平滑曲线** (`smooth: true`) — 呈现连续变化趋势
- **渐变面积填充** — 增强视觉层次感
- **Tooltip 格式化** — 悬停显示具体月份和数据
- **Y 轴缩略** — `(v / 10000).toFixed(0) + '万'`

### 3.4 收入构成饼图

- **环形饼图** — `radius: ['45%', '70%']` 内环外环分离
- **标签显示** — 名称 + 百分比，`formatter: '{b}\n{d}%'`
- **颜色映射** — 4 类收入分别对应固定色板
- **Tooltip** — 显示绝对值 + 百分比

### 3.5 生命周期管理

```typescript
onMounted(() => {
  loadData()          // 异步加载数据
  window.addEventListener('resize', onResize)  // 窗口自适应
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  trendChart?.dispose()  // 销毁图表释放内存
  pieChart?.dispose()
})
```

- 窗口 resize 时调用 `chart.resize()` 自适应
- 组件卸载时 dispose 图表实例，防止内存泄漏
- 数据加载完成后使用 `nextTick()` 确保 DOM 渲染完毕再初始化图表

---

## 4. 主播收益模块：搜索与汇总

### 4.1 功能描述

主播收益模块以数据表格形式展示 15 位主播的详细收益信息，支持按名称搜索。

### 4.2 汇总条

表格上方显示 5 个统计指标，数据来自服务端计算后返回：

| 指标 | 含义 |
|---|---|
| 主播总数 | 当前列表主播数量 |
| 活跃 | 状态为 `active` 的主播数 |
| 总收入 | 所有主播 giftIncome + subscriptionIncome + adIncome + otherIncome 之和 |
| 平台抽成 | 总收入 × commissionRate |
| 应付总额 | 总收入 - 平台抽成（绿色高亮） |

搜索时汇总数据同步更新，仅统计匹配结果。

### 4.3 搜索机制

```
用户输入关键词 → 按 Enter 或点击搜索
       ↓
GET /api/live-revenue/streamers?keyword=xxx
       ↓
服务端 filter → s.name.includes(keyword)
       ↓
返回过滤后 list + 重新计算 summary
       ↓
前端响应式更新表格 + 汇总条
```

- 搜索为**服务端过滤**（模拟数据中实现），实际生产环境应为 SQL `LIKE` 或搜索引擎
- 关键词为空时不传 `keyword` 参数，返回全部数据

### 4.4 表格设计

```typescript
interface Streamer {
  giftIncome: number       // 礼物收入
  subscriptionIncome: number  // 订阅收入
  adIncome: number         // 广告分成
  otherIncome: number      // 其他收入
  totalIncome: number      // 总收入（前端 computed 同级，服务端计算）
  commissionRate: number   // 抽成比例（0.1 ~ 0.2）
  commission: number       // 平台抽成金额
  netPayable: number       // 实付金额（绿色高亮）
  status: 'active' | 'inactive'
}
```

- 主播头像使用名称首字母 + CSS 圆形裁剪
- 数字列使用 `JetBrains Mono` 等宽字体对齐
- 状态列使用语义化标签：`active` → 绿色"直播中"，`inactive` → 灰色"离线"

---

## 5. 结算记录模块：状态管理与操作弹窗

### 5.1 功能描述

结算记录模块展示历史结算批次，支持手动发起新的结算流程。

### 5.2 状态系统

| 状态 | 颜色 | 含义 |
|---|---|---|
| `pending` | 黄色 `#e5c07b` | 待结算 — 已提交申请，等待处理 |
| `processing` | 蓝色 `#61afef` | 结算中 — 系统正在处理 |
| `completed` | 绿色 `#42b883` | 已完成 — 结算成功，金额已转入账户 |
| `failed` | 红色 `#e06c75` | 结算失败 — 需人工干预 |

状态标签采用 `border + color` 样式，无背景填充，保持页面简洁。

### 5.3 发起结算流程

```
用户点击"发起结算"
       ↓
弹出模态弹窗（Teleport to body）
       ↓
输入主播 ID
       ↓
点击"确认结算"
       ↓
POST /api/live-revenue/settle { streamerId }
       ↓
服务端验证主播存在 → 创建 SettlementRecord（status: pending）
       ↓
返回新记录 → 插入列表头部 → 刷新汇总数据
       ↓
弹窗关闭 + 成功提示（3秒后自动消失）
```

**弹窗实现要点：**
- 使用 Vue 3 `Teleport` 将弹窗渲染到 `body` 下，避免父组件 `overflow: hidden` 裁剪
- 点击遮罩层（`.modal-overlay`）关闭弹窗，通过 `@click.self` 实现
- 提交按钮 `disabled` 防重复提交，文案切换为"提交中..."

### 5.4 时间格式化

```typescript
function fmtTime(t: string): string {
  return t.replace('T', ' ').replace(/\.\d+Z$/, '').replace(/Z$/, '')
}
// "2026-07-01T09:30:00Z" → "2026-07-01 09:30:00"
```

---

## 6. 提现管理模块：筛选与审批流程

### 6.1 功能描述

提现管理模块以卡片列表形式展示主播的提现申请，支持按状态筛选和审批操作。

### 6.2 统计与筛选

**顶部统计条：**
```
总申请 10 | 待审批 4 | 待审批金额 ¥497,000.00 | 已通过 3 | 已驳回 3
```

**筛选标签组（Segmented Control 样式）：**
```
┌────┬──────┬──────┬──────┐
│全部│待审批│已通过│已驳回│
└────┴──────┴──────┴──────┘
```

筛选使用 `computed` 计算属性实现，无需额外的异步请求：

```typescript
const computedList = computed(() => {
  if (filterStatus.value === 'all') return list.value
  return list.value.filter((w) => w.status === filterStatus.value)
})
```

### 6.3 审批流程：通过

```
用户点击"✅ 通过"
       ↓
POST /api/live-revenue/withdrawals/:id/approve
       ↓
服务端验证 status === 'pending'
       ↓
更新 status = 'approved' → 返回更新后数据
       ↓
前端重新加载列表 → 操作按钮消失 → 显示"已通过"标签
```

### 6.4 审批流程：驳回

```
用户点击"❌ 驳回"
       ↓
弹出驳回弹窗（含原因输入框）
       ↓
用户输入原因（选填）→ 点击"确认驳回"
       ↓
POST /api/live-revenue/withdrawals/:id/reject { remark }
       ↓
服务端验证 → 更新 status = 'rejected' + 记录 remark
       ↓
前端重新加载列表 → 显示"已驳回"标签 + 驳回原因
```

**状态不可逆设计：**
- 已审批通过的申请不可再次操作
- 已驳回的申请展示驳回原因（红色字体）
- 服务端校验 `status !== 'pending'` 时返回 400 错误

---

## 7. 认证与布局复用

### 7.1 登录遮罩

复用现有 `useAuth` composable（JWT Token 自动管理），页面初始自动登录：

```typescript
const { isLoggedIn, user, login, logout } = useAuth()

onMounted(() => {
  if (!isLoggedIn.value) {
    login('admin', '123456')  // 自动登录
  }
})
```

登录遮罩渲染逻辑：
- `v-if="!isLoggedIn"` → 全屏居中登录框
- 登录成功后切换为主布局
- 登录框含错误提示、加载状态

### 7.2 侧边栏布局

```
┌──────────────┬────────────────────────────────┐
│  🎬 收益结算  │  数据概览  Ctrl+1~4 快速切换    │
│              │                                │
│  📊 数据概览  │  ← Tab 内容区域 →              │
│  🎤 主播收益  │                                │
│  💰 结算记录  │                                │
│  💳 提现管理  │                                │
│              │                                │
│  👤 管理员    │                                │
│     admin  ⏻│                                │
└──────────────┴────────────────────────────────┘
```

- 侧边栏固定 220px 宽度，右侧内容区 flex: 1 自适应
- 当前 Tab 高亮（绿色背景 + 绿色文字）
- 底部显示当前登录用户信息 + 退出按钮
- 支持 Ctrl+1~4 键盘快捷键切换 Tab
- 组件卸载时清理键盘事件监听

---

## 8. API 参考

所有接口统一响应格式：

```json
{
  "code": 0,
  "message": "ok",
  "data": { ... }
}
```

### 8.1 概览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/live-revenue/overview` | 获取概览数据 |

**响应示例：**
```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "totalRevenue": 12568000,
    "pendingSettlement": 2340000,
    "settledAmount": 10228000,
    "platformCommission": 1885200,
    "activeStreamers": 128,
    "revenueTrend": {
      "dates": ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"],
      "values": [1680000, 1950000, 2120000, 2080000, 2350000, 2418000]
    },
    "incomeBreakdown": [
      { "name": "礼物打赏", "value": 6850000 },
      { "name": "订阅收入", "value": 3420000 },
      { "name": "广告分成", "value": 1890000 },
      { "name": "其他收入", "value": 348000 }
    ]
  }
}
```

### 8.2 主播收益

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/live-revenue/streamers?keyword=` | 获取主播收益列表（可选 keyword 搜索） |

### 8.3 结算记录

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/live-revenue/settlements` | 获取结算记录列表（含汇总统计） |
| POST | `/api/live-revenue/settle` | 发起结算，body: `{ "streamerId": 1 }` |

### 8.4 提现管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/live-revenue/withdrawals` | 获取提现申请列表（含统计数据） |
| POST | `/api/live-revenue/withdrawals/:id/approve` | 审批通过 |
| POST | `/api/live-revenue/withdrawals/:id/reject` | 审批驳回，body: `{ "remark": "原因" }` |

### 8.5 错误码

| HTTP 状态码 | code | 说明 |
|---|---|---|
| 200 | 0 | 成功 |
| 400 | 4001 | 请求参数错误（如缺少 streamerId） |
| 400 | 4005 | 状态冲突（如重复审批） |
| 404 | 4004 | 资源不存在（如主播/提现申请不存在） |

---

## 9. 简历摘要

### 项目描述

**直播收益结算平台** — 一个面向直播平台的收益管理与结算全流程演示系统，基于 Vue 3 + TypeScript + Express 技术栈实现。系统涵盖数据概览看板（ECharts 可视化）、主播收益查询与管理、结算记录跟踪、提现审批流程等核心功能模块，模拟了直播平台从收入产生到最终结算提现的完整业务闭环。

### 技术栈

| 类别 | 技术 |
|---|---|
| 前端框架 | Vue 3（Composition API + `<script setup>`） |
| 开发语言 | TypeScript |
| 构建工具 | Vite 5 |
| 数据可视化 | ECharts 5（折线图 + 环形饼图） |
| 后端框架 | Express 5（RESTful API） |
| HTTP 封装 | axios（拦截器 + Token 刷新队列） |
| 认证授权 | JWT（accessToken + refreshToken），RBAC 权限模型 |
| 样式方案 | CSS 变量暗色主题，Flexbox + Grid 布局 |

### 项目职责

- **整体架构设计**：设计了"侧边栏导航 + 多 Tab 内容区"的 SPA 页面架构，实现登录遮罩 → 主布局的认证流转
- **后端 API 开发**：使用 Express + TypeScript 实现了 7 个 RESTful API 端点，包含 CRUD 操作、关键词搜索、状态校验等逻辑；设计了 4 种数据模型（OverviewData / Streamer / SettlementRecord / Withdrawal）并构建了完整的模拟数据集
- **数据可视化集成**：基于 ECharts 5 实现了收入趋势折线图（平滑曲线 + 渐变面积填充）和收入构成环形饼图，处理了图表生命周期管理（创建、resize 自适应、销毁释放）
- **前端组件开发**：独立完成 5 个 Vue 组件的开发，包括：
  - 概览模块（汇总卡片 + 图表联动，`nextTick` 确保 DOM 就绪后初始化图表）
  - 主播收益模块（数据表格 + 关键词搜索 + 汇总统计同步更新）
  - 结算记录模块（状态标签系统 + Teleport 模态弹窗 + 异步提交）
  - 提现管理模块（computed 状态筛选 + 审批通过/驳回双向流程 + 驳回弹窗）
- **交互体验优化**：实现 Ctrl+1~4 键盘快捷键切换 Tab、加载/操作状态防重复提交、操作成功/失败消息提示（3 秒自动消失）、窗口 resize 图表自适应
- **代码质量保障**：TypeScript 全量类型标注、组件卸载时清理事件监听和 ECharts 实例防止内存泄漏

---

*文档生成日期：2026-07-07*
