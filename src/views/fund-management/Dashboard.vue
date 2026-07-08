<script setup lang="ts">
import { onMounted, onUnmounted, ref, nextTick } from 'vue'
import { useFundDashboard } from '../../composables/useFundDashboard'
import type { DashboardRange } from '../../composables/useFundDashboard'

const {
  timeRange,
  loading,
  data,
  loadData,
  initChart,
  refresh,
  switchRange,
  disposeAll,
} = useFundDashboard()

const chartCards = [
  { id: 'balanceTrend', title: '💰 资金余额趋势' },
  { id: 'incomeExpense', title: '📊 收支分布' },
  { id: 'paymentCategory', title: '🥧 付款类别占比' },
  { id: 'riskTrend', title: '📈 风险指标趋势' },
  { id: 'monthlyCashflow', title: '💵 月度现金流量' },
]

const rangeOptions: { value: DashboardRange; label: string }[] = [
  { value: 'day', label: '日' },
  { value: 'week', label: '周' },
  { value: 'month', label: '月' },
]

function formatMoney(val: number): string {
  return '¥' + val.toLocaleString('zh-CN', { minimumFractionDigits: 2 })
}

function formatMoneyShort(val: number): string {
  if (val >= 100000000) return '¥' + (val / 100000000).toFixed(2) + '亿'
  if (val >= 10000) return '¥' + (val / 10000).toFixed(2) + '万'
  return formatMoney(val)
}

onMounted(async () => {
  await loadData()
  await nextTick()
  for (const { id } of chartCards) {
    const el = document.getElementById('chart-' + id)
    if (el) initChart(id, el)
  }
})

onUnmounted(() => {
  disposeAll()
})
</script>

<template>
  <div class="dashboard-page">
    <!-- 控制栏 -->
    <div class="dash-controls">
      <div class="control-group">
        <span class="control-label">时间范围</span>
        <div class="btn-group">
          <button
            v-for="opt in rangeOptions"
            :key="opt.value"
            :class="['btn-range', { active: timeRange === opt.value }]"
            @click="switchRange(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
      <button class="btn btn-primary" :disabled="loading" @click="refresh">
        {{ loading ? '加载中...' : '🔄 刷新' }}
      </button>
    </div>

    <!-- KPI 指标卡片 -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-icon green">💰</div>
        <div class="kpi-info">
          <span class="kpi-label">总余额</span>
          <span class="kpi-value">{{ formatMoneyShort(data.totalBalance) }}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-icon blue">📈</div>
        <div class="kpi-info">
          <span class="kpi-label">本月收入</span>
          <span class="kpi-value income">{{ formatMoneyShort(data.monthlyIncome) }}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-icon red">📉</div>
        <div class="kpi-info">
          <span class="kpi-label">本月支出</span>
          <span class="kpi-value expense">{{ formatMoneyShort(data.monthlyExpense) }}</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-icon yellow">💵</div>
        <div class="kpi-info">
          <span class="kpi-label">净现金流量</span>
          <span class="kpi-value" :class="data.netCashflow >= 0 ? 'income' : 'expense'">
            {{ formatMoneyShort(data.netCashflow) }}
          </span>
        </div>
      </div>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-overlay">
      <div class="spinner"></div>
      <span>加载经营数据中...</span>
    </div>

    <!-- 图表网格 -->
    <div class="chart-grid">
      <div v-for="card in chartCards" :key="card.id" class="chart-card">
        <div class="chart-header">
          <h3>{{ card.title }}</h3>
        </div>
        <div :id="'chart-' + card.id" class="chart-container"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard-page {
  max-width: 1200px;
}

/* Controls */
.dash-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding: 10px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.control-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.control-label {
  font-size: 13px;
  color: var(--text-muted);
}

.btn-group {
  display: flex;
  gap: 2px;
  background: var(--bg);
  padding: 2px;
  border-radius: 6px;
}

.btn-range {
  padding: 4px 14px;
  font-size: 13px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-range:hover {
  color: var(--text);
}

.btn-range.active {
  background: var(--primary);
  color: #000;
  font-weight: 600;
}

.btn {
  padding: 6px 16px;
  font-size: 13px;
  border-radius: var(--radius);
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--border);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;
}

.btn-primary {
  background: var(--primary);
  color: #000;
  border-color: var(--primary);
  font-weight: 600;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* KPI Cards */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

.kpi-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  transition: border-color 0.2s;
}

.kpi-card:hover {
  border-color: var(--primary);
}

.kpi-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
}

.kpi-icon.green { background: rgba(66, 184, 131, 0.15); }
.kpi-icon.blue { background: rgba(59, 130, 246, 0.15); }
.kpi-icon.red { background: rgba(224, 108, 117, 0.15); }
.kpi-icon.yellow { background: rgba(229, 192, 123, 0.15); }

.kpi-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.kpi-label {
  font-size: 12px;
  color: var(--text-muted);
}

.kpi-value {
  font-size: 22px;
  font-weight: 700;
}

.kpi-value.income {
  color: var(--primary);
}

.kpi-value.expense {
  color: var(--danger);
}

/* Loading Overlay */
.loading-overlay {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px;
  color: var(--text-muted);
  font-size: 14px;
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Chart Grid */
.chart-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(450px, 1fr));
  gap: 14px;
  padding-bottom: 40px;
}

.chart-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px;
  transition: border-color 0.2s;
}

.chart-card:hover {
  border-color: var(--primary);
}

.chart-header {
  margin-bottom: 10px;
}

.chart-header h3 {
  font-size: 14px;
  font-weight: 600;
}

.chart-container {
  width: 100%;
  height: 280px;
}

/* Responsive */
@media (max-width: 960px) {
  .chart-grid {
    grid-template-columns: 1fr;
  }
}
</style>
