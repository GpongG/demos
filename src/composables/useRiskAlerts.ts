/**
 * useRiskAlerts — 风险告警管理
 *
 * 功能：
 *  - 通过 HTTP 获取初始告警列表
 *  - 通过 WebSocket 接收实时风险告警
 *  - 告警确认与处理
 *  - 告警统计与等级分类
 */

import { ref, computed, readonly, type Ref } from 'vue'
import { get, post } from '../utils/http'
import { useWebSocket } from './useWebSocket'

// ============================================================
// 类型定义
// ============================================================

export interface RiskAlertItem {
  id: number
  level: 'high' | 'medium' | 'low'
  title: string
  content: string
  alertTime: string
  status: 'unhandled' | 'acknowledged' | 'resolved'
  source: string
}

export interface AlertSummary {
  total: number
  unhandled: number
  high: number
  medium: number
  low: number
}

// ============================================================
// Composable
// ============================================================

export function useRiskAlerts() {
  const alerts = ref<RiskAlertItem[]>([]) as Ref<RiskAlertItem[]>
  const summary = ref<AlertSummary>({ total: 0, unhandled: 0, high: 0, medium: 0, low: 0 })
  const loading = ref(false)
  const newAlertIds = ref<Set<number>>(new Set())

  // ---- 统计计算 ----

  const unhandledCount = computed(() => alerts.value.filter((a) => a.status === 'unhandled').length)
  const highCount = computed(() => alerts.value.filter((a) => a.level === 'high').length)
  const mediumCount = computed(() => alerts.value.filter((a) => a.level === 'medium').length)
  const lowCount = computed(() => alerts.value.filter((a) => a.level === 'low').length)

  // ---- HTTP 数据加载 ----

  async function fetchAlerts() {
    loading.value = true
    try {
      const res: any = await get('/fund/alerts')
      alerts.value = res.data.items || []
      summary.value = res.data.summary
    } catch (err: any) {
      console.error('获取风险告警失败:', err)
    } finally {
      loading.value = false
    }
  }

  async function ackAlert(id: number) {
    try {
      const res: any = await post(`/fund/alerts/${id}/ack`)
      const updated = res.data
      const idx = alerts.value.findIndex((a) => a.id === id)
      if (idx !== -1) alerts.value[idx] = updated
      return true
    } catch (err: any) {
      console.error('确认告警失败:', err)
      return false
    }
  }

  async function resolveAlert(id: number) {
    try {
      const res: any = await post(`/fund/alerts/${id}/resolve`)
      const updated = res.data
      const idx = alerts.value.findIndex((a) => a.id === id)
      if (idx !== -1) alerts.value[idx] = updated
      return true
    } catch (err: any) {
      console.error('处理告警失败:', err)
      return false
    }
  }

  // ---- WebSocket 实时告警 ----

  const ws = useWebSocket({
    url: 'ws://localhost:3002',
    onMessage(data) {
      try {
        const msg = JSON.parse(data)
        if (msg.type === 'risk_alert' && msg.data) {
          const newAlert: RiskAlertItem = {
            id: Date.now(),
            level: msg.data.level || 'medium',
            title: msg.data.title || '新风险告警',
            content: msg.data.content || '',
            alertTime: new Date().toISOString(),
            status: 'unhandled',
            source: msg.data.source || '实时监控',
          }
          // 插入列表顶部
          alerts.value.unshift(newAlert)
          // 标记为新告警（用于闪烁动画）
          newAlertIds.value.add(newAlert.id)
          setTimeout(() => newAlertIds.value.delete(newAlert.id), 3000)
          // 更新摘要
          summary.value.total++
          summary.value.unhandled++
          if (newAlert.level === 'high') summary.value.high++
          else if (newAlert.level === 'medium') summary.value.medium++
          else summary.value.low++
        }
      } catch {
        // 非 JSON 消息忽略
      }
    },
  })

  // ---- 连接/断开 ----

  function connect() {
    ws.connect()
  }

  function disconnect() {
    ws.disconnect()
  }

  return {
    // 状态
    alerts: readonly(alerts) as Readonly<Ref<RiskAlertItem[]>>,
    summary: readonly(summary),
    loading,
    newAlertIds: readonly(newAlertIds) as Readonly<Ref<Set<number>>>,

    // 计算属性
    unhandledCount,
    highCount,
    mediumCount,
    lowCount,

    // WebSocket 状态
    wsStatus: ws.status,

    // 方法
    fetchAlerts,
    ackAlert,
    resolveAlert,
    connect,
    disconnect,
  }
}
