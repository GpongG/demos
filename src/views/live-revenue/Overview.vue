<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { get } from '../../utils/http'
import * as echarts from 'echarts'

interface OverviewData {
  totalRevenue: number
  pendingSettlement: number
  settledAmount: number
  platformCommission: number
  activeStreamers: number
  revenueTrend: { dates: string[]; values: number[] }
  incomeBreakdown: { name: string; value: number }[]
}

const overview = ref<OverviewData | null>(null)
const loading = ref(false)
const trendChartRef = ref<HTMLElement | null>(null)
const pieChartRef = ref<HTMLElement | null>(null)
let trendChart: echarts.ECharts | null = null
let pieChart: echarts.ECharts | null = null

// ============================================================
// 格式化工具
// ============================================================

function formatMoney(val: number): string {
  if (val >= 10000) {
    return (val / 10000).toFixed(1) + '万'
  }
  return val.toLocaleString()
}

// ============================================================
// 数据加载
// ============================================================

async function loadData() {
  loading.value = true
  try {
    const res = await get('/live-revenue/overview')
    overview.value = res.data as OverviewData
    await nextTick()
    initCharts()
  } finally {
    loading.value = false
  }
}

// ============================================================
// ECharts 图表
// ============================================================

function initCharts() {
  if (!overview.value) return

  // 收入趋势折线图
  if (trendChartRef.value) {
    trendChart?.dispose()
    trendChart = echarts.init(trendChartRef.value)
    trendChart.setOption({
      tooltip: { trigger: 'axis', formatter: (params: any) => {
        const p = params[0]
        return `${p.axisValue}<br/>收入：¥${Number(p.value).toLocaleString()}`
      } },
      grid: { left: 50, right: 20, top: 20, bottom: 30 },
      xAxis: {
        type: 'category',
        data: overview.value.revenueTrend.dates,
        axisLine: { lineStyle: { color: '#333' } },
        axisLabel: { color: '#888' },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisLabel: { color: '#888', formatter: (v: number) => `${(v / 10000).toFixed(0)}万` },
        splitLine: { lineStyle: { color: '#222' } },
      },
      series: [{
        type: 'line',
        data: overview.value.revenueTrend.values,
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: { color: '#42b883', width: 3 },
        itemStyle: { color: '#42b883' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(66, 184, 131, 0.3)' },
            { offset: 1, color: 'rgba(66, 184, 131, 0.02)' },
          ]),
        },
      }],
    })
  }

  // 收入构成饼图
  if (pieChartRef.value) {
    pieChart?.dispose()
    pieChart = echarts.init(pieChartRef.value)
    const colors = ['#42b883', '#e5c07b', '#61afef', '#c678dd']
    pieChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}：¥{c}（{d}%）' },
      series: [{
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        padAngle: 2,
        itemStyle: { borderRadius: 4 },
        label: {
          show: true,
          formatter: '{b}\n{d}%',
          color: '#ccc',
          fontSize: 12,
        },
        labelLine: { lineStyle: { color: '#555' } },
        data: overview.value.incomeBreakdown.map((item, i) => ({
          ...item,
          itemStyle: { color: colors[i % colors.length] },
        })),
      }],
    })
  }
}

// ============================================================
// 窗口自适应
// ============================================================

function onResize() {
  trendChart?.resize()
  pieChart?.resize()
}

onMounted(() => {
  loadData()
  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  trendChart?.dispose()
  pieChart?.dispose()
})
</script>

<template>
  <div class="overview">
    <!-- 加载状态 -->
    <div v-if="loading && !overview" class="loading">加载中...</div>

    <template v-if="overview">
      <!-- 汇总卡片 -->
      <div class="summary-cards">
        <div class="card-item">
          <div class="card-icon">💰</div>
          <div class="card-body">
            <span class="card-label">累计总收入</span>
            <span class="card-value primary">¥{{ formatMoney(overview.totalRevenue) }}</span>
          </div>
        </div>
        <div class="card-item">
          <div class="card-icon">⏳</div>
          <div class="card-body">
            <span class="card-label">待结算金额</span>
            <span class="card-value warning">¥{{ formatMoney(overview.pendingSettlement) }}</span>
          </div>
        </div>
        <div class="card-item">
          <div class="card-icon">✅</div>
          <div class="card-body">
            <span class="card-label">已结算金额</span>
            <span class="card-value">¥{{ formatMoney(overview.settledAmount) }}</span>
          </div>
        </div>
        <div class="card-item">
          <div class="card-icon">📋</div>
          <div class="card-body">
            <span class="card-label">平台抽成</span>
            <span class="card-value">¥{{ formatMoney(overview.platformCommission) }}</span>
          </div>
        </div>
        <div class="card-item">
          <div class="card-icon">🎤</div>
          <div class="card-body">
            <span class="card-label">活跃主播</span>
            <span class="card-value">{{ overview.activeStreamers }} 人</span>
          </div>
        </div>
      </div>

      <!-- 图表区域 -->
      <div class="charts-row">
        <div class="chart-box">
          <h3 class="chart-title">收入趋势（近6月）</h3>
          <div ref="trendChartRef" class="chart-canvas"></div>
        </div>
        <div class="chart-box">
          <h3 class="chart-title">收入构成</h3>
          <div ref="pieChartRef" class="chart-canvas"></div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.overview {
  max-width: 1100px;
}

.loading {
  text-align: center;
  padding: 60px 0;
  color: var(--text-muted);
}

/* ============ Summary Cards ============ */
.summary-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px;
  margin-bottom: 24px;
}

.card-item {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  transition: border-color 0.2s;
}

.card-item:hover {
  border-color: var(--primary);
}

.card-icon {
  font-size: 28px;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.03);
  border-radius: var(--radius);
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.card-label {
  font-size: 12px;
  color: var(--text-muted);
}

.card-value {
  font-size: 18px;
  font-weight: 700;
  font-family: 'JetBrains Mono', monospace;
}

.card-value.primary {
  color: var(--primary);
}

.card-value.warning {
  color: var(--warning);
}

/* ============ Charts ============ */
.charts-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.chart-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--text);
}

.chart-canvas {
  width: 100%;
  height: 300px;
}

@media (max-width: 800px) {
  .charts-row {
    grid-template-columns: 1fr;
  }
}
</style>
