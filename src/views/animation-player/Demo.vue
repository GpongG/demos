<script setup lang="ts">
/**
 * SVGA & VAP 动效播放 — 演示页面
 *
 * 对比展示两种主流动效格式的播放能力：
 *   SVGA — YY 直播出品，Canvas 渲染，矢量动效
 *   VAP  — 腾讯企鹅电竞出品，WebGL 渲染，视频动效（支持透明通道）
 *
 * 浏览器环境下均可正常演示，提供加载、播放、暂停、停止等控制。
 */

import { ref, onMounted, onUnmounted } from 'vue'
import { createSVGAPlayer, createVAPPlayer, type AnimationPlayerControls } from '../../composables/useAnimationPlayer'

// ============================================================================
// 预设示例地址
// ============================================================================

const SVGA_SAMPLES = [
  { label: '天使 (angel)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/angel.svga' },
  { label: '爱心 (TwitterHeart)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/TwitterHeart.svga' },
  { label: '声波 (soundwave)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/soundwave.svga' },
  { label: '龙 (dragon)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/dragon.svga' },
  { label: '加载 (loading)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/loading.svga' },
  { label: '国王 (kingset)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/kingset.svga' },
  { label: '故事 (story)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/story.svga' },
  { label: '考拉 (kaola)', url: 'https://raw.githubusercontent.com/svga/SVGAPlayer-Web-Lite/master/__test__/svga/kaola.svga' },
]

const VAP_SAMPLES = [
  { label: '腾讯 VAP Demo', url: 'https://raw.githubusercontent.com/Tencent/vap/master/web/demo/src/components/demo.mp4', config: 'https://raw.githubusercontent.com/Tencent/vap/master/web/demo/src/components/demo.json' },
  { label: 'VAPX 融合特效', url: 'https://raw.githubusercontent.com/Tencent/vap/master/Android/PlayerProj/app/src/main/assets/vapx.mp4' },
  { label: '遮罩特效', url: 'https://raw.githubusercontent.com/Tencent/vap/master/Android/PlayerProj/app/src/main/assets/mask_trunk_demo.mp4' },
  { label: '模糊遮罩', url: 'https://raw.githubusercontent.com/Tencent/vap/master/Android/PlayerProj/app/src/main/assets/mask_blur_demo.mp4' },
]

// ============================================================================
// 播放器实例
// ============================================================================

const svgaCanvas = ref<HTMLCanvasElement | null>(null)
const vapContainer = ref<HTMLDivElement | null>(null)

let svgaPlayer: AnimationPlayerControls | null = null
let vapPlayer: AnimationPlayerControls | null = null

// ============================================================================
// SVGA 状态
// ============================================================================

const svgaUrl = ref(SVGA_SAMPLES[0].url)
const svgaStatus = ref<'idle' | 'loading' | 'playing' | 'paused' | 'stopped' | 'ended' | 'error'>('idle')
const svgaProgress = ref(0)
const svgaError = ref('')
const svgaEvents = ref<{ type: string; time: Date }[]>([])

const svgaStatusText: Record<string, string> = {
  idle: '就绪',
  loading: '加载中…',
  playing: '播放中',
  paused: '已暂停',
  stopped: '已停止',
  ended: '播放结束',
  error: '出错了',
}

const svgaStatusColor: Record<string, string> = {
  idle: '#888',
  loading: '#e5c07b',
  playing: '#42b883',
  paused: '#e5c07b',
  stopped: '#888',
  ended: '#888',
  error: '#e06c75',
}

// ============================================================================
// VAP 状态
// ============================================================================

const vapUrl = ref(VAP_SAMPLES[0].url)
const vapConfigUrl = ref(VAP_SAMPLES[0].config || '')
const vapStatus = ref<'idle' | 'loading' | 'playing' | 'paused' | 'stopped' | 'ended' | 'error'>('idle')
const vapProgress = ref(0)
const vapError = ref('')
const vapEvents = ref<{ type: string; time: Date }[]>([])

const vapStatusText: Record<string, string> = {
  idle: '就绪',
  loading: '加载中…',
  playing: '播放中',
  paused: '已暂停',
  stopped: '已停止',
  ended: '播放结束',
  error: '出错了',
}

const vapStatusColor: Record<string, string> = {
  idle: '#888',
  loading: '#e5c07b',
  playing: '#42b883',
  paused: '#e5c07b',
  stopped: '#888',
  ended: '#888',
  error: '#e06c75',
}

// ============================================================================
// 初始化播放器
// ============================================================================

onMounted(() => {
  // SVGA — 传入 canvas 元素
  if (svgaCanvas.value) {
    svgaPlayer = createSVGAPlayer(svgaCanvas.value)
    // 同步响应式状态
    syncSVGAState()
  }

  // VAP — 传入容器 div
  if (vapContainer.value) {
    vapPlayer = createVAPPlayer(vapContainer.value)
    syncVAPState()
  }
})

onUnmounted(() => {
  svgaPlayer?.destroy()
  vapPlayer?.destroy()
})

function syncSVGAState() {
  if (!svgaPlayer) return
  svgaStatus.value = svgaPlayer.status.value
  svgaProgress.value = svgaPlayer.progress.value
  svgaError.value = svgaPlayer.error.value
  svgaEvents.value = svgaPlayer.events.value
}

function syncVAPState() {
  if (!vapPlayer) return
  vapStatus.value = vapPlayer.status.value
  vapProgress.value = vapPlayer.progress.value
  vapError.value = vapPlayer.error.value
  vapEvents.value = vapPlayer.events.value
}

// ============================================================================
// SVGA 控制
// ============================================================================

async function loadSVGA() {
  if (!svgaPlayer) return
  try {
    await svgaPlayer.load(svgaUrl.value)
  } catch {
    // error already set in composable
  }
  syncSVGAState()
}

function playSVGA() {
  svgaPlayer?.start()
  syncSVGAState()
}

function pauseSVGA() {
  svgaPlayer?.pause()
  syncSVGAState()
}

function stopSVGA() {
  svgaPlayer?.stop()
  syncSVGAState()
}

function clearSVGAEvents() {
  svgaPlayer?.clearEvents()
  syncSVGAState()
}

function selectSVGASample(sample: { label: string; url: string }) {
  svgaUrl.value = sample.url
}

// ============================================================================
// VAP 控制
// ============================================================================

async function loadVAP() {
  if (!vapPlayer) return
  try {
    await vapPlayer.load(vapUrl.value, vapConfigUrl.value || undefined)
  } catch {
    // error already set in composable
  }
  syncVAPState()
}

function playVAP() {
  vapPlayer?.start()
  syncVAPState()
}

function pauseVAP() {
  vapPlayer?.pause()
  syncVAPState()
}

function stopVAP() {
  vapPlayer?.stop()
  syncVAPState()
}

function clearVAPEvents() {
  vapPlayer?.clearEvents()
  syncVAPState()
}

function selectVAPSample(sample: { label: string; url: string; config?: string }) {
  vapUrl.value = sample.url
  vapConfigUrl.value = sample.config || ''
}

// ============================================================================
// 时间格式化
// ============================================================================

function formatTime(date: Date) {
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>SVGA &amp; VAP 动效播放</h1>
    </header>

    <p class="desc">
      对比展示两种主流动效格式：<strong>SVGA</strong>（YY 直播，Canvas 渲染）与
      <strong>VAP</strong>（腾讯企鹅电竞，WebGL 视频渲染，支持透明通道）。
    </p>

    <!-- ============================================================ -->
    <!-- 双面板布局                                                    -->
    <!-- ============================================================ -->
    <div class="panels">
      <!-- ==================== SVGA 面板 ==================== -->
      <div class="panel">
        <div class="panel-header">
          <h2>SVGA <span class="tag canvas">Canvas</span></h2>
        </div>

        <!-- 预设快捷选择 -->
        <div class="samples">
          <span class="sample-label">预设：</span>
          <button
            v-for="s in SVGA_SAMPLES"
            :key="s.url"
            class="sample-btn"
            :class="{ active: svgaUrl === s.url }"
            @click="selectSVGASample(s)"
          >
            {{ s.label }}
          </button>
        </div>

        <!-- URL 输入 -->
        <div class="url-row">
          <input v-model="svgaUrl" placeholder="输入 .svga 文件地址" />
          <button class="btn btn-primary" :disabled="svgaStatus === 'loading'" @click="loadSVGA">
            加载
          </button>
        </div>

        <!-- 状态 -->
        <div class="status-bar">
          <span class="status-dot" :style="{ background: svgaStatusColor[svgaStatus] }" />
          <span :style="{ color: svgaStatusColor[svgaStatus], fontWeight: 600 }">
            {{ svgaStatusText[svgaStatus] }}
          </span>
          <span v-if="svgaProgress > 0" class="progress">
            {{ (svgaProgress * 100).toFixed(0) }}%
          </span>
          <span v-if="svgaError" class="error-text">{{ svgaError }}</span>
        </div>

        <!-- 控制按钮 -->
        <div class="controls">
          <button class="btn btn-primary" :disabled="svgaStatus !== 'idle' && svgaStatus !== 'paused' && svgaStatus !== 'stopped' && svgaStatus !== 'ended'" @click="playSVGA">
            ▶ 播放
          </button>
          <button class="btn btn-ghost" :disabled="svgaStatus !== 'playing'" @click="pauseSVGA">
            ⏸ 暂停
          </button>
          <button class="btn btn-ghost" :disabled="svgaStatus === 'idle'" @click="stopSVGA">
            ⏹ 停止
          </button>
        </div>

        <!-- Canvas 渲染区 -->
        <div class="canvas-wrapper">
          <canvas ref="svgaCanvas" width="375" height="375" />
          <div v-if="svgaStatus === 'loading'" class="loading-overlay">
            <div class="spinner" />
            <span>加载中...</span>
          </div>
        </div>

        <!-- 事件日志 -->
        <div class="log-section">
          <div class="log-header">
            <h4>事件日志</h4>
            <button class="btn btn-ghost btn-sm" @click="clearSVGAEvents">清空</button>
          </div>
          <div class="events">
            <div v-if="svgaEvents.length === 0" class="empty">暂无事件</div>
            <div v-for="(ev, i) in svgaEvents" :key="i" class="event-item">
              <span class="event-time">{{ formatTime(ev.time) }}</span>
              <span class="event-type">{{ ev.type }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- ==================== VAP 面板 ==================== -->
      <div class="panel">
        <div class="panel-header">
          <h2>VAP <span class="tag webgl">WebGL</span></h2>
        </div>

        <!-- 预设快捷选择 -->
        <div class="samples">
          <span class="sample-label">预设：</span>
          <button
            v-for="s in VAP_SAMPLES"
            :key="s.url"
            class="sample-btn"
            :class="{ active: vapUrl === s.url }"
            @click="selectVAPSample(s)"
          >
            {{ s.label }}
          </button>
        </div>

        <!-- URL 输入 -->
        <div class="url-row">
          <input v-model="vapUrl" placeholder="输入 .mp4 文件地址" />
          <button class="btn btn-primary" :disabled="vapStatus === 'loading'" @click="loadVAP">
            加载
          </button>
        </div>
        <div class="url-row config-row">
          <input v-model="vapConfigUrl" placeholder="输入 config json 地址（可选）" />
        </div>

        <!-- 状态 -->
        <div class="status-bar">
          <span class="status-dot" :style="{ background: vapStatusColor[vapStatus] }" />
          <span :style="{ color: vapStatusColor[vapStatus], fontWeight: 600 }">
            {{ vapStatusText[vapStatus] }}
          </span>
          <span v-if="vapProgress > 0" class="progress">
            {{ (vapProgress * 100).toFixed(0) }}%
          </span>
          <span v-if="vapError" class="error-text">{{ vapError }}</span>
        </div>

        <!-- 控制按钮 -->
        <div class="controls">
          <button class="btn btn-primary" :disabled="vapStatus !== 'idle' && vapStatus !== 'paused' && vapStatus !== 'stopped' && vapStatus !== 'ended'" @click="playVAP">
            ▶ 播放
          </button>
          <button class="btn btn-ghost" :disabled="vapStatus !== 'playing'" @click="pauseVAP">
            ⏸ 暂停
          </button>
          <button class="btn btn-ghost" :disabled="vapStatus === 'idle'" @click="stopVAP">
            ⏹ 停止
          </button>
        </div>

        <!-- VAP 渲染容器 -->
        <div class="canvas-wrapper vap-wrapper">
          <div ref="vapContainer" class="vap-container" />
          <div v-if="vapStatus === 'loading'" class="loading-overlay">
            <div class="spinner" />
            <span>加载中...</span>
          </div>
          <div v-if="vapStatus === 'error' && vapError.includes('WebGL')" class="error-overlay">
            ⚠️ 当前浏览器不支持 WebGL，VAP 无法播放
          </div>
        </div>

        <!-- 事件日志 -->
        <div class="log-section">
          <div class="log-header">
            <h4>事件日志</h4>
            <button class="btn btn-ghost btn-sm" @click="clearVAPEvents">清空</button>
          </div>
          <div class="events">
            <div v-if="vapEvents.length === 0" class="empty">暂无事件</div>
            <div v-for="(ev, i) in vapEvents" :key="i" class="event-item">
              <span class="event-time">{{ formatTime(ev.time) }}</span>
              <span class="event-type">{{ ev.type }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- 技术对比                                                      -->
    <!-- ============================================================ -->
    <div class="comparison">
      <h3>技术对比</h3>
      <table>
        <thead>
          <tr>
            <th>特性</th>
            <th>SVGA</th>
            <th>VAP</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>出品方</td>
            <td>YY 直播 (JOYY)</td>
            <td>腾讯企鹅电竞</td>
          </tr>
          <tr>
            <td>渲染方式</td>
            <td>Canvas 2D</td>
            <td>WebGL</td>
          </tr>
          <tr>
            <td>动效类型</td>
            <td>矢量动画</td>
            <td>视频 + 透明通道</td>
          </tr>
          <tr>
            <td>文件格式</td>
            <td>.svga</td>
            <td>.mp4 + .json</td>
          </tr>
          <tr>
            <td>透明通道</td>
            <td>原生支持</td>
            <td>通过 Shader 融合</td>
          </tr>
          <tr>
            <td>硬件解码</td>
            <td>不支持</td>
            <td>支持（视频硬解）</td>
          </tr>
          <tr>
            <td>动态元素</td>
            <td>支持替换图片/文字</td>
            <td>支持融合图片/文字</td>
          </tr>
          <tr>
            <td>浏览器兼容</td>
            <td>Android 4.4+ / iOS 9+</td>
            <td>需 WebGL 支持</td>
          </tr>
          <tr>
            <td>库体积</td>
            <td>~55KB (gzip ~18KB)</td>
            <td>~70KB</td>
          </tr>
        </tbody>
      </table>
    </div>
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

.desc {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1.7;
  margin-bottom: 20px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

/* ============================================================ */
/* 面板布局                                                      */
/* ============================================================ */

.panels {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-header h2 {
  font-size: 18px;
}

.tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  font-weight: 600;
}

.tag.canvas {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
}

.tag.webgl {
  background: rgba(97, 175, 239, 0.15);
  color: #61afef;
}

/* ============================================================ */
/* 预设选择                                                      */
/* ============================================================ */

.samples {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.sample-label {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
}

.sample-btn {
  font-size: 11px;
  padding: 3px 10px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.sample-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.sample-btn.active {
  background: var(--primary);
  color: #000;
  border-color: var(--primary);
}

/* ============================================================ */
/* URL 输入                                                      */
/* ============================================================ */

.url-row {
  display: flex;
  gap: 8px;
}

.url-row input {
  flex: 1;
  padding: 8px 12px;
  background: #111;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s;
}

.url-row input:focus {
  border-color: var(--primary);
}

.config-row input {
  font-size: 12px;
  color: var(--text-muted);
}

/* ============================================================ */
/* 状态栏                                                        */
/* ============================================================ */

.status-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  animation: pulse 2s infinite;
  flex-shrink: 0;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.progress {
  font-size: 12px;
  color: var(--text-muted);
}

.error-text {
  font-size: 12px;
  color: var(--danger);
  word-break: break-all;
}

/* ============================================================ */
/* 控制按钮                                                      */
/* ============================================================ */

.controls {
  display: flex;
  gap: 8px;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: var(--radius);
  font-size: 13px;
  cursor: pointer;
  transition: opacity 0.15s;
}

.btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #000;
  font-weight: 600;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-ghost {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text);
}

.btn-ghost:hover:not(:disabled) {
  border-color: var(--text-muted);
}

.btn-sm {
  padding: 4px 10px;
  font-size: 12px;
}

/* ============================================================ */
/* 渲染容器                                                      */
/* ============================================================ */

.canvas-wrapper {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  background: #0a0a0a;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

.canvas-wrapper canvas {
  display: block;
  max-width: 100%;
  max-height: 100%;
}

.vap-wrapper {
  min-height: 375px;
}

.vap-container {
  width: 375px;
  height: 375px;
}

.vap-container :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: rgba(10, 10, 10, 0.8);
  color: var(--text-muted);
  font-size: 14px;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.error-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--warning);
  font-size: 14px;
  padding: 20px;
  text-align: center;
}

/* ============================================================ */
/* 日志区域                                                      */
/* ============================================================ */

.log-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.log-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.log-header h4 {
  font-size: 14px;
  color: var(--text-muted);
}

.events {
  flex: 1;
  max-height: 160px;
  overflow-y: auto;
  background: #111;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 8px;
}

.empty {
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
  padding: 20px 0;
}

.event-item {
  display: flex;
  gap: 8px;
  padding: 3px 0;
  font-size: 12px;
  border-bottom: 1px solid var(--border);
}

.event-item:last-child {
  border-bottom: none;
}

.event-time {
  color: var(--text-muted);
  white-space: nowrap;
  font-family: monospace;
}

.event-type {
  color: var(--primary);
}

/* ============================================================ */
/* 技术对比表格                                                   */
/* ============================================================ */

.comparison {
  margin-top: 24px;
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.comparison h3 {
  font-size: 18px;
  margin-bottom: 16px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

th, td {
  padding: 10px 14px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}

th {
  color: var(--text-muted);
  font-weight: 600;
  font-size: 13px;
}

td {
  color: var(--text);
}

td:first-child {
  color: var(--text-muted);
  white-space: nowrap;
}

/* ============================================================ */
/* 响应式                                                        */
/* ============================================================ */

@media (max-width: 768px) {
  .panels {
    grid-template-columns: 1fr;
  }
}
</style>
