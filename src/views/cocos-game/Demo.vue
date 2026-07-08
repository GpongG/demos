<script setup lang="ts">
/**
 * Cocos 游戏集成 — 演示页面
 *
 * 展示如何在 WebView/iframe 中嵌入 Cocos Creator HTML5 构建的游戏，
 * 包括加载流程、生命周期控制、以及宿主 ↔ 游戏之间的 postMessage 通信。
 */

import { ref, computed, onUnmounted } from 'vue'
import { useCocosGame, type GameEvent } from '../../composables/useCocosGame'

// ============================================================================
// 游戏宿主实例
// ============================================================================
const game = useCocosGame()
const iframeRef = ref<HTMLIFrameElement | null>(null)

// ============================================================================
// 阶段中文映射
// ============================================================================
const phaseLabel: Record<string, string> = {
  idle: '⏳ 未加载',
  loading: '📦 加载中',
  ready: '✅ 已就绪',
  playing: '🎮 游戏中',
  paused: '⏸ 已暂停',
  ended: '🏁 已通关',
}

const phaseColor: Record<string, string> = {
  idle: '#888',
  loading: '#e5c07b',
  ready: '#42b883',
  playing: '#42b883',
  paused: '#e5c07b',
  ended: '#61afef',
}

// ============================================================================
// 控制按钮状态
// ============================================================================
const canLoad = computed(() => game.phase.value === 'idle')
const canStart = computed(() => game.phase.value === 'ready')
const canPause = computed(() => game.phase.value === 'playing')
const canResume = computed(() => game.phase.value === 'paused')
const canReset = computed(() =>
  ['ready', 'playing', 'paused', 'ended'].includes(game.phase.value),
)

// ============================================================================
// 事件处理
// ============================================================================
const lastEvent = ref<GameEvent | null>(null)

// 注册游戏事件监听，自动清理
const unsubEvent = game.onEvent((event) => {
  lastEvent.value = event
})

onUnmounted(() => {
  unsubEvent()
  game.cleanup()
})

// ============================================================================
// 操作函数
// ============================================================================
function handleLoad() {
  game.load(iframeRef)
}

function handleStartPlaying() {
  game.startPlaying()
}

function handlePause() {
  game.pause()
}

function handleResume() {
  game.resume()
}

function handleReset() {
  game.reset()
}

// ============================================================================
// 集成步骤（静态数据）
// ============================================================================
const integrationSteps = [
  {
    step: 1,
    title: '构建 Cocos 游戏',
    desc: '在 Cocos Creator 中完成游戏开发后，点击"构建"选择 Web/Mobile 平台，导出 HTML5 构建产物。',
    code: '构建路径: build/web-mobile/',
  },
  {
    step: 2,
    title: '放置构建产物',
    desc: '将 Cocos 构建产物的 index.html、style.css、assets 等文件复制到项目的 public/ 目录下。',
    code: 'public/cocos-game/\n├── index.html\n├── style.css\n├── assets/...\n└── ...',
  },
  {
    step: 3,
    title: '嵌入 iframe',
    desc: '在宿主页面中使用 iframe 加载 Cocos 构建的 index.html，设置合适的尺寸和样式。',
    code: '<iframe ref="iframeRef" src="/cocos-game/index.html" />',
  },
  {
    step: 4,
    title: '通信对接',
    desc: '宿主通过 postMessage 发送指令（pause/resume/reset），游戏通过 postMessage 上报事件。',
    code: '// 宿主 → 游戏: iframe.contentWindow.postMessage({ source: "cocos-host", action: "pause" })\n// 游戏 → 宿主: window.parent.postMessage({ source: "cocos-game", type: "game-ready" })',
  },
]
</script>

<template>
  <div class="container demo">
    <!-- ======== 顶部导航 ======== -->
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>Cocos 游戏集成</h1>
    </header>

    <!-- ======== 状态栏 ======== -->
    <div class="status-bar">
      <div class="status-item">
        <span class="status-dot" :style="{ background: phaseColor[game.phase.value] || '#888' }" />
        <span :style="{ color: phaseColor[game.phase.value] || '#888', fontWeight: 600 }">
          {{ phaseLabel[game.phase.value] || '未知' }}
        </span>
      </div>
      <div class="status-item" v-if="game.phase.value !== 'idle'">
        ⏱ {{ game.formattedTime.value }}
      </div>
      <div class="status-item" v-if="['playing', 'paused', 'ended'].includes(game.phase.value)">
        🎯 {{ game.score.value }}
      </div>
    </div>

    <!-- ======== 游戏容器 ======== -->
    <div class="panel game-panel">
      <div class="game-wrapper" :class="{ 'game-loading': game.phase.value === 'loading' }">
        <!-- 加载覆盖层 -->
        <div v-if="game.phase.value === 'loading'" class="loading-overlay">
          <div class="loading-spinner" />
          <div class="loading-label">Cocos 引擎加载中...</div>
          <div class="loading-bar">
            <div class="loading-bar-fill" />
          </div>
        </div>

        <!-- iframe -->
        <iframe
          ref="iframeRef"
          class="game-iframe"
          title="Cocos 游戏"
          sandbox="allow-scripts allow-same-origin"
        />
      </div>

      <!-- 控制面板 -->
      <div class="control-bar">
        <button
          class="btn btn-primary"
          :disabled="!canLoad"
          @click="handleLoad"
        >
          📥 加载游戏
        </button>
        <button
          class="btn btn-success"
          :disabled="!canStart"
          @click="handleStartPlaying"
        >
          ▶ 开始游戏
        </button>
        <button
          class="btn btn-warning"
          :disabled="!canPause"
          @click="handlePause"
        >
          ⏸ 暂停
        </button>
        <button
          class="btn btn-ghost"
          :disabled="!canResume"
          @click="handleResume"
        >
          ▶ 恢复
        </button>
        <button
          class="btn btn-danger"
          :disabled="!canReset"
          @click="handleReset"
        >
          🔄 重置
        </button>
      </div>
    </div>

    <!-- ======== 游戏信息面板 ======== -->
    <div v-if="game.phase.value !== 'idle'" class="panel info-panel">
      <h3>📊 游戏数据</h3>
      <div class="info-grid">
        <div class="info-item">
          <span class="info-label">得分</span>
          <span class="info-value score-value">{{ game.score.value }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">翻牌次数</span>
          <span class="info-value">{{ game.moves.value }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">已配对</span>
          <span class="info-value">{{ game.matchedPairs.value }} / {{ game.totalPairs.value }}</span>
        </div>
        <div class="info-item">
          <span class="info-label">用时</span>
          <span class="info-value">{{ game.formattedTime.value }}</span>
        </div>
      </div>
    </div>

    <!-- ======== 通信日志 ======== -->
    <div class="panel log-panel">
      <div class="log-header">
        <h3>💬 通信日志</h3>
        <button
          class="btn btn-ghost btn-sm"
          @click="game.clearLogs()"
          :disabled="game.commLogs.value.length === 0"
        >
          清空
        </button>
      </div>
      <div class="log-list" v-if="game.commLogs.value.length > 0">
        <div
          v-for="(log, idx) in game.commLogs.value"
          :key="idx"
          class="log-item"
          :class="log.direction"
        >
          <span class="log-direction">{{ log.direction === 'send' ? '📤' : '📥' }}</span>
          <span class="log-msg">{{ log.message }}</span>
          <span class="log-time">{{ new Date(log.timestamp).toLocaleTimeString('zh-CN', { hour12: false }) }}</span>
        </div>
      </div>
      <div v-else class="log-empty">
        <p>暂无通信记录，点击"加载游戏"开始体验</p>
      </div>
    </div>

    <!-- ======== 集成指南 ======== -->
    <div class="panel guide-panel">
      <h3>📖 集成指南</h3>
      <p class="guide-intro">
        以下步骤展示如何将 Cocos Creator 构建的 HTML5 游戏集成到宿主 WebView 中。
        本 Demo 使用 <code>public/cocos-game/index.html</code> 模拟 Cocos 构建产物，
        实际项目中你需要替换为真实的 Cocos Creator 构建文件。
      </p>
      <div
        v-for="item in integrationSteps"
        :key="item.step"
        class="guide-step"
      >
        <div class="step-number">{{ item.step }}</div>
        <div class="step-content">
          <h4>{{ item.title }}</h4>
          <p>{{ item.desc }}</p>
          <pre class="step-code">{{ item.code }}</pre>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ====================================================================
   Status Bar
   ==================================================================== */
.status-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 16px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}

/* ====================================================================
   Game Panel
   ==================================================================== */
.game-panel {
  padding: 0;
  overflow: hidden;
}

.game-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #0d0d1a;
  overflow: hidden;
}

.game-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

/* ── 加载覆盖层 ── */
.loading-overlay {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  background: #0d0d1a;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(66, 184, 131, 0.2);
  border-top-color: #42b883;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-label {
  font-size: 14px;
  color: #42b883;
  font-weight: 500;
}

.loading-bar {
  width: 200px;
  height: 3px;
  background: #2a2a3e;
  border-radius: 2px;
  overflow: hidden;
}

.loading-bar-fill {
  height: 100%;
  width: 100%;
  background: linear-gradient(90deg, #42b883, #34d399);
  border-radius: 2px;
  animation: loading-progress 2s ease-in-out infinite;
}

@keyframes loading-progress {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(200%); }
}

/* ── 控制栏 ── */
.control-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--border);
}

/* ====================================================================
   Info Panel
   ==================================================================== */
.info-panel {
  margin-top: 16px;
}

.info-panel h3 {
  margin-bottom: 12px;
  font-size: 15px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.info-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: var(--radius);
}

.info-label {
  font-size: 12px;
  color: var(--text-muted);
}

.info-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.score-value {
  color: var(--primary);
}

/* ====================================================================
   Log Panel
   ==================================================================== */
.log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.log-header h3 {
  margin: 0;
  font-size: 15px;
}

.log-list {
  max-height: 240px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.log-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-family: 'SF Mono', 'Fira Code', monospace;
}

.log-item.send {
  background: rgba(66, 184, 131, 0.08);
}

.log-item.receive {
  background: rgba(97, 175, 239, 0.08);
}

.log-direction {
  flex-shrink: 0;
  width: 20px;
  text-align: center;
}

.log-msg {
  flex: 1;
  color: var(--text);
  word-break: break-all;
}

.log-time {
  flex-shrink: 0;
  color: var(--text-muted);
  font-size: 11px;
}

.log-empty {
  padding: 24px;
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
}

/* ====================================================================
   Guide Panel
   ==================================================================== */
.guide-panel {
  margin-top: 16px;
  margin-bottom: 48px;
}

.guide-panel h3 {
  margin-bottom: 8px;
  font-size: 15px;
}

.guide-intro {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1.7;
  margin-bottom: 20px;
}

.guide-intro code {
  background: rgba(255, 255, 255, 0.06);
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 13px;
  color: var(--primary);
}

.guide-step {
  display: flex;
  gap: 16px;
  padding: 16px 0;
  border-top: 1px solid var(--border);
}

.guide-step:first-of-type {
  border-top: none;
  padding-top: 0;
}

.step-number {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
}

.step-content {
  flex: 1;
  min-width: 0;
}

.step-content h4 {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 4px;
}

.step-content p {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.6;
  margin-bottom: 8px;
}

.step-code {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 10px 14px;
  font-size: 12px;
  font-family: 'SF Mono', 'Fira Code', monospace;
  line-height: 1.6;
  color: var(--text);
  overflow-x: auto;
  white-space: pre;
}

/* ====================================================================
   Button variants
   ==================================================================== */
.btn-success {
  background: #27ae60;
  color: #fff;
}

.btn-success:hover:not(:disabled) {
  background: #2ecc71;
}

.btn-warning {
  background: #d4a017;
  color: #fff;
}

.btn-warning:hover:not(:disabled) {
  background: #e6b422;
}

.btn-sm {
  padding: 4px 12px;
  font-size: 12px;
}

/* ====================================================================
   Responsive
   ==================================================================== */
@media (max-width: 600px) {
  .info-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .control-bar {
    flex-direction: column;
  }

  .control-bar .btn {
    width: 100%;
  }
}
</style>
