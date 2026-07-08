<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useTracker } from '../../composables/useTracker'

const tracker = useTracker({
  debug: true,
})

const formName = ref('')
const formEmail = ref('')

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false })
}

function typeLabel(type: string) {
  const map: Record<string, string> = {
    pageview: '页面浏览',
    click: '点击',
    scroll: 'scroll',
    input: '输入',
    custom: '自定义',
  }
  return map[type] ?? type
}

const sampleProducts = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  name: `商品 ${i + 1}`,
  price: (Math.random() * 100 + 10).toFixed(2),
}))

const scrollElement = ref<HTMLElement | null>(null)

function handleScroll() {
  const el = scrollElement.value
  if (!el) return
  const pct = Math.round((el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100)
  tracker.trackScroll('商品列表滚动', { scrollPercentage: pct })
}

function handleSubmit() {
  tracker.trackClick('提交表单', { nameLength: formName.value.length })
  tracker.trackCustom('form_submit', { hasName: !!formName.value, hasEmail: !!formEmail.value })
  formName.value = ''
  formEmail.value = ''
}

onMounted(() => {
  tracker.trackPageView('埋点演示页')
})
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>前端埋点追踪</h1>
    </header>

    <div class="status-bar">
      <div class="status-dot" :class="{ active: !tracker.paused.value }" />
      <span :style="{ fontWeight: 600 }">
        {{ tracker.paused.value ? '已暂停' : '收集中' }}
      </span>
      <span class="stat-badge">总计 {{ tracker.totalCount.value }}</span>
      <span class="stat-badge highlight">待上报 {{ tracker.unreportedCount.value }}</span>
    </div>

    <div class="controls">
      <button
        v-if="tracker.paused.value"
        class="btn btn-primary"
        @click="tracker.start()"
      >
        开始追踪
      </button>
      <button
        v-else
        class="btn btn-danger"
        @click="tracker.pause()"
      >
        暂停追踪
      </button>
      <button class="btn btn-ghost" @click="tracker.report()">立即上报</button>
      <button class="btn btn-ghost" @click="tracker.clear()">清空日志</button>
    </div>

    <div class="panels">
      <div class="panel interaction-panel">
        <h3>交互区域（点击/输入/滚动 均会埋点）</h3>

        <div class="section">
          <h4>按钮点击埋点</h4>
          <div class="btn-group">
            <button class="btn btn-primary" @click="tracker.trackClick('主要操作按钮')">
              主要操作
            </button>
            <button class="btn btn-danger" @click="tracker.trackClick('删除按钮', { confirm: false })">
              删除
            </button>
            <button class="btn btn-ghost" @click="tracker.trackClick('取消按钮')">
              取消
            </button>
          </div>
        </div>

        <div class="section">
          <h4>表单输入埋点</h4>
          <div class="form-group">
            <input
              v-model="formName"
              placeholder="姓名"
              @blur="tracker.trackInput('姓名输入', { length: formName.length })"
            />
            <input
              v-model="formEmail"
              placeholder="邮箱"
              @blur="tracker.trackInput('邮箱输入', { length: formEmail.length })"
            />
            <button class="btn btn-primary" @click="handleSubmit">提交</button>
          </div>
        </div>

        <div class="section">
          <h4>滚动埋点 <span class="hint">（滚动商品列表触发）</span></h4>
          <div ref="scrollElement" class="scroll-area" @scroll="handleScroll">
            <div
              v-for="p in sampleProducts"
              :key="p.id"
              class="product-row"
              @click="tracker.trackClick('商品卡片', { productId: p.id, productName: p.name })"
            >
              <span>{{ p.name }}</span>
              <span class="price">¥{{ p.price }}</span>
            </div>
          </div>
        </div>

        <div class="section">
          <h4>自定义埋点</h4>
          <button
            class="btn btn-ghost"
            @click="tracker.trackCustom('demo_action', { source: '手动触发' })"
          >
            触发自定义事件
          </button>
        </div>
      </div>

      <div class="panel event-panel">
        <h3>实时事件日志</h3>
        <div class="events">
          <div v-if="tracker.events.value.length === 0" class="empty">暂无事件，开始交互吧</div>
          <div
            v-for="ev in tracker.events.value"
            :key="ev.id"
            class="event-item"
            :class="ev.type"
          >
            <span class="event-id">#{{ ev.id }}</span>
            <span class="event-time">{{ formatTime(ev.timestamp) }}</span>
            <span class="event-type">{{ typeLabel(ev.type) }}</span>
            <span class="event-name">{{ ev.name }}</span>
            <span v-if="ev.data" class="event-data">{{ JSON.stringify(ev.data) }}</span>
          </div>
        </div>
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
}

.status-dot.active {
  background: var(--primary);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.stat-badge {
  background: var(--primary-dim);
  color: var(--primary);
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
}

.stat-badge.highlight {
  background: rgba(229, 192, 123, 0.15);
  color: var(--warning);
}

.controls {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.btn-primary {
  background: var(--primary);
  color: #000;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-danger {
  background: var(--danger);
  color: #fff;
}

.btn-danger:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-ghost {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-muted);
}

.btn-ghost:hover {
  border-color: var(--text-muted);
}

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

.section {
  margin-bottom: 20px;
}

.section h4 {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.hint {
  font-weight: 400;
  font-size: 12px;
  color: var(--text-muted);
}

.btn-group {
  display: flex;
  gap: 8px;
}

.form-group {
  display: flex;
  gap: 8px;
}

.form-group input {
  flex: 1;
  padding: 8px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 14px;
  font-family: inherit;
  outline: none;
}

.form-group input:focus {
  border-color: var(--primary);
}

.scroll-area {
  max-height: 160px;
  overflow-y: auto;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.product-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid var(--border);
}

.product-row:hover {
  background: var(--surface);
}

.product-row .price {
  color: var(--primary);
  font-family: monospace;
}

.events {
  max-height: 500px;
  overflow-y: auto;
}

.empty {
  color: var(--text-muted);
  font-size: 13px;
  font-style: italic;
}

.event-item {
  display: flex;
  gap: 8px;
  padding: 5px 0;
  font-size: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  align-items: baseline;
}

.event-id {
  color: var(--text-muted);
  flex-shrink: 0;
  min-width: 24px;
  opacity: 0.5;
}

.event-time {
  color: var(--text-muted);
  flex-shrink: 0;
  min-width: 68px;
}

.event-type {
  flex-shrink: 0;
  min-width: 52px;
  font-weight: 500;
}

.event-name {
  color: var(--text);
  flex-shrink: 0;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-data {
  color: var(--text-muted);
  font-size: 11px;
  word-break: break-all;
  opacity: 0.7;
}

/* 事件类型颜色 */
.pageview .event-type { color: var(--primary); }
.click .event-type { color: #61afef; }
.scroll .event-type { color: var(--warning); }
.input .event-type { color: #c678dd; }
.custom .event-type { color: #e06c75; }

@media (max-width: 600px) {
  .panels {
    grid-template-columns: 1fr;
  }
}
</style>
