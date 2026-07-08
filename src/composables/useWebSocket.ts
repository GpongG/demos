/**
 * useWebSocket - WebSocket 客户端组合式函数
 *
 * 功能：
 *  - 管理 WebSocket 连接生命周期（连接/断开/重连）
 *  - 指数退避自动重连（可配置最大延迟与最大重试次数）
 *  - 应用层心跳检测（ping/pong），超时自动断开并重连
 *  - 离线消息队列：连接断开时缓存待发送消息，重连后自动发送
 *  - 事件日志记录（最多 200 条），便于调试
 *  - 延迟（latency）测量预留
 */

import { ref, readonly, type Ref } from 'vue'

/** WebSocket 连接状态枚举 */
export type WsStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting'

/** useWebSocket 配置选项 */
export interface WsOptions {
  /** WebSocket 服务端地址，例如 ws://localhost:3001 */
  url: string
  /** 可选的子协议 */
  protocols?: string | string[]
  /** 重连初始延迟（毫秒），每次重连失败后翻倍。默认 1000ms */
  reconnectDelay?: number
  /** 重连最大延迟上限（毫秒）。默认 30000ms */
  maxReconnectDelay?: number
  /** 心跳发送间隔（毫秒）。默认 15000ms */
  heartbeatInterval?: number
  /** 心跳超时阈值（毫秒），超时未收到 pong 则断开重连。默认 10000ms */
  heartbeatTimeout?: number
  /** 最大重连尝试次数，Infinity 表示无限重连。默认 Infinity */
  maxReconnectAttempts?: number
  /** 收到非心跳消息时的回调 */
  onMessage?: (data: string) => void
}

/** 事件日志条目 */
export interface WsEvent {
  /** 事件发生时间 */
  time: Date
  /** 事件类型 */
  type:
    | 'connecting'
    | 'connected'
    | 'disconnected'
    | 'reconnecting'
    | 'heartbeat_sent'
    | 'heartbeat_timeout'
    | 'message_sent'
    | 'message_received'
    | 'max_retries'
    | 'error'
    | 'queued'
  /** 事件描述 */
  detail: string
}

/**
 * 创建并管理一个 WebSocket 连接
 *
 * @param opts - 连接配置选项
 * @returns 只读的状态、事件日志及操作方法
 */
export function useWebSocket(opts: WsOptions) {
  // --- 参数解构（带默认值） ---

  const {
    url,
    protocols,
    reconnectDelay = 1000,
    maxReconnectDelay = 30000,
    heartbeatInterval = 15000,
    heartbeatTimeout = 10000,
    maxReconnectAttempts = Infinity,
    onMessage,
  } = opts

  // --- 响应式状态（对外暴露） ---

  /** 当前连接状态 */
  const status = ref<WsStatus>('disconnected')

  /** 当前重连尝试次数 */
  const reconnectCount = ref(0)

  /** 离线消息队列：连接断开时暂存待发送消息 */
  const messageQueue = ref<string[]>([])

  /** 事件日志，最新事件排在最前 */
  const events = ref<WsEvent[]>([])

  /** 网络延迟（预留，当前未实现自动测量） */
  const latency = ref<number | null>(null)

  // --- 内部变量（不对外暴露） ---

  /** WebSocket 实例引用 */
  let ws: WebSocket | null = null

  /** 重连定时器 */
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  /** 心跳定时器 */
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null

  /** 心跳超时检测定时器 */
  let heartbeatTimeoutTimer: ReturnType<typeof setTimeout> | null = null

  /** 当前重连延迟，每次失败后翻倍（指数退避） */
  let currentDelay = reconnectDelay

  /** 区分"主动断开"与"被动断开"，主动断开不触发重连 */
  let intentionalClose = false

  /**
   * 记录事件日志
   *
   * @param type  - 事件类型
   * @param detail - 事件描述
   *
   * 事件插入队首，超过 200 条时移除最旧的记录。
   */
  function addEvent(type: WsEvent['type'], detail: string) {
    events.value.unshift({ time: new Date(), type, detail })
    if (events.value.length > 200) events.value.pop()
  }

  /**
   * 发送一次应用层心跳（ping）
   *
   * 1. 发送字符串 "ping" 给服务端
   * 2. 设置超时定时器，若 heartbeatTimeout 时间内未收到 "pong"，
   *    则判定心跳超时，主动断开连接以触发重连
   */
  function sendHeartbeat() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    ws.send('ping')
    addEvent('heartbeat_sent', '发送心跳 ping')

    heartbeatTimeoutTimer = setTimeout(() => {
      addEvent('heartbeat_timeout', '心跳超时，强制断开重连')
      ws?.close()
    }, heartbeatTimeout)
  }

  /** 启动心跳检测：先停止旧的，再以 heartbeatInterval 为间隔发送 ping */
  function startHeartbeat() {
    stopHeartbeat()
    heartbeatTimer = setInterval(sendHeartbeat, heartbeatInterval)
  }

  /** 停止心跳检测：清除心跳定时器与超时定时器 */
  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
    if (heartbeatTimeoutTimer) {
      clearTimeout(heartbeatTimeoutTimer)
      heartbeatTimeoutTimer = null
    }
  }

  /**
   * 建立 WebSocket 连接
   *
   * 流程：
   *  1. 检查是否已在连接中（OPEN 或 CONNECTING），是则跳过
   *  2. 根据当前状态设置 status（首次连接为 connecting，断线重连为 reconnecting）
   *  3. 创建 WebSocket 实例，绑定 onopen / onmessage / onerror / onclose
   *  4. 连接成功时：重置重连计数与延迟，启动心跳，发送离线消息队列
   *  5. 连接关闭时（非主动断开）：自动调度重连
   */
  function connect() {
    // 防止重复连接
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return

    intentionalClose = false

    // 区分首次连接与重连
    if (status.value === 'connected') {
      status.value = 'reconnecting'
    } else {
      status.value = 'connecting'
    }
    addEvent(status.value, `连接中: ${url}`)

    // 创建 WebSocket 实例
    try {
      ws = new WebSocket(url, protocols)
    } catch (err) {
      addEvent('error', `创建 WebSocket 失败: ${String(err)}`)
      scheduleReconnect()
      return
    }

    // --- 连接成功回调 ---
    ws.onopen = () => {
      status.value = 'connected'
      addEvent('connected', `连接成功 (第 ${reconnectCount.value + 1} 次尝试)`)

      // 重置重连相关状态
      reconnectCount.value = 0
      currentDelay = reconnectDelay

      // 启动心跳检测
      startHeartbeat()

      // 重连后发送队列中缓存的消息
      while (messageQueue.value.length > 0) {
        const msg = messageQueue.value.shift()!
        ws?.send(msg)
        addEvent('message_sent', `发送缓存消息: ${msg}`)
      }
    }

    // --- 收到消息回调 ---
    ws.onmessage = (e) => {
      // 心跳响应："pong" 仅用于清除超时定时器，不触发业务回调
      if (e.data === 'pong') {
        clearTimeout(heartbeatTimeoutTimer!)
        heartbeatTimeoutTimer = null
        return
      }
      addEvent('message_received', `收到: ${e.data}`)
      onMessage?.(e.data)
    }

    // --- 连接错误回调 ---
    ws.onerror = () => {
      addEvent('error', '连接发生错误')
    }

    // --- 连接关闭回调 ---
    ws.onclose = () => {
      stopHeartbeat()
      status.value = 'disconnected'
      addEvent('disconnected', intentionalClose ? '主动断开连接' : '连接已断开')
      ws = null

      // 非主动断开则自动重连
      if (!intentionalClose) scheduleReconnect()
    }
  }

  /**
   * 调度重连（指数退避策略）
   *
   * - 达到最大重连次数时停止，记录 max_retries 事件
   * - 每次重连延迟翻倍（currentDelay *= 2），上限为 maxReconnectDelay
   */
  function scheduleReconnect() {
    if (reconnectCount.value >= maxReconnectAttempts) {
      addEvent('max_retries', `已达最大重连次数: ${maxReconnectAttempts}`)
      return
    }

    status.value = 'reconnecting'
    reconnectCount.value++
    addEvent('reconnecting', `${reconnectCount.value} 秒后重连...`)

    reconnectTimer = setTimeout(() => {
      connect()
    }, currentDelay)

    // 指数退避：每次延迟翻倍，不超过上限
    currentDelay = Math.min(currentDelay * 2, maxReconnectDelay)
  }

  /**
   * 主动断开连接
   *
   * 标记 intentionalClose = true，确保不会触发自动重连。
   */
  function disconnect() {
    intentionalClose = true
    stopHeartbeat()
    clearTimeout(reconnectTimer!)
    reconnectTimer = null
    ws?.close()
  }

  /**
   * 发送消息
   *
   * - 连接正常（readyState === OPEN）时直接发送
   * - 连接未就绪时，将消息加入离线队列，待重连成功后自动发送
   */
  function send(data: string) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(data)
      addEvent('message_sent', `发送: ${data}`)
    } else {
      messageQueue.value.push(data)
      addEvent('queued', `缓存消息 (连接断开): ${data}`)
    }
  }

  /** 清空事件日志 */
  function clearEvents() {
    events.value = []
  }

  // --- 对外暴露 ---
  // 所有响应式状态使用 readonly 包装，防止外部直接修改

  return {
    status: readonly(status) as Readonly<Ref<WsStatus>>,
    reconnectCount: readonly(reconnectCount),
    messageQueue: readonly(messageQueue),
    events: readonly(events),
    latency: readonly(latency),
    connect,
    disconnect,
    send,
    clearEvents,
  }
}
