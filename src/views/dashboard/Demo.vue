<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch, nextTick } from 'vue'
import { useDashboard } from '../../composables/useDashboard'

const {
  timeRange,
  theme,
  fullscreenChart,
  chartTypes,
  initChart,
  switchTimeRange,
  switchTheme,
  toggleChartType,
  openFullscreen,
  closeFullscreen,
  refresh,
  initFullscreen,
  disposeAll,
} = useDashboard()

const chartCards = [
  { id: 'salesTrend', title: '📈 销售额趋势', supportsTypeSwitch: true },
  { id: 'categorySales', title: '📊 品类销售排行', supportsTypeSwitch: true },
  { id: 'marketShare', title: '🥧 市场份额', supportsTypeSwitch: false },
  { id: 'monthlyGrowth', title: '📉 月度增长趋势', supportsTypeSwitch: false },
  { id: 'userProfile', title: '🎯 用户画像', supportsTypeSwitch: false },
]

const fullscreenRef = ref<HTMLElement>()

onMounted(() => {
  for (const { id } of chartCards) {
    const el = document.getElementById('chart-' + id)
    if (el) initChart(id, el)
  }
})

onUnmounted(() => {
  disposeAll()
})

watch(fullscreenChart, async (id) => {
  if (id && fullscreenRef.value) {
    await nextTick()
    initFullscreen(id, fullscreenRef.value)
  }
})

function onTimeRangeClick(range: '7d' | '30d' | '90d') {
  if (timeRange.value !== range) {
    switchTimeRange(range)
  }
}

function onThemeToggle() {
  switchTheme()
}

function onRefresh() {
  refresh()
}

function onToggleType(id: string) {
  toggleChartType(id)
}

function onFullscreenClick(id: string) {
  openFullscreen(id)
}

function onCloseFullscreen() {
  closeFullscreen()
}
</script>

<template>
  <div class="dashboard" :class="theme">
    <div class="container">
      <header class="demo-header">
        <router-link to="/" class="back">← 返回</router-link>
        <h1>📊 数据看板 Dashboard</h1>
      </header>

      <!-- Controls -->
      <div class="controls">
        <div class="control-group">
          <span class="control-label">时间范围</span>
          <div class="btn-group">
            <button
              v-for="opt in ([
                { value: '7d', label: '近7天' },
                { value: '30d', label: '近30天' },
                { value: '90d', label: '近90天' },
              ] as const)"
              :key="opt.value"
              :class="['btn', { active: timeRange === opt.value }]"
              @click="onTimeRangeClick(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <div class="control-group">
          <button class="btn btn-icon" @click="onThemeToggle" :title="theme === 'dark' ? '切换亮色' : '切换暗色'">
            {{ theme === 'dark' ? '☀️' : '🌙' }}
          </button>
          <button class="btn btn-primary" @click="onRefresh">🔄 刷新数据</button>
        </div>
      </div>

      <!-- Chart Grid -->
      <div class="chart-grid">
        <div v-for="card in chartCards" :key="card.id" class="chart-card">
          <div class="chart-header">
            <h3>{{ card.title }}</h3>
            <div class="chart-actions">
              <button
                v-if="card.supportsTypeSwitch"
                class="btn-ghost btn-sm"
                @click="onToggleType(card.id)"
              >
                {{ chartTypes[card.id as keyof typeof chartTypes] === 'line' ? '📊 柱状图' : '📈 折线图' }}
              </button>
              <button class="btn-ghost btn-sm" @click="onFullscreenClick(card.id)">⛶ 全屏</button>
            </div>
          </div>
          <div :id="'chart-' + card.id" class="chart-container"></div>
        </div>
      </div>
    </div>

    <!-- Fullscreen Modal -->
    <Teleport to="body">
      <div v-if="fullscreenChart" class="modal-overlay" @click.self="onCloseFullscreen">
        <div class="modal-box modal-fullscreen">
          <div class="modal-header">
            <h2>{{ chartCards.find((c) => c.id === fullscreenChart)?.title }}</h2>
            <button class="btn-ghost btn-close" @click="onCloseFullscreen">✕</button>
          </div>
          <div ref="fullscreenRef" class="chart-container-fullscreen"></div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.demo-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 24px 0 20px;
}

.demo-header h1 {
  font-size: 24px;
  font-weight: 700;
}

.back {
  font-size: 14px;
  white-space: nowrap;
}

/* Controls */
.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 24px;
  padding: 12px 16px;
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
  white-space: nowrap;
}

.btn-group {
  display: flex;
  gap: 2px;
  background: var(--bg);
  padding: 2px;
  border-radius: 6px;
}

.btn-group .btn {
  padding: 5px 14px;
  font-size: 13px;
  background: transparent;
  color: var(--text-muted);
  border-radius: 5px;
  transition: background 0.2s, color 0.2s;
}

.btn-group .btn:hover {
  color: var(--text);
}

.btn-group .btn.active {
  background: var(--primary);
  color: #fff;
}

.btn {
  padding: 6px 16px;
  font-size: 13px;
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  transition: background 0.2s, border-color 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.btn:hover {
  border-color: var(--primary);
}

.btn-primary {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.btn-primary:hover {
  opacity: 0.9;
}

.btn-icon {
  width: 34px;
  justify-content: center;
  padding: 6px 0;
}

.btn-ghost {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-muted);
  padding: 4px 10px;
  font-size: 12px;
  border-radius: 6px;
  transition: color 0.2s, background 0.2s;
}

.btn-ghost:hover {
  color: var(--text);
  background: rgba(128, 128, 128, 0.1);
}

.btn-sm {
  padding: 3px 8px;
  font-size: 12px;
}

/* Chart Grid */
.chart-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 16px;
  padding-bottom: 48px;
}

.chart-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  transition: border-color 0.2s;
}

.chart-card:hover {
  border-color: var(--primary);
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.chart-header h3 {
  font-size: 15px;
  font-weight: 600;
}

.chart-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.chart-container {
  width: 100%;
  height: 280px;
}

/* Fullscreen Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  animation: fadeIn 0.2s ease;
}

.modal-fullscreen {
  width: 100%;
  height: 100%;
  max-width: 1200px;
  max-height: 90vh;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  display: flex;
  flex-direction: column;
  animation: scaleIn 0.2s ease;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.modal-header h2 {
  font-size: 18px;
  font-weight: 600;
}

.btn-close {
  font-size: 18px;
  padding: 4px 12px;
}

.chart-container-fullscreen {
  flex: 1;
  min-height: 0;
  padding: 16px;
}

/* Theme overrides */
.dashboard.light {
  --bg: #f5f5f5;
  --surface: #ffffff;
  --border: #e0e0e0;
  --text: #333333;
  --text-muted: #999999;
  --primary: #42b883;
}

.dashboard.light .btn-group {
  background: #e8e8e8;
}

.dashboard.light .modal-overlay {
  background: rgba(0, 0, 0, 0.4);
}

/* Animations */
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

/* Responsive */
@media (max-width: 860px) {
  .chart-grid {
    grid-template-columns: 1fr;
  }

  .controls {
    flex-direction: column;
    align-items: stretch;
  }

  .control-group {
    justify-content: center;
  }
}
</style>
