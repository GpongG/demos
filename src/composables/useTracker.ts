/**
 * useTracker - 前端埋点追踪组合式函数
 *
 * 功能：
 *  - 统一的事件模型：类型、名称、数据、时间戳、页面路径
 *  - 内置埋点方法：页面浏览、点击、滚动、输入、自定义事件
 *  - 批量上报策略：达到阈值或定时触发，减少请求频率
 *  - 离线缓冲：支持暂停/恢复追踪
 *  - 可视化调试：可在页面内实时展示事件日志
 */

import { ref, computed, readonly, type Ref, type ComputedRef } from 'vue'

/** 埋点事件类型 */
export type TrackEventType =
  | 'pageview'
  | 'click'
  | 'scroll'
  | 'input'
  | 'custom'

/** 埋点事件数据模型 */
export interface TrackEvent {
  /** 事件唯一标识（自增） */
  id: number
  /** 事件类型 */
  type: TrackEventType
  /** 事件名称（可读标签） */
  name: string
  /** 附加数据 */
  data?: Record<string, unknown>
  /** 事件发生时间 */
  timestamp: number
  /** 事件发生的页面路径 */
  pageUrl: string
}

/** useTracker 配置选项 */
export interface TrackerOptions {
  /** 上报地址，为空时仅本地记录不发送 */
  reportUrl?: string
  /** 批量上报的条数阈值，达到后立即触发发送。默认 5 */
  batchSize?: number
  /** 定时上报间隔（毫秒）。默认 5000 */
  flushInterval?: number
  /** 是否启用本地调试（在页面内展示事件日志）。默认 false */
  debug?: boolean
  /** 自定义上报前处理，可用于添加公共字段 */
  beforeReport?: (events: TrackEvent[]) => TrackEvent[]
}

/**
 * 创建埋点追踪器实例
 *
 * @param opts - 追踪器配置
 * @returns 只读事件列表、计数，以及各种追踪方法和控制方法
 */
export function useTracker(opts: TrackerOptions = {}) {
  const {
    reportUrl,
    batchSize = 5,
    flushInterval = 5000,
    debug = false,
    beforeReport,
  } = opts

  // --- 内部状态 ---

  /** 事件自增 ID */
  let eventId = 0

  /** 所有已收集的事件（倒序，最新在前） */
  const events = ref<TrackEvent[]>([])

  /** 已上报的事件数量 */
  const reportedCount = ref(0)

  /** 是否暂停收集 */
  const paused = ref(!debug)

  /** 定时上报器 */
  let flushTimer: ReturnType<typeof setInterval> | null = null

  /** 是否启用调试模式 */
  const debugMode = ref(debug)

  // --- 私有方法 ---

  /** 获取当前页面路径 */
  function getPageUrl(): string {
    return window.location.pathname + window.location.search
  }

  /**
   * 添加一条事件到本地队列
   *
   * @param type - 事件类型
   * @param name - 事件名称
   * @param data - 附加数据
   */
  function pushEvent(type: TrackEventType, name: string, data?: Record<string, unknown>) {
    if (paused.value && !debugMode.value) return

    const evt: TrackEvent = {
      id: ++eventId,
      type,
      name,
      data,
      timestamp: Date.now(),
      pageUrl: getPageUrl(),
    }

    events.value.unshift(evt)

    if (events.value.length > 200) {
      events.value.pop()
    }

    // 达到批量阈值时即时上报
    const unreported = events.value.filter((_, i) => i < events.value.length - reportedCount.value)
    if (unreported.length >= batchSize) {
      flush()
    }
  }

  /**
   * 批量上报未发送的事件
   *
   * 流程：
   * 1. 收集尚未上报的事件
   * 2. 通过 beforeReport 钩子预处理
   * 3. 若配置了 reportUrl，发送 POST 请求
   * 4. 更新 reportedCount
   */
  async function flush() {
    const unreportedCount = events.value.length - reportedCount.value
    if (unreportedCount <= 0) return

    const unreported = events.value.slice(0, unreportedCount).reverse()
    const toReport = beforeReport ? beforeReport(unreported) : unreported

    if (reportUrl) {
      try {
        await fetch(reportUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(toReport),
        })
      } catch (err) {
        console.warn('[Tracker] 上报失败:', err)
        return
      }
    }

    reportedCount.value = events.value.length
  }

  /** 启动定时上报 */
  function startFlushTimer() {
    if (flushTimer) return
    flushTimer = setInterval(flush, flushInterval)
  }

  /** 停止定时上报 */
  function stopFlushTimer() {
    if (flushTimer) {
      clearInterval(flushTimer)
      flushTimer = null
    }
  }

  // --- 公开埋点方法 ---

  /** 追踪页面浏览 */
  function trackPageView(pageName?: string) {
    pushEvent('pageview', pageName ?? getPageUrl())
  }

  /**
   * 追踪点击事件
   *
   * @param name   - 事件名称（如按钮标签）
   * @param data   - 附加数据（如元素坐标、目标路径等）
   */
  function trackClick(name: string, data?: Record<string, unknown>) {
    pushEvent('click', name, data)
  }

  /**
   * 追踪滚动行为
   *
   * @param name   - 事件名称（如 "列表滚动"）
   * @param data   - 附加数据（如 scrollTop、达到百分比等）
   */
  function trackScroll(name: string, data?: Record<string, unknown>) {
    pushEvent('scroll', name, data)
  }

  /**
   * 追踪输入事件
   *
   * @param name   - 事件名称（如 "搜索输入"）
   * @param data   - 附加数据（如输入内容长度等，注意脱敏）
   */
  function trackInput(name: string, data?: Record<string, unknown>) {
    pushEvent('input', name, data)
  }

  /**
   * 追踪自定义事件
   *
   * @param name   - 事件名称
   * @param data   - 附加数据
   */
  function trackCustom(name: string, data?: Record<string, unknown>) {
    pushEvent('custom', name, data)
  }

  /** 控制方法 */

  /** 开始追踪 */
  function start() {
    paused.value = false
    startFlushTimer()
  }

  /** 暂停追踪 */
  function pause() {
    paused.value = true
    stopFlushTimer()
  }

  /** 手动触发上报 */
  function report() {
    flush()
  }

  /** 清空所有事件记录 */
  function clear() {
    events.value = []
    reportedCount.value = 0
  }

  // --- 计算属性 ---

  /** 未上报事件数量 */
  const unreportedCount = computed(() => events.value.length - reportedCount.value)

  /** 事件总数 */
  const totalCount = computed(() => events.value.length)

  // --- 生命周期 ---
  // 若启用 debug 模式，自动开始收集
  if (debug) start()

  return {
    // 只读状态
    events: readonly(events) as Readonly<Ref<TrackEvent[]>>,
    reportedCount: readonly(reportedCount),
    totalCount: totalCount as ComputedRef<number>,
    unreportedCount: unreportedCount as ComputedRef<number>,
    paused: readonly(paused),
    debugMode: readonly(debugMode),

    // 追踪方法
    trackPageView,
    trackClick,
    trackScroll,
    trackInput,
    trackCustom,

    // 控制方法
    start,
    pause,
    report,
    clear,
  }
}
