<script setup lang="ts">
/**
 * Demo — 虚拟列表演示主页
 *
 * Tab 切换两种实现方式：
 *   1. 自实现虚拟滚动（CustomVirtualScroll）
 *   2. vue-virtual-scroller 实现（VueVirtualScrollerImpl）
 *
 * 均支持不定高列表项
 */

import { ref, watch } from 'vue'
import { useVirtualListData } from '../../composables/useVirtualListData'
import CustomVirtualScroll from './CustomVirtualScroll.vue'
import VueVirtualScrollerImpl from './VueVirtualScrollerImpl.vue'

// ======== 数据源 ========

const { items, generate } = useVirtualListData(10000)

const dataSize = ref(10000)
const dataSizeOptions = [1000, 5000, 10000]

function changeDataSize(count: number) {
  dataSize.value = count
  generate(count)
}

// ======== Tab 切换 ========

const tabs = [
  { id: 'custom', label: '自实现虚拟滚动' },
  { id: 'library', label: 'vue-virtual-scroller 实现' },
] as const

type TabId = (typeof tabs)[number]['id']
const activeTab = ref<TabId>('custom')

// ======== 性能统计 ========

const customScrollRef = ref<InstanceType<typeof CustomVirtualScroll> | null>(null)
const libraryScrollRef = ref<InstanceType<typeof VueVirtualScrollerImpl> | null>(null)

const scrollInfo = ref({
  visibleStart: 0,
  visibleEnd: 0,
  total: 0,
})

function onScrollInfo(info: { visibleStart: number; visibleEnd: number; total: number }) {
  scrollInfo.value = info
}

// ======== 控制操作 ========

function scrollToTop() {
  if (activeTab.value === 'custom' && customScrollRef.value) {
    customScrollRef.value.scrollToTop()
  } else if (activeTab.value === 'library' && libraryScrollRef.value) {
    libraryScrollRef.value.scrollToTop()
  }
}

// ======== 滚动节流 ========

const scrollLog = ref<string[]>([])
const MAX_LOG = 5

watch(scrollInfo, (info) => {
  const now = new Date().toLocaleTimeString('zh-CN', { hour12: false })
  scrollLog.value.push(`[${now}] 可见范围: ${info.visibleStart} - ${info.visibleEnd} / 共 ${info.total} 条`)
  if (scrollLog.value.length > MAX_LOG) {
    scrollLog.value.shift()
  }
})
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>虚拟列表 Virtual Scroll</h1>
    </header>

    <!-- 状态栏 -->
    <div class="status-bar">
      <div class="status-item">
        <span class="status-label">数据总量</span>
        <span class="status-value">{{ items.length.toLocaleString() }} 条</span>
      </div>
      <div class="status-item" v-if="activeTab === 'custom'">
        <span class="status-label">可见范围</span>
        <span class="status-value">
          {{ scrollInfo.visibleStart }} - {{ scrollInfo.visibleEnd }}
        </span>
      </div>
      <div class="status-item">
        <span class="status-label">当前实现</span>
        <span class="status-value">{{ activeTab === 'custom' ? '自实现' : 'vue-virtual-scroller' }}</span>
      </div>
    </div>

    <!-- 控制栏 -->
    <div class="controls">
      <span class="control-label">数据量级：</span>
      <button
        v-for="size in dataSizeOptions"
        :key="size"
        class="btn"
        :class="{ active: dataSize === size }"
        @click="changeDataSize(size)"
      >
        {{ size.toLocaleString() }} 条
      </button>
      <div class="control-divider" />
      <button class="btn btn-ghost" @click="scrollToTop">
        ⬆ 回到顶部
      </button>
    </div>

    <!-- Tab 切换 -->
    <div class="tabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        class="tab-btn"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- 内容区域 -->
    <div class="scroll-container">
      <!-- 自定义实现 -->
      <CustomVirtualScroll
        v-show="activeTab === 'custom'"
        ref="customScrollRef"
        :items="items"
        :container-height="520"
        @scroll-info="onScrollInfo"
      />

      <!-- vue-virtual-scroller 实现 -->
      <VueVirtualScrollerImpl
        v-show="activeTab === 'library'"
        ref="libraryScrollRef"
        :items="items"
        :container-height="520"
      />
    </div>

    <!-- 信息面板 -->
    <div class="panels">
      <!-- 渲染日志 -->
      <div class="panel">
        <h3>📋 滚动日志</h3>
        <div v-if="scrollLog.length === 0" class="empty">滚动查看日志</div>
        <div
          v-for="(log, i) in scrollLog"
          :key="i"
          class="log-item"
        >{{ log }}</div>
      </div>

      <!-- 对比信息 -->
      <div class="panel">
        <h3>⚡ 实现对比</h3>
        <table class="compare-table">
          <thead>
            <tr>
              <th>维度</th>
              <th>自实现</th>
              <th>vue-virtual-scroller</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>不定高</td>
              <td>✅ ResizeObserver</td>
              <td>✅ sizeField 预估</td>
            </tr>
            <tr>
              <td>查找算法</td>
              <td>二分查找 O(log n)</td>
              <td>内置优化</td>
            </tr>
            <tr>
              <td>Bundle 大小</td>
              <td>~3 KB</td>
              <td>~15 KB (gzip)</td>
            </tr>
            <tr>
              <td>功能丰富度</td>
              <td>基础</td>
              <td>丰富（grid、page mode 等）</td>
            </tr>
            <tr>
              <td>可定制性</td>
              <td>完全控制</td>
              <td>受限于 API</td>
            </tr>
          </tbody>
        </table>
      </div>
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

/* ======== 状态栏 ======== */

.status-bar {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.status-label {
  font-size: 13px;
  color: var(--text-muted);
}

.status-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
}

/* ======== 控制栏 ======== */

.controls {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.control-label {
  font-size: 13px;
  color: var(--text-muted);
}

.btn {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text);
  padding: 6px 14px;
  font-size: 13px;
  border-radius: var(--radius);
  transition: border-color 0.2s, background 0.2s;
}

.btn:hover:not(:disabled) {
  border-color: var(--primary);
}

.btn.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #000;
  font-weight: 600;
}

.btn-ghost {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-muted);
}

.btn-ghost:hover {
  border-color: var(--text-muted);
}

.control-divider {
  width: 1px;
  height: 24px;
  background: var(--border);
  margin: 0 4px;
}

/* ======== Tabs ======== */

.tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 4px;
}

.tab-btn {
  flex: 1;
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 500;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--text-muted);
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.tab-btn:hover {
  color: var(--text);
  background: rgba(255, 255, 255, 0.05);
}

.tab-btn.active {
  background: var(--primary);
  color: #000;
  font-weight: 600;
}

/* ======== 滚动容器 ======== */

.scroll-container {
  margin-bottom: 16px;
}

/* ======== 信息面板 ======== */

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
}

.panel h3 {
  font-size: 15px;
  margin-bottom: 12px;
  color: var(--text-muted);
}

.empty {
  color: var(--text-muted);
  font-size: 13px;
  font-style: italic;
}

.log-item {
  padding: 4px 0;
  font-size: 12px;
  color: var(--text-muted);
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  border-bottom: 1px solid var(--border);
}

.log-item:last-child {
  border-bottom: none;
}

/* ======== 对比表 ======== */

.compare-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.compare-table th,
.compare-table td {
  padding: 8px 10px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}

.compare-table th {
  color: var(--text-muted);
  font-weight: 600;
  font-size: 12px;
  text-transform: uppercase;
}

.compare-table td:first-child {
  color: var(--text-muted);
  white-space: nowrap;
}

.compare-table tr:last-child td {
  border-bottom: none;
}

/* ======== 响应式 ======== */

@media (max-width: 720px) {
  .panels {
    grid-template-columns: 1fr;
  }

  .status-bar {
    gap: 12px;
  }
}
</style>
