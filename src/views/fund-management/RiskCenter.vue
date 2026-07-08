<script setup lang="ts">
import { onMounted, onUnmounted, computed } from 'vue'
import { useRiskAlerts } from '../../composables/useRiskAlerts'
import { usePermissions } from '../../composables/usePermissions'

const {
  alerts,
  loading,
  unhandledCount,
  highCount,
  mediumCount,
  lowCount,
  newAlertIds,
  wsStatus,
  fetchAlerts,
  ackAlert,
  resolveAlert,
  connect,
  disconnect,
} = useRiskAlerts()

const { can } = usePermissions()

function levelColor(level: string): string {
  const map: Record<string, string> = { high: '#e06c75', medium: '#e5c07b', low: '#3b82f6' }
  return map[level] || '#888'
}

function levelLabel(level: string): string {
  const map: Record<string, string> = { high: '高危', medium: '中危', low: '低危' }
  return map[level] || level
}

function statusLabel(status: string): string {
  const map: Record<string, string> = { unhandled: '未处理', acknowledged: '已确认', resolved: '已处理' }
  return map[status] || status
}

function formatTime(time: string): string {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

const wsConnected = computed(() => wsStatus.value === 'connected')

onMounted(() => {
  fetchAlerts()
  connect()
})

onUnmounted(() => {
  disconnect()
})
</script>

<template>
  <div class="risk-page">
    <!-- WebSocket 状态 -->
    <div class="ws-bar">
      <div class="ws-status" :class="{ connected: wsConnected }">
        <span class="ws-dot"></span>
        <span>{{ wsConnected ? '实时连接中' : '已断开' }}</span>
      </div>
      <div v-if="!wsConnected" class="ws-reconnect">
        <button class="btn btn-sm" @click="connect()">重新连接</button>
      </div>
      <span class="ws-hint">发送风险告警消息到 WebSocket 测试实时推送</span>
    </div>

    <!-- 统计卡片 -->
    <div class="alert-summary">
      <div class="summary-item total">
        <span class="summary-num">{{ alerts.length }}</span>
        <span class="summary-label">总告警</span>
      </div>
      <div class="summary-item unhandled">
        <span class="summary-num">{{ unhandledCount }}</span>
        <span class="summary-label">未处理</span>
      </div>
      <div class="summary-item high">
        <span class="summary-num">{{ highCount }}</span>
        <span class="summary-label">高危</span>
      </div>
      <div class="summary-item medium">
        <span class="summary-num">{{ mediumCount }}</span>
        <span class="summary-label">中危</span>
      </div>
      <div class="summary-item low">
        <span class="summary-num">{{ lowCount }}</span>
        <span class="summary-label">低危</span>
      </div>
    </div>

    <!-- 告警列表 -->
    <div v-if="loading" class="loading-state">加载中...</div>

    <div v-else-if="alerts.length === 0" class="empty-state">
      <p>暂无风险告警</p>
    </div>

    <div v-else class="alert-list">
      <div
        v-for="alert in alerts"
        :key="alert.id"
        :class="['alert-card', `level-${alert.level}`, { 'is-new': newAlertIds.has(alert.id) }]"
      >
        <div class="alert-indicator" :style="{ background: levelColor(alert.level) }"></div>
        <div class="alert-content">
          <div class="alert-header">
            <span class="alert-level" :style="{ color: levelColor(alert.level) }">
              {{ levelLabel(alert.level) }}
            </span>
            <span class="alert-title">{{ alert.title }}</span>
            <span class="alert-time">{{ formatTime(alert.alertTime) }}</span>
          </div>
          <p class="alert-body">{{ alert.content }}</p>
          <div class="alert-footer">
            <span class="alert-source">来源：{{ alert.source }}</span>
            <span class="alert-status" :class="alert.status">{{ statusLabel(alert.status) }}</span>
          </div>
        </div>
        <div class="alert-actions">
          <button
            v-if="alert.status === 'unhandled'"
            v-permission:disabled="'fund:alert:ack'"
            class="btn btn-sm btn-ghost"
            @click="ackAlert(alert.id)"
          >
            确认
          </button>
          <button
            v-if="alert.status === 'unhandled' || alert.status === 'acknowledged'"
            v-permission:disabled="'fund:alert:resolve'"
            class="btn btn-sm btn-primary"
            @click="resolveAlert(alert.id)"
          >
            处理
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.risk-page {
  max-width: 1000px;
}

/* WebSocket Status Bar */
.ws-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 16px;
}

.ws-status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--danger);
}

.ws-status.connected {
  color: var(--primary);
}

.ws-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.ws-reconnect .btn {
  padding: 3px 10px;
  font-size: 12px;
}

.ws-hint {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-muted);
}

/* Alert Summary */
.alert-summary {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}

.summary-item {
  flex: 1;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px 12px;
  text-align: center;
  transition: border-color 0.2s;
}

.summary-item:hover {
  border-color: var(--primary);
}

.summary-num {
  display: block;
  font-size: 24px;
  font-weight: 700;
  margin-bottom: 2px;
}

.summary-label {
  font-size: 12px;
  color: var(--text-muted);
}

.summary-item.total .summary-num { color: var(--text); }
.summary-item.unhandled .summary-num { color: var(--warning); }
.summary-item.high .summary-num { color: var(--danger); }
.summary-item.medium .summary-num { color: var(--warning); }
.summary-item.low .summary-num { color: #3b82f6; }

/* Alert List */
.alert-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.alert-card {
  display: flex;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.alert-card:hover {
  border-color: var(--primary);
}

.alert-card.is-new {
  animation: alertFlash 1s ease 3;
}

@keyframes alertFlash {
  0%, 100% { box-shadow: 0 0 0 0 rgba(224, 108, 117, 0); }
  50% { box-shadow: 0 0 12px 2px rgba(224, 108, 117, 0.3); }
}

.alert-card.level-high { border-left: none; }
.alert-card.level-medium { border-left: none; }
.alert-card.level-low { border-left: none; }

.alert-indicator {
  width: 4px;
  flex-shrink: 0;
}

.alert-content {
  flex: 1;
  padding: 14px 16px;
}

.alert-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.alert-level {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 8px;
  border-radius: 4px;
  background: rgba(128, 128, 128, 0.1);
}

.alert-title {
  font-size: 14px;
  font-weight: 600;
}

.alert-time {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}

.alert-body {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.5;
  margin-bottom: 8px;
}

.alert-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11px;
}

.alert-source {
  color: var(--text-muted);
}

.alert-status {
  padding: 1px 8px;
  border-radius: 4px;
  font-weight: 500;
}

.alert-status.unhandled {
  color: var(--warning);
  background: rgba(229, 192, 123, 0.1);
}

.alert-status.acknowledged {
  color: #3b82f6;
  background: rgba(59, 130, 246, 0.1);
}

.alert-status.resolved {
  color: var(--primary);
  background: rgba(66, 184, 131, 0.1);
}

.alert-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 12px;
  justify-content: flex-start;
}

.btn {
  padding: 6px 16px;
  font-size: 13px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;
}

.btn-sm {
  padding: 4px 10px;
  font-size: 12px;
}

.btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--text-muted);
}

.btn-ghost:hover {
  color: var(--text);
  background: rgba(128, 128, 128, 0.1);
}

.btn-primary {
  background: var(--primary);
  color: #000;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.loading-state,
.empty-state {
  padding: 60px 20px;
  text-align: center;
  color: var(--text-muted);
}
</style>
