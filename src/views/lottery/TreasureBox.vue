<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { useTreasureBox } from '../../composables/useTreasureBox'

const box = useTreasureBox()
const canvasRef = ref<HTMLElement | null>(null)
const showResult = ref(false)
let cleanup: (() => void) | undefined

watch(
  () => box.opening.value,
  (newVal, oldVal) => {
    if (oldVal === true && newVal === false && box.result.value) {
      showResult.value = true
    }
  },
)

function handleOpen() {
  box.open()
}

function handleContinue() {
  showResult.value = false
  box.close()
  box.reset()
}

function formatTime(d: Date) {
  return d.toLocaleTimeString('zh-CN', { hour12: false })
}

onMounted(() => {
  if (canvasRef.value) {
    cleanup = box.init(canvasRef.value)
  }
})

onUnmounted(() => {
  box.dispose()
  cleanup?.()
})
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>3D 开宝箱</h1>
    </header>

    <div class="status-bar">
      <div class="status-dot" :class="{ active: !box.opening.value }" />
      <span :style="{ fontWeight: 600 }">
        {{ box.opening.value ? '开箱中...' : '准备就绪' }}
      </span>
      <span class="stat-badge">已开 {{ box.playCount.value }} 次</span>
      <span
        v-if="box.history.value.length > 0"
        class="stat-badge highlight"
      >
        最新: {{ box.history.value[0].prize }}
      </span>
    </div>

    <div class="controls">
      <button
        class="btn btn-primary"
        :disabled="box.opening.value"
        @click="handleOpen"
      >
        {{ box.opening.value ? '开箱中...' : '🔑 开宝箱' }}
      </button>
      <button
        class="btn btn-ghost"
        :disabled="box.opening.value"
        @click="box.reset()"
      >
        重置
      </button>
    </div>

    <div class="panels">
      <div class="panel scene-panel">
        <div ref="canvasRef" class="canvas-container" />
      </div>

      <div class="panel history-panel">
        <h3>开箱记录</h3>
        <div class="events">
          <div
            v-if="box.history.value.length === 0"
            class="empty"
          >
            暂无记录，点击「开宝箱」试试手气！
          </div>
          <div
            v-for="(rec, i) in box.history.value"
            :key="rec.id"
            class="event-item"
          >
            <span class="event-num">#{{ box.history.value.length - i }}</span>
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
          <h2>恭喜获得</h2>
          <p class="modal-prize">
            {{ box.result.value }}
          </p>
          <button class="btn btn-primary modal-btn" @click="handleContinue">
            继续开箱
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
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  background: var(--primary-hover);
}

.btn-ghost {
  background: transparent;
  color: var(--text-muted);
  border-color: var(--border);
}

.btn-ghost:hover:not(:disabled) {
  color: var(--text);
  border-color: var(--text-muted);
}

.panels {
  display: flex;
  gap: 16px;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.scene-panel {
  flex: 1;
  min-height: 400px;
  overflow: hidden;
}

.canvas-container {
  width: 100%;
  height: 100%;
  min-height: 400px;
}

.canvas-container :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

.history-panel {
  width: 280px;
  padding: 16px;
  display: flex;
  flex-direction: column;
}

.history-panel h3 {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.events {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.empty {
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
  padding: 32px 0;
  line-height: 1.6;
}

.event-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  font-size: 13px;
  background: rgba(255, 255, 255, 0.03);
}

.event-num {
  color: var(--text-muted);
  font-size: 11px;
  min-width: 28px;
}

.event-time {
  color: var(--text-muted);
  font-size: 11px;
  min-width: 64px;
}

.event-prize {
  font-weight: 500;
}

/* Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.25s;
}

.modal-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 40px 48px;
  text-align: center;
  animation: scaleIn 0.3s ease-out;
  min-width: 320px;
}

.modal-prize-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.modal-box h2 {
  font-size: 20px;
  margin-bottom: 8px;
}

.modal-prize {
  font-size: 28px;
  font-weight: 700;
  margin: 16px 0;
  color: var(--primary);
}

.modal-btn {
  margin-top: 8px;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.85);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (max-width: 720px) {
  .panels {
    flex-direction: column;
  }

  .history-panel {
    width: 100%;
  }
}
</style>
