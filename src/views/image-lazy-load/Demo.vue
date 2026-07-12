<script setup lang="ts">
import { reactive, computed } from 'vue'

const IMAGE_COUNT = 15

function getImageUrl(panel: number, index: number) {
  return `https://picsum.photos/seed/lazy-${panel}-${index}/400/300`
}

const panelMeta = [
  {
    id: 'immediate',
    title: '即时加载',
    desc: '不使用懒加载策略，<code>&lt;img&gt;</code> 直接设置 <code>src</code>，所有图片立即发起请求。适用于首屏可见的小尺寸关键图片。',
  },
  {
    id: 'native',
    title: 'Native <code>loading=&quot;lazy&quot;</code>',
    desc: '使用浏览器原生 <code>loading=&quot;lazy&quot;</code> 属性，由浏览器根据滚动位置和网络状况决定加载时机。无需额外 JS，但无法自定义触发阈值和加载状态。',
  },
  {
    id: 'observer',
    title: 'IntersectionObserver 自定义指令',
    desc: '使用 <code>v-lazy</code> 自定义指令，基于 IntersectionObserver API，元素进入视口时才加载 <code>src</code>。支持 <code>rootMargin</code> 参数，加载状态完全可控，可添加占位动效。',
  },
]

interface ImageState {
  url: string
  loaded: boolean
  error: boolean
}

const imageStates = reactive<ImageState[][]>(
  panelMeta.map((_, pi) =>
    Array.from({ length: IMAGE_COUNT }, (_, i) => ({
      url: getImageUrl(pi + 1, i),
      loaded: false,
      error: false,
    })),
  ),
)

function onImageLoad(panelIndex: number, imageIndex: number) {
  imageStates[panelIndex][imageIndex].loaded = true
}

function onImageError(panelIndex: number, imageIndex: number) {
  imageStates[panelIndex][imageIndex].error = true
}

const loadedCounts = computed(() =>
  imageStates.map((imgs) => imgs.filter((img) => img.loaded).length),
)

const totalLoaded = computed(() => loadedCounts.value.reduce((a, b) => a + b, 0))
const totalImages = panelMeta.length * IMAGE_COUNT

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>图片懒加载</h1>
    </header>

    <!-- 全局加载进度 -->
    <div class="status-bar">
      <div class="status-item">
        <span class="status-label">加载进度</span>
        <span class="status-value">{{ totalLoaded }} / {{ totalImages }}</span>
      </div>
      <div class="progress-track">
        <div
          class="progress-fill"
          :style="{ width: `${(totalLoaded / totalImages) * 100}%` }"
        />
      </div>
    </div>

    <!-- 说明 -->
    <p class="demo-intro">
      本 Demo 对比三种图片加载策略：
      <strong>即时加载</strong>、
      <strong>Native <code>loading="lazy"</code></strong>、
      以及基于 <strong>IntersectionObserver</strong> 的自定义 <code>v-lazy</code> 指令。
      滚动页面观察不同策略的加载行为差异。
    </p>

    <!-- 三组对比面板 -->
    <div class="panels">
      <article
        v-for="(meta, pi) in panelMeta"
        :key="meta.id"
        class="panel"
        :class="`panel--${meta.id}`"
      >
        <div class="panel-header">
          <h2 v-html="meta.title" />
          <span class="panel-count">{{ loadedCounts[pi] }} / {{ IMAGE_COUNT }}</span>
        </div>
        <p class="panel-desc" v-html="meta.desc" />

        <!-- 图片网格 -->
        <div class="image-grid">
          <div
            v-for="(img, ii) in imageStates[pi]"
            :key="ii"
            class="image-cell"
          >
            <!-- 面板 1：即时加载 -->
            <img
              v-if="pi === 0"
              :src="img.url"
              @load="onImageLoad(pi, ii)"
              @error="onImageError(pi, ii)"
            />
            <!-- 面板 2：Native loading="lazy" -->
            <img
              v-else-if="pi === 1"
              :src="img.url"
              loading="lazy"
              @load="onImageLoad(pi, ii)"
              @error="onImageError(pi, ii)"
            />
            <!-- 面板 3：v-lazy 指令 -->
            <img
              v-else
              v-lazy="img.url"
              @load="onImageLoad(pi, ii)"
              @error="onImageError(pi, ii)"
            />

            <!-- 状态徽章 -->
            <span class="cell-index">#{{ ii + 1 }}</span>
            <span v-if="img.loaded" class="cell-badge cell-badge--loaded" title="已加载">✓</span>
            <span v-else-if="img.error" class="cell-badge cell-badge--error" title="加载失败">✗</span>
            <span v-else class="cell-badge cell-badge--pending" title="等待加载">⟳</span>
          </div>
        </div>
      </article>
    </div>

    <!-- 底部控制栏 -->
    <div class="controls">
      <button class="btn btn-primary" @click="scrollToTop">回到顶部</button>
      <span class="controls-hint">滚动页面观察图片加载行为</span>
    </div>
  </div>
</template>

<style scoped>
/* ======================================== */
/* 面板色彩标识                             */
/* ======================================== */
.panel--immediate {
  --panel-accent: #e5c07b;
}
.panel--native {
  --panel-accent: #61afef;
}
.panel--observer {
  --panel-accent: #42b883;
}

/* ======================================== */
/* 状态栏 — 全局加载进度                   */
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
/* 说明区                                   */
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
/* 面板                                     */
/* ======================================== */
.panels {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
  border-top: 3px solid var(--panel-accent);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.panel-header h2 {
  font-size: 18px;
  font-weight: 600;
}

.panel-header h2 :deep(code) {
  font-size: 16px;
  background: #2a2a2a;
  padding: 1px 6px;
  border-radius: 4px;
  color: var(--panel-accent);
}

.panel-count {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--panel-accent);
  background: rgba(255, 255, 255, 0.06);
  padding: 2px 10px;
  border-radius: 99px;
}

.panel-desc {
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1.6;
  margin-bottom: 16px;
}

.panel-desc code {
  font-size: 12px;
  background: #2a2a2a;
  padding: 1px 5px;
  border-radius: 3px;
}

/* ======================================== */
/* 图片网格                                 */
/* ======================================== */
.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
}

.image-cell {
  position: relative;
  border-radius: 6px;
  overflow: hidden;
  background: #2a2a2a;
  aspect-ratio: 4 / 3;
}

.image-cell img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: opacity 0.35s ease;
}

/* ======================================== */
/* 状态徽章                                 */
/* ======================================== */
.cell-index {
  position: absolute;
  top: 4px;
  left: 4px;
  font-size: 10px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.7);
  background: rgba(0, 0, 0, 0.5);
  padding: 1px 6px;
  border-radius: 4px;
  line-height: 1.4;
}

.cell-badge {
  position: absolute;
  bottom: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.cell-badge--loaded {
  background: #42b883;
  color: #fff;
}

.cell-badge--error {
  background: #e06c75;
  color: #fff;
}

.cell-badge--pending {
  background: rgba(255, 255, 255, 0.12);
  color: rgba(255, 255, 255, 0.5);
}

/* ======================================== */
/* 控制栏                                   */
/* ======================================== */
.controls {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 28px;
  padding: 16px 0;
  justify-content: center;
}

.controls-hint {
  color: var(--text-muted);
  font-size: 13px;
}
</style>

<style>
/* ======================================== */
/* 全局样式 — 由 v-lazy 指令动态添加的类   */
/* 需非 scoped 才能跨组件生效               */
/* ======================================== */

/* 骨架屏占位 — 脉冲光效 */
.lazy-placeholder {
  position: relative !important;
  background: linear-gradient(90deg, #2a2a2a 25%, #353535 50%, #2a2a2a 75%) !important;
  background-size: 200% 100% !important;
  animation: lazy-shimmer 1.5s ease-in-out infinite;
}

@keyframes lazy-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* 加载完成后淡入 */
.lazy-loaded {
  animation: lazy-fadein 0.35s ease;
}

@keyframes lazy-fadein {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* 加载失败 — 灰显 */
.lazy-error {
  opacity: 0.35;
  filter: grayscale(1);
}
</style>
