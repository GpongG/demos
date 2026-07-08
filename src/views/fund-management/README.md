# 企业资金管理平台 — 技术文档

## 目录

1. [项目概述](#1-项目概述)
2. [技术架构](#2-技术架构)
3. [交易流水模块：虚拟滚动](#3-交易流水模块虚拟滚动)
4. [交易流水模块：复杂筛选与 URL 同步](#4-交易流水模块复杂筛选与-url-同步)
5. [数据驾驶舱：ECharts 并发请求与自适应](#5-数据驾驶舱echarts-并发请求与自适应)
6. [风控中心：WebSocket 实时告警](#6-风控中心websocket-实时告警)
7. [按钮权限控制：v-permission 指令](#7-按钮权限控制v-permission-指令)
8. [异步导出 Excel](#8-异步导出-excel)
9. [API 参考](#9-api-参考)
10. [常见问题](#10-常见问题)

---

## 1. 项目概述

企业资金管理平台是一个面向企业客户的综合性资金管理演示系统，涵盖账户管理、交易流水查询、付款审批、风险预警和经营数据分析等核心功能。

### 1.1 核心挑战

| 挑战 | 解决方案 |
|---|---|
| 交易流水列表可能包含数千条数据，DOM 渲染压力大 | **虚拟滚动** — 仅渲染可见区域的 DOM 节点 |
| 筛选条件复杂（时间、类型、金额、状态、关键词），且用户期望刷新页面后筛选状态保留 | **URL 参数同步** — 筛选条件与 `$route.query` 双向绑定 |
| 数据驾驶舱需要同时加载多个图表数据，串行请求导致白屏时间长 | **Promise.all 并发请求** — 并行发起 5 个接口调用 |
| 图表容器尺寸随窗口变化而变化，图表需要自适应 | **ResizeObserver** — 每个图表独立监听容器 resize |
| 风控告警要求实时推送，传统 HTTP 轮询效率低 | **WebSocket** — 服务端主动推送告警消息 |
| 不同角色的用户拥有不同操作权限（审批通过/驳回、账户冻结等） | **v-permission 指令** — 声明式按钮级权限控制 |

---

## 2. 技术架构

```
┌──────────────────────────────────────────────┐
│               Demo.vue (主容器)                │
│  ┌──────────┐  ┌───────────────────────────┐ │
│  │  Sidebar  │  │      Content Area         │ │
│  │  ┌──────┐ │  │  ┌─────────────────────┐ │ │
│  │  │账户管理│ │  │  │ AccountManagement  │ │ │
│  │  │交易流水│ │  │  │ Transactions       │ │ │
│  │  │付款审批│ │  │  │ Approval           │ │ │
│  │  │风控中心│ │  │  │ RiskCenter         │ │ │
│  │  │数据驾驶│ │  │  │ Dashboard          │ │ │
│  │  └──────┘ │  │  └─────────────────────┘ │ │
│  └──────────┘  └───────────────────────────┘ │
└──────────────────────────────────────────────┘

Composable 层:
┌─────────────────────────────────────────────┐
│  useAuth (登录态)    usePermissions (权限)   │
│  useTransactions     useRiskAlerts          │
│  useFundDashboard    useExcelExport          │
└─────────────────────────────────────────────┘

服务端层:
┌─────────────────────────────────────────────┐
│  Express RESTful API (/api/fund/*)           │
│  WebSocket Server (:3002)                    │
└─────────────────────────────────────────────┘
```

### 2.1 数据流

```
用户操作 → FilterBar/按钮
              ↓
       Composable 方法调用
              ↓
       HTTP 请求 (/api/fund/*)
              ↓
       Express 路由处理（内存数据模拟）
              ↓
       JSON 响应 → 更新响应式状态 → 视图重渲染
```

---

## 3. 交易流水模块：虚拟滚动

### 3.1 为什么需要虚拟滚动

传统列表渲染 1000 条数据时，浏览器需要创建 1000 个 DOM 节点。随着数据量增长，DOM 节点数会导致：
- 首次渲染卡顿（Layout Thrashing）
- 滚动掉帧（频繁 Reflow）
- 内存占用过高

**虚拟滚动**的核心思想：无论数据总量多大，只渲染**可见区域**的 DOM 节点（加上少量 buffer），通过 `translateY` 模拟滚动位置。

### 3.2 实现原理

```
┌──────────────────────────┐
│   容器 (overflow-y: auto) │ 固定高度 (520px)
│   ┌────────────────────┐ │
│   │  Phantom 占位层     │ │ height = totalCount * rowHeight
│   │   ┌──────────────┐ │ │
│   │   │ 可见内容层     │ │ │ transform = translateY(startIdx * rowHeight)
│   │   │  ┌──────────┐ │ │ │
│   │   │  │ Row 1    │ │ │ │
│   │   │  │ Row 2    │ │ │ │  仅渲染 buffer+visible+buffer 行
│   │   │  │ Row 3    │ │ │ │
│   │   │  └──────────┘ │ │ │
│   │   └──────────────┘ │ │
│   └────────────────────┘ │
└──────────────────────────┘
```

关键公式：

```
visibleStart = max(0, Math.floor(scrollTop / rowHeight) - buffer)
visibleEnd   = min(total, Math.ceil((scrollTop + containerHeight) / rowHeight) + buffer)
offsetY      = visibleStart * rowHeight
totalHeight  = totalCount * rowHeight
```

### 3.3 代码实现

```typescript
// useTransactions.ts — 核心虚拟滚动逻辑
const scrollConfig = {
  containerHeight: 520,    // 容器高度
  rowHeight: 48,           // 固定行高
  buffer: 10,              // 上下 buffer 行数
}

function getVisibleRange() {
  const startIdx = Math.max(0, Math.floor(scrollTop.value / rowHeight) - buffer)
  const endIdx = Math.min(total, Math.ceil((scrollTop.value + containerHeight) / rowHeight) + buffer)
  return { start: startIdx, end: endIdx }
}

// 模板中使用
// .virtual-scroll-phantom = { height: totalHeight }
// .virtual-scroll-content = { transform: translateY(offsetY) }
// 内部渲染 getVisibleData()
```

### 3.4 参数调优建议

| 参数 | 当前值 | 说明 |
|---|---|---|
| `rowHeight` | 48px | 固定行高，与 CSS 保持一致 |
| `buffer` | 10 | 上下各多渲染 10 行，防止快速滚动出现白屏 |
| `containerHeight` | 520px | 容器 CSS 高度 |

---

## 4. 交易流水模块：复杂筛选与 URL 同步

### 4.1 筛选维度

| 维度 | 类型 | 说明 |
|---|---|---|
| 日期范围 | `dateFrom` / `dateTo` | 支持预设（今天/近7天/近30天）和自定义 |
| 交易类型 | `tradeType` | 全部 / 收款 / 付款 / 转账 |
| 状态 | `status` | 全部 / 成功 / 处理中 / 失败 |
| 金额范围 | `minAmount` / `maxAmount` | 最小值 - 最大值 |
| 关键词 | `keyword` | 搜索交易单号、对方账户/户名、备注 |

### 4.2 URL 参数同步机制

```
用户操作筛选 → filters 变化
                  ↓
           watch 检测到变化
                  ↓
           router.replace({ query: filters })  ──→  URL 更新
                                                        │
                                                        ↓
用户刷新页面 / 浏览器前进后退 ──→  route.query 变化
                                          ↓
                                   watch 检测到变化
                                          ↓
                                   restoreFiltersFromUrl()
                                          ↓
                                   fetchTransactions()
```

**关键代码：**

```typescript
// 筛选条件 → URL
watch(
  () => ({ ...filters, page: pagination.page }),
  () => { syncFiltersToUrl() },
  { deep: true }
)

// URL → 筛选条件
watch(
  () => route.query,
  () => { restoreFiltersFromUrl() }
)

function syncFiltersToUrl() {
  const query: Record<string, string> = {}
  if (filters.dateFrom) query.dateFrom = filters.dateFrom
  if (filters.tradeType && filters.tradeType !== 'all') query.tradeType = filters.tradeType
  // ... 其他字段
  router.replace({ query })
}
```

### 4.3 FilterBar 组件设计

`FilterBar.vue` 是一个纯展示组件，通过 `v-model:filters` 双向绑定与父组件通信：

```vue
<FilterBar
  :filters="filters"
  :loading="loading"
  @search="applyFilter"
  @reset="resetFilter"
/>
```

---

## 5. 数据驾驶舱：ECharts 并发请求与自适应

### 5.1 Promise.all 并发请求

驾驶舱需要加载 5 个图表的数据。如果串行请求，总耗时 = 5 × 单次延迟。使用 `Promise.all` 并发：

```typescript
async function loadData() {
  // 5 个请求同时发出，总耗时 ≈ max(单个请求延迟)
  const [dashboardRes] = await Promise.all([
    get('/fund/dashboard', { range: timeRange.value }),
  ])
  // 更新数据
  Object.assign(data, dashboardRes.data)
}
```

**效果对比：**

| 方式 | 总耗时（假设每个请求 300ms） |
|---|---|
| 串行 | 1500ms |
| 并发 (Promise.all) | ~300ms |

### 5.2 ResizeObserver 自适应

传统的 `window.resize` 监听无法精确感知单个 DOM 元素的尺寸变化。`ResizeObserver` 可以精确观察每个图表容器：

```typescript
function initChart(id: string, container: HTMLElement) {
  const instance = echarts.init(container, 'dark')

  // 每个图表独立监听自己的容器
  const observer = new ResizeObserver(() => {
    instance.resize()  // 容器变化时自动调整图表尺寸
  })
  observer.observe(container)

  // 存储引用，方便后续清理
  _observers.set(id, observer)
  _instances.set(id, instance)
  instance.setOption(getOption(id))
}
```

### 5.3 图表配置

| 图表 ID | 类型 | 数据来源 |
|---|---|---|
| `balanceTrend` | 折线图 | 30 天资金余额趋势 |
| `incomeExpense` | 柱状图 | 收入/支出分类分布 |
| `paymentCategory` | 饼图 | 付款类别占比 |
| `riskTrend` | 折线图 | 高危/中危/低危趋势 |
| `monthlyCashflow` | 柱状图 | 月度现金流量 |

---

## 6. 风控中心：WebSocket 实时告警

### 6.1 架构

```
┌─────────────────────────┐      WebSocket       ┌──────────────────┐
│    RiskCenter.vue       │ ◄────────────────── │    WebSocket     │
│  ┌───────────────────┐  │    实时推送告警       │    Server (:3002) │
│  │  Alert List       │  │                      └──────────────────┘
│  │  ▼ 新告警自动插入  │  │
│  │  ▼ 闪烁动画提示    │  │
│  └───────────────────┘  │
└─────────────────────────┘
         │
         ▼  HTTP 初始加载
┌─────────────────────────┐
│  GET /api/fund/alerts    │
└─────────────────────────┘
```

### 6.2 useRiskAlerts 设计

```typescript
// 使用 useWebSocket 作为底层连接管理
const ws = useWebSocket({
  url: 'ws://localhost:3002',
  onMessage(data) {
    try {
      const msg = JSON.parse(data)
      if (msg.type === 'risk_alert') {
        // 1. 新告警插入列表顶部
        alerts.value.unshift(newAlert)
        // 2. 标记为新告警（触发闪烁动画）
        newAlertIds.value.add(newAlert.id)
        // 3. 3 秒后移除闪烁标记
        setTimeout(() => newAlertIds.value.delete(newAlert.id), 3000)
        // 4. 更新统计摘要
        summary.value.unhandled++
      }
    } catch { /* 非 JSON 消息忽略 */ }
  },
})
```

### 6.3 测试实时推送

在浏览器控制台中执行以下代码模拟服务端推送风险告警：

```javascript
// 连接 WebSocket
const ws = new WebSocket('ws://localhost:3002')
ws.onopen = () => {
  // 发送风险告警消息
  ws.send(JSON.stringify({
    type: 'risk_alert',
    data: {
      level: 'high',
      title: '测试风险告警',
      content: '这是一条通过 WebSocket 推送的测试告警',
      source: '手动测试',
    }
  }))
}
```

---

## 7. 按钮权限控制：v-permission 指令

### 7.1 权限模型

基于 RBAC（Role-Based Access Control），用户在登录时服务端返回其权限列表 `permissions: string[]`。前端通过自定义指令控制按钮显隐或禁用状态。

### 7.2 注册指令

```typescript
// main.ts
app.directive('permission', vPermission)
```

### 7.3 使用方式

```vue
<!-- 隐藏模式（默认）：无权限时不渲染 -->
<button v-permission="'fund:approval:approve'">通过</button>

<!-- 禁用模式：无权限时 disabled 而非隐藏 -->
<button v-permission:disabled="'fund:account:freeze'">冻结</button>

<!-- 多权限：全部满足才显示 -->
<button v-permission="['fund:approval:approve', 'fund:approval:reject']">
  审批
</button>
```

### 7.4 指令实现

```typescript
export const vPermission: Directive<HTMLElement, FundPermission | FundPermission[]> = {
  mounted(el, binding) {
    const { hasPermission } = useAuth()
    const perms = Array.isArray(binding.value) ? binding.value : [binding.value]
    const hasAll = perms.every((p) => hasPermission(p))

    if (binding.arg === 'disabled') {
      // 禁用模式
      if (!hasAll) {
        el.setAttribute('disabled', 'disabled')
        el.classList.add('permission-disabled')
      }
    } else {
      // 隐藏模式
      if (!hasAll) el.style.display = 'none'
    }
  },
}
```

### 7.5 权限列表

| 权限 | 说明 | admin | editor | viewer |
|---|---|---|---|---|
| `fund:account:view` | 查看账户 | ✅ | ✅ | ✅ |
| `fund:account:freeze` | 冻结/解冻账户 | ✅ | ❌ | ❌ |
| `fund:transaction:view` | 查看交易流水 | ✅ | ✅ | ✅ |
| `fund:transaction:export` | 导出交易流水 | ✅ | ✅ | ❌ |
| `fund:approval:view` | 查看审批 | ✅ | ✅ | ✅ |
| `fund:approval:approve` | 审批通过 | ✅ | ❌ | ❌ |
| `fund:approval:reject` | 审批驳回 | ✅ | ❌ | ❌ |
| `fund:alert:view` | 查看告警 | ✅ | ✅ | ✅ |
| `fund:alert:ack` | 确认告警 | ✅ | ✅ | ❌ |
| `fund:alert:resolve` | 处理告警 | ✅ | ❌ | ❌ |
| `fund:dashboard:view` | 查看驾驶舱 | ✅ | ✅ | ✅ |

---

## 8. 异步导出 Excel

### 8.1 设计模式

```
发起导出 → POST /api/fund/transactions/export → 返回 exportId
                                                      │
                ┌─────────────────────────────────────┘
                ▼
         轮询 GET /api/fund/transactions/export/:id
                │
       ┌────────┼────────┐
       ▼        ▼        ▼
    pending  exporting  completed
                         (或 failed)
```

### 8.2 服务端模拟

服务端接收到导出请求后，创建导出任务并启动定时器模拟进度递增：

```typescript
// 每 600ms 递增 5%~30%
let progress = 0
const interval = setInterval(() => {
  progress += Math.random() > 0.7 ? 5 + Math.random() * 10 : 10 + Math.random() * 20
  if (progress >= 100) {
    progress = 100
    clearInterval(interval)
    job.status = 'completed'
  }
  job.progress = Math.min(Math.round(progress), 99)
}, 600)
```

### 8.3 前端导出队列

`useExcelExport` 管理多个导出任务，每个任务包含：

```typescript
interface ExportTask {
  id: string           // 服务端返回的 exportId
  fileName: string     // 导出文件名
  status: 'pending' | 'exporting' | 'completed' | 'failed'
  progress: number     // 0-100
  error?: string       // 失败时的错误信息
}
```

用户可同时发起多个导出任务，每个任务独立轮询进度，支持取消和移除。

---

## 9. API 参考

### 9.1 账户管理

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/fund/accounts` | 获取账户列表及摘要 |
| POST | `/api/fund/accounts/:id/freeze` | 冻结/解冻账户 |

### 9.2 交易流水

| 方法 | 路径 | 参数 | 说明 |
|---|---|---|---|
| GET | `/api/fund/transactions` | page, pageSize, dateFrom, dateTo, type, status, minAmount, maxAmount, keyword | 分页查询 |
| POST | `/api/fund/transactions/export` | — | 发起异步导出 |
| GET | `/api/fund/transactions/export/:id` | — | 查询导出进度 |

### 9.3 付款审批

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/fund/approvals` | 获取审批列表（支持 status 筛选） |
| POST | `/api/fund/approvals/:id/approve` | 审批通过 |
| POST | `/api/fund/approvals/:id/reject` | 审批驳回 |

### 9.4 风险告警

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/fund/alerts` | 获取告警列表及摘要 |
| POST | `/api/fund/alerts/:id/ack` | 确认告警 |
| POST | `/api/fund/alerts/:id/resolve` | 处理告警 |

### 9.5 驾驶舱

| 方法 | 路径 | 参数 | 说明 |
|---|---|---|---|
| GET | `/api/fund/dashboard` | range (day/week/month) | 获取经营指标数据 |

### 9.6 统一响应格式

```json
// 成功
{ "code": 0, "message": "ok", "data": { ... } }

// 失败
{ "code": 1004, "message": "账户不存在", "error": "NOT_FOUND" }
```

---

## 10. 常见问题

### 10.1 虚拟滚动出现白屏

**原因：** `rowHeight` 与 CSS 实际行高不一致，导致滚动位置计算偏移。

**解决：** 确保 `scrollConfig.rowHeight`（48px）与 CSS 中 `tx-row td` 的 `padding` + `font-size` + `line-height` 总和一致。如果行内容高度不固定，需要在 `onScroll` 中动态测量。

### 10.2 ECharts 图表不显示

**原因：** 图表容器在初始化时宽高为 0（如处于隐藏 tab 中）。

**解决：** ECharts 初始化必须在容器可见后进行。可以在 `nextTick` 中初始化：

```typescript
onMounted(async () => {
  await loadData()
  await nextTick()  // 等待 DOM 渲染完成
  for (const { id } of chartCards) {
    const el = document.getElementById('chart-' + id)
    if (el) initChart(id, el)
  }
})
```

### 10.3 WebSocket 连接失败

**可能原因：**

1. 服务端未启动 — 执行 `pnpm server` 启动 Express + WebSocket
2. 端口不匹配 — vite 代理将 `/ws` 转发到 `ws://localhost:3002`，确认服务端也在 3002 端口监听
3. 防火墙拦截 — 检查本地防火墙设置

### 10.4 权限指令不生效

**可能原因：**

1. `v-permission` 未注册 — 检查 `main.ts` 中是否调用了 `app.directive('permission', vPermission)`
2. 权限字符串拼写错误 — 检查服务端 `users.ts` 中的 permissions 列表是否与前端 `usePermissions.ts` 中的 `FundPermission` 类型一致
3. Token 过期 — 退出重新登录获取最新权限

### 10.5 切换 tab 后数据不刷新

**原因：** `v-if` 切换组件时组件被销毁重建，`onMounted` 中会重新发起请求。

**解决：** 确保每个子组件的 `onMounted` 中调用了数据加载方法。如果希望缓存 tab 状态，可以将 `v-if` 改为 `v-show`。
