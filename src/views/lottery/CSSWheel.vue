<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import { useCSSWheel, PRIZES, COLORS, SEGMENTS, ARC } from '../../composables/useCSSWheel'

const wheel = useCSSWheel()
const showResult = ref(false)
const containerRef = ref<HTMLElement | null>(null)
const wheelSize = ref(400) // px, updated on mount/resize

// ── 生成 conic-gradient ──
const wheelGradient = computed(() => {
  const stops = COLORS.map((c, i) => {
    const start = i * ARC
    const end = (i + 1) * ARC
    return `${c} ${start}deg ${end}deg`
  }).join(', ')
  return `conic-gradient(from 0deg, ${stops})`
})

// ── 扇区标签样式 ──
const labelStyles = computed(() => {
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const angle = (i + 0.5) * ARC
    return { transform: `rotate(${angle}deg)` }
  })
})

const labelInnerStyles = computed(() => {
  const labelRadius = wheelSize.value * 0.34 // ~68% of wheel radius
  return Array.from({ length: SEGMENTS }, () => ({
    transform: `translateY(-${labelRadius}px)`,
  }))
})

// ── 装饰圆点 ──
const DOT_COUNT = 32
const dots = Array.from({ length: DOT_COUNT }, (_, i) => ({
  angle: (i / DOT_COUNT) * 360,
  color: i % 2 === 0 ? '#ffffff' : COLORS[i % COLORS.length],
}))

// ── 尺寸自适应 ──
function updateSize() {
  if (!containerRef.value) return
  const parent = containerRef.value.parentElement
  if (!parent) return
  const w = parent.clientWidth
  const size = Math.min(Math.max(w - 40, 280), 560)
  wheelSize.value = size
}

let resizeObs: ResizeObserver | null = null

onMounted(() => {
  updateSize()
  resizeObs = new ResizeObserver(updateSize)
  if (containerRef.value?.parentElement) {
    resizeObs.observe(containerRef.value.parentElement)
  }
})

onUnmounted(() => {
  resizeObs?.disconnect()
  wheel.dispose()
})

// ── 结果弹窗 ──
watch(
  () => wheel.spinning.value,
  (newVal, oldVal) => {
    if (oldVal === true && newVal === false && wheel.result.value) {
      showResult.value = true
    }
  },
)

function handleSpin() {
  showResult.value = false
  wheel.spin()
}

function handleContinue() {
  showResult.value = false
  wheel.reset()
}

function formatTime(d: Date) {
  return d.toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>纯 CSS 转盘抽奖</h1>
    </header>

    <!-- 状态栏 -->
    <div class="status-bar">
      <div
        class="status-dot"
        :class="{
          active: !wheel.spinning.value,
          waiting: wheel.waitingForServer.value,
        }"
      />
      <span :style="{ fontWeight: 600 }">
        <template v-if="wheel.waitingForServer.value">等待服务器响应...</template>
        <template v-else-if="wheel.spinning.value">减速中...</template>
        <template v-else>准备就绪</template>
      </span>
      <span class="stat-badge">已抽 {{ wheel.playCount.value }} 次</span>
      <span
        v-if="wheel.history.value.length > 0"
        class="stat-badge highlight"
      >
        最新: {{ wheel.history.value[0].prize }}
      </span>
    </div>

    <!-- 延迟滑块 -->
    <div class="delay-control">
      <label>
        模拟服务器延迟:
        <strong>{{ wheel.serverDelay.value }}ms</strong>
      </label>
      <input
        v-model.number="wheel.serverDelay.value"
        type="range"
        min="500"
        max="8000"
        step="100"
        :disabled="wheel.spinning.value"
      />
      <div class="delay-labels">
        <span>500ms</span>
        <span>8s</span>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="controls">
      <button
        class="btn btn-primary"
        :disabled="wheel.spinning.value"
        @click="handleSpin"
      >
        <template v-if="wheel.waitingForServer.value">
          <span class="spin-pulse">⟳</span> 请求中...
        </template>
        <template v-else-if="wheel.spinning.value">减速中...</template>
        <template v-else>🎯 抽奖</template>
      </button>
      <button
        class="btn btn-ghost"
        :disabled="wheel.spinning.value"
        @click="wheel.reset()"
      >
        重置
      </button>
    </div>

    <!-- 主面板 -->
    <div class="panels">
      <div class="panel scene-panel">
        <div ref="containerRef" class="wheel-container">
          <!-- 转盘本体 -->
          <div
            class="wheel"
            :style="{
              width: wheelSize + 'px',
              height: wheelSize + 'px',
              background: wheelGradient,
              transform: `rotate(${wheel.angle.value}deg)`,
            }"
          >
            <!-- 扇区文字标签 -->
            <div
              v-for="(_, i) in labelStyles"
              :key="'label-' + i"
              class="sector-label"
              :style="labelStyles[i]"
            >
              <span class="label-text" :style="labelInnerStyles[i]">
                {{ PRIZES[i] }}
              </span>
            </div>
          </div>

          <!-- 装饰外环 -->
          <div
            class="outer-ring"
            :style="{ width: wheelSize + 18 + 'px', height: wheelSize + 18 + 'px' }"
          >
            <div
              v-for="(d, i) in dots"
              :key="'dot-' + i"
              class="deco-dot"
              :style="{
                transform: `rotate(${d.angle}deg) translateY(-${(wheelSize + 18) / 2 - 4}px)`,
                background: d.color,
              }"
            />
          </div>

          <!-- 指针 -->
          <div class="pointer" :style="{ left: wheelSize / 2 + 'px' }">
            <svg width="28" height="36" viewBox="0 0 28 36">
              <defs>
                <filter id="pshadow">
                  <feDropShadow dx="0" dy="2" stdDeviation="3" flood-opacity="0.4" />
                </filter>
              </defs>
              <polygon
                points="14,2 2,34 26,34"
                fill="#e06c75"
                filter="url(#pshadow)"
              />
              <circle cx="14" cy="10" r="5" fill="#ffffff" />
            </svg>
          </div>
        </div>

        <!-- 等待脉冲光环 -->
        <div
          v-if="wheel.waitingForServer.value"
          class="waiting-glow"
          :style="{
            width: wheelSize + 36 + 'px',
            height: wheelSize + 36 + 'px',
          }"
        />

        <!-- 等待提示 -->
        <div
          v-if="wheel.waitingForServer.value"
          class="waiting-hint"
        >
          <span class="hint-dot" />
          等待服务器抽奖结果...
        </div>
      </div>

      <!-- 历史记录 -->
      <div class="panel history-panel">
        <h3>抽奖记录</h3>
        <div class="events">
          <div
            v-if="wheel.history.value.length === 0"
            class="empty"
          >
            暂无记录，点击「抽奖」试试手气！
          </div>
          <div
            v-for="(rec, i) in wheel.history.value"
            :key="rec.id"
            class="event-item"
          >
            <span class="event-num">#{{ wheel.history.value.length - i }}</span>
            <span class="event-time">{{ formatTime(rec.time) }}</span>
            <span class="event-prize">{{ rec.prize }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 结果弹窗 -->
    <Teleport to="body">
      <div v-if="showResult" class="modal-overlay" @click.self="handleContinue">
        <div class="modal-box">
          <div class="modal-prize-icon">🎉</div>
          <h2>恭喜中奖！</h2>
          <p class="modal-prize">
            {{ wheel.result.value }}
          </p>
          <button class="btn btn-primary modal-btn" @click="handleContinue">
            继续抽奖
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 24px 0;
}

.demo-header h1 {
  font-size: 24px;
}

.back {
  color: var(--text-muted);
  font-size: 14px;
  transition: color 0.2s;
}

.back:hover {
  color: var(--primary);
}

/* ── Status bar ── */
.status-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 12px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--danger);
  transition: background 0.3s;
}

.status-dot.active {
  background: var(--primary);
}

.status-dot.waiting {
  background: var(--warning);
  animation: pulse-dot 0.8s ease-in-out infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.stat-badge {
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  background: var(--border);
  color: var(--text-muted);
}

.stat-badge.highlight {
  background: var(--primary-dim);
  color: var(--primary);
}

/* ── Delay slider ── */
.delay-control {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 12px;
}

.delay-control label {
  font-size: 13px;
  color: var(--text-muted);
}

.delay-control strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.delay-control input[type='range'] {
  width: 100%;
  height: 6px;
  -webkit-appearance: none;
  appearance: none;
  background: var(--border);
  border-radius: 3px;
  outline: none;
  cursor: pointer;
}

.delay-control input[type='range']::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--primary);
  border: 2px solid var(--surface);
  cursor: pointer;
  transition: background 0.2s;
}

.delay-control input[type='range']:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.delay-labels {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
}

/* ── Buttons ── */
.controls {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  border: 1px solid transparent;
  border-radius: var(--radius);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s, border-color 0.2s, opacity 0.2s;
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #fff;
}

.btn-primary:hover:not(:disabled) {
  background: #3aa876;
}

.btn-ghost {
  background: transparent;
  border-color: var(--border);
  color: var(--text);
}

.btn-ghost:hover:not(:disabled) {
  border-color: var(--text-muted);
}

.spin-pulse {
  display: inline-block;
  animation: spin-revolve 1s linear infinite;
}

@keyframes spin-revolve {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* ── Layout panels ── */
.panels {
  display: grid;
  grid-template-columns: 1fr 300px;
  gap: 16px;
}

@media (max-width: 720px) {
  .panels {
    grid-template-columns: 1fr;
  }
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.panel h3 {
  font-size: 14px;
  color: var(--text-muted);
  margin-bottom: 12px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* ── Scene panel ── */
.scene-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 560px;
  gap: 12px;
  position: relative;
}

/* ── Wheel container ── */
.wheel-container {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* ── Wheel ── */
.wheel {
  position: relative;
  border-radius: 50%;
  flex-shrink: 0;
  /* 旋转不应用 transition——由 JS RAF 驱动 */
  will-change: transform;
  z-index: 1;
}

.wheel::before {
  content: '';
  position: absolute;
  inset: -9px;
  border-radius: 50%;
  border: 4px solid rgba(255, 255, 255, 0.9);
  pointer-events: none;
}

/* ── Sector labels ── */
.sector-label {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  z-index: 2;
  pointer-events: none;
}

.label-text {
  display: block;
  position: absolute;
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
  white-space: nowrap;
  transform-origin: center center;
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
  letter-spacing: 0.5px;
}

/* ── Outer ring ── */
.outer-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 4px solid rgba(255, 255, 255, 0.9);
  box-sizing: border-box;
  pointer-events: none;
  z-index: 3;
}

/* ── Decorative dots ── */
.deco-dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-top: -3px;
  margin-left: -3px;
  transform-origin: 0 0;
}

/* ── Pointer ── */
.pointer {
  position: absolute;
  top: -4px;
  transform: translateX(-50%);
  z-index: 10;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3));
}

/* ── Center hub ── */
.wheel-container::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 48px;
  height: 48px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(circle at 40% 35%, #ffffff, #e0e0e0);
  border: 3px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  z-index: 5;
  pointer-events: none;
}

/* ── Waiting glow ring ── */
.waiting-glow {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 4px solid var(--primary);
  opacity: 0;
  animation: glow-pulse 1.2s ease-in-out infinite;
  pointer-events: none;
  z-index: 0;
  box-sizing: border-box;
}

@keyframes glow-pulse {
  0%, 100% {
    opacity: 0.15;
    transform: translate(-50%, -50%) scale(1);
  }
  50% {
    opacity: 0.5;
    transform: translate(-50%, -50%) scale(1.04);
  }
}

/* ── Waiting hint ── */
.waiting-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--warning);
  animation: fade-in 0.3s ease-out;
}

.hint-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--warning);
  animation: pulse-dot 0.8s ease-in-out infinite;
}

@keyframes fade-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* ── History panel ── */
.history-panel {
  max-height: 520px;
  overflow-y: auto;
}

.events {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.empty {
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
  padding: 32px 0;
}

.event-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  font-size: 13px;
}

.event-num {
  color: var(--text-muted);
  min-width: 28px;
}

.event-time {
  color: var(--text-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.event-prize {
  margin-left: auto;
  font-weight: 500;
}

/* ── Result modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.6);
  z-index: 1000;
}

.modal-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 40px;
  text-align: center;
  min-width: 280px;
  animation: fadeIn 0.25s ease-out, scaleIn 0.3s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from { transform: scale(0.85); }
  to { transform: scale(1); }
}

.modal-prize-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.modal-box h2 {
  font-size: 22px;
  margin-bottom: 12px;
}

.modal-prize {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 24px;
}

.modal-btn {
  font-size: 16px;
  padding: 12px 32px;
}
</style>
