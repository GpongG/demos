<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useWheel2D } from '../../composables/useWheel2D'

const wheel = useWheel2D()
const canvasRef = ref<HTMLCanvasElement | null>(null)
const showResult = ref(false)
let cleanup: (() => void) | undefined

watch(
  () => wheel.spinning.value,
  (newVal, oldVal) => {
    if (oldVal === true && newVal === false && wheel.result.value) {
      showResult.value = true
    }
  },
)

function handleSpin() {
  wheel.spin()
}

function handleContinue() {
  showResult.value = false
  wheel.reset()
}

function formatTime(d: Date) {
  return d.toLocaleTimeString('zh-CN', { hour12: false })
}

onMounted(() => {
  if (canvasRef.value) {
    cleanup = wheel.init(canvasRef.value)
  }
})

onUnmounted(() => {
  wheel.dispose()
  cleanup?.()
})
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>2D 转盘抽奖</h1>
    </header>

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

    <!-- Delay slider -->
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

    <div class="panels">
      <div class="panel scene-panel">
        <div class="canvas-wrapper">
          <canvas ref="canvasRef" class="wheel-canvas" />
        </div>
        <!-- Spinning overlay hint -->
        <div
          v-if="wheel.waitingForServer.value"
          class="waiting-hint"
        >
          <span class="hint-dot" />
          等待服务器抽奖结果...
        </div>
      </div>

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

    <!-- Result modal -->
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

/* Delay slider */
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

.scene-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 560px;
  gap: 12px;
}

.canvas-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
}

.wheel-canvas {
  display: block;
  border-radius: var(--radius);
}

.waiting-hint {
  position: absolute;
  bottom: -32px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--warning);
  white-space: nowrap;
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
  from { opacity: 0; transform: translateX(-50%) translateY(4px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}

/* History panel */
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

/* Result modal */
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
  color: var(--primary);
  margin-bottom: 24px;
}

.modal-btn {
  width: 100%;
  justify-content: center;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from { transform: scale(0.85); }
  to { transform: scale(1); }
}
</style>
