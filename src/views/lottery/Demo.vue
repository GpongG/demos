<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useLotteryWheel } from '../../composables/useLotteryWheel'

const wheel = useLotteryWheel()
const canvasRef = ref<HTMLElement | null>(null)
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
      <h1>3D 转盘抽奖</h1>
    </header>

    <div class="status-bar">
      <div class="status-dot" :class="{ active: !wheel.spinning.value }" />
      <span :style="{ fontWeight: 600 }">
        {{ wheel.spinning.value ? '旋转中...' : '准备就绪' }}
      </span>
      <span class="stat-badge">已抽 {{ wheel.playCount.value }} 次</span>
      <span
        v-if="wheel.history.value.length > 0"
        class="stat-badge highlight"
      >
        最新: {{ wheel.history.value[0].prize }}
      </span>
    </div>

    <div class="controls">
      <button
        class="btn btn-primary"
        :disabled="wheel.spinning.value"
        @click="handleSpin"
      >
        {{ wheel.spinning.value ? '旋转中...' : '🎯 抽奖' }}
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
        <div ref="canvasRef" class="canvas-container" />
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
  margin-bottom: 16px;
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

.canvas-container {
  width: 100%;
  aspect-ratio: 1;
  max-height: 480px;
  border-radius: var(--radius);
  overflow: hidden;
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
  font-size: 11px;
  min-width: 28px;
}

.event-time {
  color: var(--text-muted);
  font-size: 11px;
  min-width: 72px;
}

.event-prize {
  color: var(--text);
  font-weight: 500;
}

/* Result modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 40px 48px;
  text-align: center;
  min-width: 320px;
  animation: modalIn 0.3s ease-out;
}

@keyframes modalIn {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.modal-prize-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.modal-box h2 {
  font-size: 22px;
  margin-bottom: 8px;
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
