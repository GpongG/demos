<script setup lang="ts">
import { ref, computed } from 'vue'
import { useWebSocket, type WsStatus } from '../../composables/useWebSocket'

const serverUrl = 'ws://localhost:3001'
const inputText = ref('')
const messages = ref<string[]>([])

const ws = useWebSocket({
  url: serverUrl,
  onMessage(data) {
    messages.value.push(data)
    if (messages.value.length > 50) messages.value.shift()
  },
})

const statusText = computed<Record<WsStatus, string>>(() => ({
  connecting: '连接中',
  connected: '已连接',
  disconnected: '已断开',
  reconnecting: '重连中',
}))

const statusColor = computed<Record<WsStatus, string>>(() => ({
  connecting: '#e5c07b',
  connected: '#42b883',
  disconnected: '#e06c75',
  reconnecting: '#e5c07b',
}))

function sendMessage() {
  const text = inputText.value.trim()
  if (!text) return
  ws.send(text)
  inputText.value = ''
}

function formatTime(date: Date) {
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>WebSocket 断线重连</h1>
    </header>

    <div class="status-bar">
      <div class="status-dot" :style="{ background: statusColor[ws.status.value] }" />
      <span :style="{ color: statusColor[ws.status.value], fontWeight: 600 }">
        {{ statusText[ws.status.value] }}
      </span>
      <span v-if="ws.reconnectCount.value > 0" class="retry-count">
        重试: {{ ws.reconnectCount.value }}
      </span>
      <span v-if="ws.messageQueue.value.length" class="queue-badge">
        缓存: {{ ws.messageQueue.value.length }}
      </span>
    </div>

    <div class="controls">
      <button
        class="btn btn-primary"
        :disabled="ws.status.value === 'connected'"
        @click="ws.connect()"
      >
        连接
      </button>
      <button
        class="btn btn-danger"
        :disabled="ws.status.value === 'disconnected'"
        @click="ws.disconnect()"
      >
        断开
      </button>
      <button class="btn btn-ghost" @click="ws.clearEvents()">清空日志</button>
    </div>

    <div class="panels">
      <div class="panel send-panel">
        <h3>发送消息</h3>
        <div class="send-row">
          <input
            v-model="inputText"
            placeholder="输入消息..."
            @keydown.enter="sendMessage"
          />
          <button class="btn btn-primary" @click="sendMessage">发送</button>
        </div>
        <div class="msgs received">
          <h4>收到的消息</h4>
          <div v-if="messages.length === 0" class="empty">暂无消息</div>
          <div v-for="(msg, i) in messages" :key="i" class="msg-item receive">
            <span class="time">{{ formatTime(new Date()) }}</span>
            <span>{{ msg }}</span>
          </div>
        </div>
      </div>

      <div class="panel event-panel">
        <h3>连接日志</h3>
        <div class="events">
          <div
            v-for="(ev, i) in ws.events.value"
            :key="i"
            class="event-item"
            :class="ev.type"
          >
            <span class="event-time">{{ formatTime(ev.time) }}</span>
            <span class="event-type">{{ ev.type }}</span>
            <span class="event-detail">{{ ev.detail }}</span>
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
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.retry-count {
  color: var(--warning);
  font-size: 13px;
}

.queue-badge {
  background: var(--primary-dim);
  color: var(--primary);
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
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

.send-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.send-row input {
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

.send-row input:focus {
  border-color: var(--primary);
}

.msgs {
  max-height: 200px;
  overflow-y: auto;
}

.msgs h4 {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.empty {
  color: var(--text-muted);
  font-size: 13px;
  font-style: italic;
}

.msg-item {
  display: flex;
  gap: 8px;
  padding: 4px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--border);
}

.msg-item .time {
  color: var(--text-muted);
  flex-shrink: 0;
}

.events {
  max-height: 400px;
  overflow-y: auto;
}

.event-item {
  display: flex;
  gap: 10px;
  padding: 5px 0;
  font-size: 13px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.event-time {
  color: var(--text-muted);
  flex-shrink: 0;
  min-width: 70px;
}

.event-type {
  min-width: 90px;
  flex-shrink: 0;
  font-weight: 500;
}

.event-type,
.connected .event-type,
.message_received .event-type {
  color: var(--primary);
}

.disconnected .event-type,
.error .event-type {
  color: var(--danger);
}

.reconnecting .event-type,
.connecting .event-type,
.heartbeat_sent .event-type {
  color: var(--warning);
}

.event-detail {
  color: var(--text-muted);
  word-break: break-all;
}

@media (max-width: 600px) {
  .panels {
    grid-template-columns: 1fr;
  }
}
</style>
