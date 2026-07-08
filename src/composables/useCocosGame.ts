/**
 * useCocosGame — Cocos HTML5 游戏宿主管理组合式函数
 *
 * 封装在 WebView/iframe 中嵌入 Cocos Creator 构建产物的完整生命周期：
 * 加载 → 就绪 → 游戏中 → 暂停 → 恢复 → 结束
 *
 * 通过 postMessage 与游戏内通讯，支持：
 * - 生命周期控制：load / pause / resume / reset
 * - 事件监听：游戏就绪、配对事件、游戏结束、状态同步
 * - 通信日志：自动记录每条收发的 postMessage
 *
 * @example
 * ```ts
 * const game = useCocosGame()
 * const iframeRef = ref<HTMLIFrameElement>()
 *
 * game.onEvent((event) => {
 *   if (event.type === 'game-ready') console.log('游戏已就绪')
 * })
 *
 * game.load(iframeRef)
 * game.pause()
 * game.resume()
 * ```
 */

import { ref, computed, readonly, type Ref, type ComputedRef } from 'vue'

// ============================================================
// 类型定义
// ============================================================

/** 游戏阶段 */
export type GamePhase =
  | 'idle'      // 未加载
  | 'loading'   // 模拟 Cocos 引擎加载中
  | 'ready'     // 游戏就绪，可互动
  | 'playing'   // 游戏中（用户正在操作）
  | 'paused'    // 已暂停
  | 'ended'     // 游戏结束（通关）

/** 游戏事件类型 */
export type GameEventType =
  | 'game-mounted'    // 游戏 iframe 挂载完成
  | 'game-ready'      // 游戏加载完成，可交互
  | 'game-match'      // 翻牌匹配
  | 'game-complete'   // 游戏通关
  | 'game-paused'     // 游戏暂停
  | 'game-resumed'    // 游戏恢复
  | 'game-reset'      // 游戏重置
  | 'game-state'      // 状态快照

/** 游戏事件载荷 */
export interface GameEvent {
  type: GameEventType
  payload: Record<string, unknown>
  timestamp: number
}

/** 通信日志条目 */
export interface CommLog {
  direction: 'send' | 'receive'
  message: string
  timestamp: number
}

/** 游戏状态快照 */
export interface GameStateSnapshot {
  score: number
  moves: number
  seconds: number
  matchedPairs: number
  totalPairs: number
  isPaused: boolean
  isGameOver: boolean
}

/** GameComplete 事件回调 */
export type GameEventHandler = (event: GameEvent) => void

// ============================================================
// Composable
// ============================================================

export function useCocosGame() {
  // ── 响应式状态 ──
  const phase = ref<GamePhase>('idle')
  const score = ref(0)
  const moves = ref(0)
  const elapsedTime = ref(0) // 秒
  const matchedPairs = ref(0)
  const totalPairs = ref(4)
  const commLogs = ref<CommLog[]>([])
  const error = ref<string | null>(null)
  const loadProgress = ref(0)

  // ── 内部非响应式状态 ──
  let iframeElement: HTMLIFrameElement | null = null
  let messageHandler: ((event: MessageEvent) => void) | null = null
  let eventHandlers: Set<GameEventHandler> = new Set()
  let timerInterval: ReturnType<typeof setInterval> | null = null

  // ── 工具方法 ──
  function addLog(direction: 'send' | 'receive', message: string) {
    const log: CommLog = {
      direction,
      message,
      timestamp: Date.now(),
    }
    commLogs.value = [log, ...commLogs.value].slice(0, 200)
  }

  function startTimer() {
    stopTimer()
    timerInterval = setInterval(() => {
      if (phase.value === 'playing') {
        elapsedTime.value++
      }
    }, 1000)
  }

  function stopTimer() {
    if (timerInterval !== null) {
      clearInterval(timerInterval)
      timerInterval = null
    }
  }

  // ── 向游戏发送消息 ──
  function postToGame(action: string, payload: Record<string, unknown> = {}) {
    if (!iframeElement?.contentWindow) {
      console.warn('[useCocosGame] iframe 尚未就绪，无法发送消息')
      return
    }
    const msg = JSON.stringify({
      source: 'cocos-host',
      action,
      payload,
      timestamp: Date.now(),
    })
    iframeElement.contentWindow.postMessage(JSON.parse(msg), '*')
    addLog('send', `action: ${action}${Object.keys(payload).length ? ', ' + JSON.stringify(payload) : ''}`)
  }

  // ── 接收游戏消息 ──
  function onWindowMessage(event: MessageEvent) {
    const data = event.data
    if (!data || data.source !== 'cocos-game') return

    addLog('receive', `${data.type} ${JSON.stringify(data.payload || {})}`)

    const gameEvent: GameEvent = {
      type: data.type,
      payload: data.payload || {},
      timestamp: data.timestamp || Date.now(),
    }

    // 更新状态
    switch (data.type) {
      case 'game-mounted':
        phase.value = 'loading'
        loadProgress.value = 0
        break

      case 'game-ready':
        phase.value = 'ready'
        loadProgress.value = 100
        totalPairs.value = data.payload.totalCards ? data.payload.totalCards / 2 : 4
        break

      case 'game-match':
        phase.value = 'playing'
        score.value = data.payload.score ?? score.value
        moves.value = data.payload.moves ?? moves.value
        matchedPairs.value = data.payload.matchedPairs ?? matchedPairs.value
        break

      case 'game-complete':
        phase.value = 'ended'
        score.value = data.payload.score ?? score.value
        moves.value = data.payload.moves ?? moves.value
        elapsedTime.value = data.payload.time ?? elapsedTime.value
        stopTimer()
        break

      case 'game-paused':
        phase.value = 'paused'
        break

      case 'game-resumed':
        phase.value = 'playing'
        break

      case 'game-reset':
        phase.value = 'ready'
        score.value = 0
        moves.value = 0
        elapsedTime.value = 0
        matchedPairs.value = 0
        startTimer()
        break

      case 'game-state':
        const s = data.payload as GameStateSnapshot
        score.value = s.score ?? score.value
        moves.value = s.moves ?? moves.value
        elapsedTime.value = s.seconds ?? elapsedTime.value
        matchedPairs.value = s.matchedPairs ?? matchedPairs.value
        totalPairs.value = s.totalPairs ?? totalPairs.value
        if (s.isGameOver) phase.value = 'ended'
        else if (s.isPaused) phase.value = 'paused'
        else phase.value = 'playing'
        break
    }

    // 通知外部监听器
    eventHandlers.forEach((handler) => handler(gameEvent))
  }

  // ── 公共 API ──

  /**
   * 加载游戏到指定的 iframe 元素
   * @param iframeRef iframe 元素的 ref
   * @param url 游戏 URL，默认 /cocos-game/index.html
   */
  function load(iframeRef: Ref<HTMLIFrameElement | null>, url = '/cocos-game/index.html') {
    if (!iframeRef.value) {
      error.value = 'iframe 元素不存在'
      return
    }

    cleanup()
    iframeElement = iframeRef.value

    // 注册窗口消息监听
    messageHandler = onWindowMessage
    window.addEventListener('message', messageHandler)

    // 设置 iframe src
    phase.value = 'loading'
    loadProgress.value = 0
    score.value = 0
    moves.value = 0
    elapsedTime.value = 0
    matchedPairs.value = 0
    iframeElement.src = url

    addLog('send', 'iframe.src = ' + url)
  }

  /**
   * 开始游戏（用户主动点击"开始"后调用）
   */
  function startPlaying() {
    if (phase.value === 'ready') {
      phase.value = 'playing'
      startTimer()
      // 向游戏发送 focus 信号（游戏已在 iframe 中运行）
      postToGame('resume')
    }
  }

  /**
   * 暂停游戏
   */
  function pause() {
    if (phase.value === 'playing') {
      postToGame('pause')
    }
  }

  /**
   * 恢复游戏
   */
  function resume() {
    if (phase.value === 'paused') {
      postToGame('resume')
    }
  }

  /**
   * 重置游戏
   */
  function reset() {
    postToGame('reset')
    score.value = 0
    moves.value = 0
    elapsedTime.value = 0
    matchedPairs.value = 0
    phase.value = 'ready'
    startTimer()
  }

  /**
   * 请求游戏当前状态快照
   */
  function requestState() {
    postToGame('get-state')
  }

  /**
   * 注册游戏事件监听
   */
  function onEvent(handler: GameEventHandler) {
    eventHandlers.add(handler)
    return () => {
      eventHandlers.delete(handler)
    }
  }

  /**
   * 清空通信日志
   */
  function clearLogs() {
    commLogs.value = []
  }

  /**
   * 格式化经过时间
   */
  function formatTime(seconds: number): string {
    if (seconds < 60) return seconds + 's'
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}m${s.toString().padStart(2, '0')}s`
  }

  /**
   * 清理资源
   */
  function cleanup() {
    stopTimer()
    if (messageHandler) {
      window.removeEventListener('message', messageHandler)
      messageHandler = null
    }
    iframeElement = null
    eventHandlers.clear()
  }

  const formattedTime = computed(() => formatTime(elapsedTime.value))

  return {
    // 响应式状态
    phase: readonly(phase),
    score: readonly(score),
    moves: readonly(moves),
    elapsedTime: readonly(elapsedTime),
    formattedTime: readonly(formattedTime) as unknown as ComputedRef<string>,
    matchedPairs: readonly(matchedPairs),
    totalPairs: readonly(totalPairs),
    commLogs: readonly(commLogs),
    error: readonly(error),
    loadProgress: readonly(loadProgress),

    // 方法
    load,
    startPlaying,
    pause,
    resume,
    reset,
    requestState,
    onEvent,
    clearLogs,
    cleanup,
  }
}
