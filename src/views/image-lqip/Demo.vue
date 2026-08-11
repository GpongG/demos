<script setup lang="ts">
import { ref, reactive, computed, nextTick, watch } from 'vue'
import { useLqip, type LqipPhase } from '../../composables/useLqip'

// ============================================================
// 类型定义
// ============================================================

interface ImageItem {
  id: string
  label: string
  category: string
  thumbSrc: string
  fullSrc: string
}

interface LogEntry {
  id: string
  label: string
  time: string
  event: string
  phase: LqipPhase
}

// ============================================================
// 图片数据 — 4 种内容类型 × 3 张 = 12 张
// ============================================================

const categories = [
  { name: '风景', seed: 'lqip-landscape' },
  { name: '建筑', seed: 'lqip-architecture' },
  { name: '动物', seed: 'lqip-animal' },
  { name: '城市', seed: 'lqip-city' },
]

const imageItems: ImageItem[] = categories.flatMap((cat) =>
  Array.from({ length: 3 }, (_, i) => ({
    id: `${cat.name}-${i}`,
    label: `${cat.name} #${i + 1}`,
    category: cat.name,
    thumbSrc: `https://picsum.photos/seed/${cat.seed}-${i}/20/15`,
    fullSrc: `https://picsum.photos/seed/${cat.seed}-${i}/800/600`,
  })),
)

// ============================================================
// 每个图片实例化一个 composable
// ============================================================

/**
 * 原始实例数组（包含 Ref 对象），供 JS 逻辑使用
 * watch() 需要接收原始 Ref，而不是 reactive 解包后的值
 */
const rawInstances = imageItems.map((item) => ({
  item,
  ...useLqip({
    thumbSrc: item.thumbSrc,
    fullSrc: item.fullSrc,
  }),
}))

/**
 * reactive 包裹后的实例，供模板使用
 * reactive 会自动解包嵌套的 Ref，模板中无需 .value
 */
const lqipInstances = reactive(rawInstances)

// ============================================================
// 日志
// ============================================================

const logs = reactive<LogEntry[]>([])
const logContainer = ref<HTMLElement | null>(null)

function formatTime(): string {
  const d = new Date()
  return d.toLocaleTimeString('zh-CN', { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0')
}

function addLog(id: string, label: string, event: string, phase: LqipPhase) {
  logs.push({ id, label, time: formatTime(), event, phase })
  nextTick(() => {
    if (logContainer.value) {
      logContainer.value.scrollTop = logContainer.value.scrollHeight
    }
  })
}

// 监听每个图片的阶段变化（使用原始 Ref）
rawInstances.forEach(({ item, phase }) => {
  let prevPhase = phase.value
  watch(phase, (newPhase) => {
    if (newPhase === prevPhase) return
    const eventMap: Record<LqipPhase, string> = {
      'loading-thumb': '开始加载缩略图',
      'thumb-ready': '✅ 缩略图就绪',
      'loading-full': '📡 requestIdleCallback 调度原图',
      'full-ready': '✅ 高清图加载完成',
      'error': '❌ 加载失败',
    }
    addLog(item.id, item.label, eventMap[newPhase as LqipPhase] || newPhase, newPhase as LqipPhase)
    prevPhase = newPhase
  })
})

// ============================================================
// 统计
// ============================================================

const stats = computed(() => {
  const phases = rawInstances.map((i) => i.phase.value)
  return {
    total: phases.length,
    thumbReady: phases.filter((p) => p === 'thumb-ready' || p === 'loading-full' || p === 'full-ready').length,
    fullReady: phases.filter((p) => p === 'full-ready').length,
    errors: phases.filter((p) => p === 'error').length,
  }
})

// ============================================================
// 操作
// ============================================================

function resetAll() {
  logs.length = 0
  rawInstances.forEach((inst) => inst.retry())
}

function retryFailed() {
  rawInstances
    .filter((inst) => inst.phase.value === 'error')
    .forEach((inst) => inst.retry())
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// ============================================================
// 阶段标签映射
// ============================================================

const phaseLabel: Record<LqipPhase, string> = {
  'loading-thumb': '缩略图加载中...',
  'thumb-ready': '缩略图就绪，等待空闲',
  'loading-full': '原图加载中...',
  'full-ready': '高清图已就绪',
  'error': '加载失败',
}
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>低清占位图 (LQIP)</h1>
    </header>

    <!-- 统计状态栏 -->
    <div class="status-bar">
      <div class="status-item">
        <span class="status-label">缩略图就绪</span>
        <span class="status-value">{{ stats.thumbReady }} / {{ stats.total }}</span>
      </div>
      <div class="status-item">
        <span class="status-label">高清图完成</span>
        <span class="status-value">{{ stats.fullReady }} / {{ stats.total }}</span>
      </div>
      <div class="status-item" v-if="stats.errors > 0">
        <span class="status-label">失败</span>
        <span class="status-value status-value--error">{{ stats.errors }}</span>
      </div>
      <div class="progress-track">
        <div
          class="progress-fill"
          :style="{ width: `${(stats.fullReady / stats.total) * 100}%` }"
        />
      </div>
    </div>

    <!-- 说明 -->
    <p class="demo-intro">
      本 Demo 演示<strong>低清占位图（LQIP）</strong>方案。
      每张图片先加载 <strong>20×15px</strong> 的超小缩略图（≈1KB）快速展示模糊占位，
      再通过 <code>requestIdleCallback</code> 在浏览器空闲时调度加载高清原图（800×600），
      避免阻塞首屏渲染。加载完成后以 <strong>crossfade</strong> 动画从模糊切换为清晰。
    </p>

    <!-- 图片网格 -->
    <div class="image-grid">
      <div
        v-for="{ item, phase, thumbLoaded, fullLoaded, error, thumbSrc, fullSrc } in lqipInstances"
        :key="item.id"
        class="image-card"
        :class="`card--${phase}`"
      >
        <!-- 图片容器 -->
        <div class="image-wrapper">
          <!-- 缩略图（模糊） -->
          <img
            v-show="thumbLoaded"
            :src="thumbSrc"
            class="img-thumb"
            :class="{ 'img-crossfade': fullLoaded }"
            alt=""
          />
          <!-- 高清图 -->
          <img
            v-show="fullLoaded"
            :src="fullSrc"
            class="img-full"
            alt=""
          />
          <!-- 加载失败占位 -->
          <div v-if="phase === 'error'" class="img-error">
            <span>⚠️</span>
            <span>{{ error }}</span>
          </div>
          <!-- 骨架屏占位 -->
          <div v-if="!thumbLoaded && phase !== 'error'" class="img-placeholder" />
        </div>

        <!-- 信息栏 -->
        <div class="card-info">
          <span class="card-label">{{ item.label }}</span>
          <span class="card-badge" :class="`badge--${phase}`">
            {{ phaseLabel[phase as LqipPhase] }}
          </span>
        </div>
      </div>
    </div>

    <!-- 日志面板 -->
    <div class="log-section">
      <div class="log-header">
        <h3>加载时间线</h3>
        <span class="log-count">{{ logs.length }} 条记录</span>
      </div>
      <div ref="logContainer" class="log-list">
        <div v-if="logs.length === 0" class="log-empty">等待图片加载...</div>
        <div
          v-for="(log, i) in logs"
          :key="i"
          class="log-entry"
          :class="`log--${log.phase}`"
        >
          <span class="log-time">{{ log.time }}</span>
          <span class="log-label">{{ log.label }}</span>
          <span class="log-event">{{ log.event }}</span>
        </div>
      </div>
    </div>

    <!-- 控制栏 -->
    <div class="controls">
      <button class="btn btn-primary" @click="resetAll">
        🔄 重置全部
      </button>
      <button
        class="btn btn-secondary"
        :disabled="stats.errors === 0"
        @click="retryFailed"
      >
        🔁 重试失败 ({{ stats.errors }})
      </button>
      <button class="btn btn-outline" @click="scrollToTop">
        ↑ 回到顶部
      </button>
    </div>
  </div>
</template>

<style scoped>
/* ======================================== */
/* Demo Header                              */
/* ======================================== */
.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.demo-header h1 {
  font-size: 24px;
  font-weight: 700;
}

.back {
  font-size: 14px;
  color: var(--primary);
  text-decoration: none;
  flex-shrink: 0;
}

/* ======================================== */
/* 状态栏                                   */
/* ======================================== */
.status-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 20px;
  flex-wrap: wrap;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.status-label {
  color: var(--text-muted);
  font-size: 14px;
}

.status-value {
  font-weight: 700;
  font-size: 15px;
  font-variant-numeric: tabular-nums;
  color: var(--primary);
}

.status-value--error {
  color: var(--danger);
}

.progress-track {
  flex: 1;
  min-width: 120px;
  height: 6px;
  background: #2a2a2a;
  border-radius: 3px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--primary);
  border-radius: 3px;
  transition: width 0.4s ease;
}

/* ======================================== */
/* 说明文字                                 */
/* ======================================== */
.demo-intro {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1.7;
  margin-bottom: 28px;
  padding: 0 4px;
}

.demo-intro code {
  font-size: 13px;
  background: #2a2a2a;
  padding: 1px 6px;
  border-radius: 4px;
}

/* ======================================== */
/* 图片网格                                 */
/* ======================================== */
.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
  margin-bottom: 28px;
}

/* ======================================== */
/* 图片卡片                                 */
/* ======================================== */
.image-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  transition: border-color 0.3s;
}

.card--full-ready {
  border-color: var(--primary);
}

.card--error {
  border-color: var(--danger);
}

/* ======================================== */
/* 图片容器                                 */
/* ======================================== */
.image-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #1a1a1a;
}

.img-thumb,
.img-full {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.img-thumb {
  filter: blur(12px) brightness(1.05);
  transform: scale(1.05);
  transition: opacity 0.6s ease;
}

.img-thumb.img-crossfade {
  opacity: 0;
  pointer-events: none;
}

.img-full {
  opacity: 0;
  animation: fade-in 0.5s ease forwards;
}

@keyframes fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}

/* 骨架屏 */
.img-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(90deg, #2a2a2a 25%, #353535 50%, #2a2a2a 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s ease-in-out infinite;
}

@keyframes shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* 加载失败 */
.img-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  gap: 6px;
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
  padding: 16px;
}

.img-error span:first-child {
  font-size: 28px;
}

/* ======================================== */
/* 卡片信息栏                               */
/* ======================================== */
.card-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
}

.card-label {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.card-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 99px;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-muted);
}

.badge--loading-thumb {
  background: rgba(229, 192, 123, 0.15);
  color: var(--warning);
}

.badge--thumb-ready {
  background: rgba(97, 175, 239, 0.15);
  color: #61afef;
}

.badge--loading-full {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
}

.badge--full-ready {
  background: rgba(66, 184, 131, 0.2);
  color: var(--primary);
  font-weight: 700;
}

.badge--error {
  background: rgba(224, 108, 117, 0.15);
  color: var(--danger);
}

/* ======================================== */
/* 日志面板                                 */
/* ======================================== */
.log-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 20px;
  overflow: hidden;
}

.log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
}

.log-header h3 {
  font-size: 15px;
  font-weight: 600;
}

.log-count {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.log-list {
  max-height: 280px;
  overflow-y: auto;
  padding: 6px 0;
}

.log-empty {
  padding: 24px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

.log-entry {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 5px 18px;
  font-size: 12px;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  border-left: 3px solid transparent;
  transition: background 0.15s;
}

.log-entry:hover {
  background: rgba(255, 255, 255, 0.03);
}

.log-time {
  color: var(--text-muted);
  flex-shrink: 0;
  width: 88px;
}

.log-label {
  color: var(--text);
  width: 90px;
  flex-shrink: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.log-event {
  color: var(--text-muted);
  flex: 1;
}

/* 各阶段颜色 */
.log--thumb-ready {
  border-left-color: #61afef;
}

.log--loading-full {
  border-left-color: var(--warning);
}

.log--full-ready {
  border-left-color: var(--primary);
}

.log--error {
  border-left-color: var(--danger);
}

/* ======================================== */
/* 控制栏                                   */
/* ======================================== */
.controls {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 16px 0;
  justify-content: center;
}

.btn {
  padding: 8px 18px;
  border-radius: var(--radius);
  font-size: 13px;
  font-weight: 600;
  border: 1px solid transparent;
  transition: background 0.2s, opacity 0.2s;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text);
  border-color: var(--border);
}

.btn-secondary:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.12);
}

.btn-outline {
  background: transparent;
  color: var(--text-muted);
  border-color: var(--border);
}

.btn-outline:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text);
}

/* ======================================== */
/* 滚动条样式                               */
/* ======================================== */
.log-list::-webkit-scrollbar {
  width: 6px;
}

.log-list::-webkit-scrollbar-track {
  background: transparent;
}

.log-list::-webkit-scrollbar-thumb {
  background: #333;
  border-radius: 3px;
}
</style>
