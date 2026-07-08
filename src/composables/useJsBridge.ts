/**
 * useJsBridge — 真实 JSBridge 组合式函数
 * ==============================================
 *
 * ## 功能概述
 *
 * 生产环境可用的 JSBridge，支持 4 种桥接策略，自动检测运行环境并选择最合适的通信方式。
 * 浏览器环境优雅降级，输出引导信息辅助开发。
 *
 * ## 支持的桥接策略
 *
 * | 策略 | 检测方式 | 适用平台 | 特点 |
 * |---|---|---|---|
 * | messageHandlers | `window.webkit?.messageHandlers` | iOS WKWebView | 苹果官方推荐，异步 |
 * | javascriptInterface | `window[bridgeName]` | Android WebView | 安卓官方推荐，同步 |
 * | urlScheme | URL 拦截 | 通用（兼容） | iframe 触发，兼容性好 |
 * | prompt | `prompt()` 拦截 | 通用（旧版） | 兼容 UIWebView |
 * | browser | 以上皆不满足 | 浏览器开发 | 优雅降级 + 引导 |
 *
 * ## 使用示例
 *
 * ```typescript
 * const bridge = useJsBridge({ androidBridgeName: 'NativeBridge' })
 *
 * // 自动检测环境，调用对应策略
 * const info = await bridge.call('getDeviceInfo', { key: 'value' })
 *
 * // 监听 Native 事件
 * bridge.on('appState', (data) => console.log(data))
 *
 * // 注册 Handler 供 Native 调用
 * bridge.registerHandler('onShareResult', (res) => { alert(res.message) })
 *
 * // 获取环境信息（Demo 页面展示用）
 * const envInfo = bridge.getEnvironmentInfo()
 * ```
 */

import { ref, readonly, type Ref } from 'vue'

// ============================================================================
// 类型定义
// ============================================================================

/**
 * JSBridge 桥接策略枚举
 * - `messageHandlers`: 通过 window.webkit.messageHandlers 通信（iOS WKWebView）
 * - `javascriptInterface`: 通过 window[bridgeName] 通信（Android WebView）
 * - `urlScheme`: 通过 URL Scheme 拦截通信（通用兼容方案）
 * - `prompt`: 通过 prompt() 拦截通信（旧版兼容方案）
 * - `browser`: 浏览器环境降级
 */
export type BridgeStrategy = 'messageHandlers' | 'javascriptInterface' | 'urlScheme' | 'prompt' | 'browser'

/** 运行时环境 */
export type BridgeEnvironment = 'ios' | 'android' | 'wechat' | 'browser'

/** JSBridge 连接状态 */
export type BridgeStatus = 'initializing' | 'ready' | 'error'

/**
 * JSBridge 配置选项
 */
export interface JsBridgeOptions {
  /**
   * Android WebView 注入的桥接对象名称
   * @default 'NativeBridge'
   */
  androidBridgeName?: string

  /**
   * URL Scheme 前缀
   * @default 'jsbridge'
   */
  urlSchemePrefix?: string

  /**
   * 手动指定桥接策略（不设置则自动检测）
   */
  strategy?: BridgeStrategy

  /**
   * Native 调用超时时间（毫秒）
   * @default 30000
   */
  timeout?: number

  /**
   * 是否在浏览器环境启用模拟模式（返回假数据便于开发调试）
   * @default false
   */
  enableBrowserMock?: boolean
}

/**
 * 调用记录条目
 * 每次 bridge.call() 生成一条记录，用于 Demo 页面展示
 */
export interface BridgeCallRecord {
  /** 调用唯一标识 */
  id: string
  /** 调用的方法名 */
  method: string
  /** 调用参数 */
  params: unknown
  /** 使用的桥接策略 */
  strategy: BridgeStrategy
  /** 调用状态 */
  status: 'pending' | 'success' | 'error'
  /** 成功时的返回值 */
  result?: unknown
  /** 失败时的错误信息 */
  error?: string
  /** 调用发起时间 */
  timestamp: Date
  /** 调用耗时（毫秒） */
  duration?: number
}

/**
 * 环境检测结果
 * 供 Demo 页面展示详细的运行环境信息
 */
export interface EnvironmentInfo {
  /** 检测到的运行时环境 */
  environment: BridgeEnvironment
  /** 当前使用的桥接策略 */
  strategy: BridgeStrategy
  /** User-Agent 字符串 */
  userAgent: string
  /** 平台信息（来自 navigator.platform） */
  platform: string
  /** 各策略接口可用性检测 */
  availableStrategies: {
    /** iOS WKWebView messageHandlers 接口 */
    messageHandlers: boolean
    /** Android @JavascriptInterface 接口 */
    javascriptInterface: boolean
    /** URL Scheme 是否可用（浏览器不支持真实拦截，但可展示机制） */
    urlScheme: boolean
    /** prompt 拦截是否可用 */
    prompt: boolean
  }
  /** Android 桥接对象名称（仅 javascriptInterface 策略） */
  androidBridgeName?: string
  /** URL Scheme 前缀 */
  urlSchemePrefix: string
}

// ============================================================================
// 工具函数
// ============================================================================

/** 自增计数器，用于生成唯一 ID */
let _idCounter = 0

/**
 * 生成唯一 ID
 * 格式: bridge_时间戳_自增序号
 */
function generateId(): string {
  return `bridge_${Date.now()}_${++_idCounter}`
}

/**
 * 生成回调 ID
 * 格式: _cb_时间戳_自增序号
 */
function generateCallbackId(): string {
  return `_cb_${Date.now()}_${++_idCounter}`
}

/**
 * 安全解析 JSON，解析失败返回 null 并打印警告
 */
function safeJsonParse(text: string): unknown | null {
  try {
    return JSON.parse(text)
  } catch {
    console.warn('[JSBridge] JSON 解析失败:', text)
    return null
  }
}

// ============================================================================
// 环境检测
// ============================================================================

/**
 * 检测当前运行时环境
 *
 * 检测优先级:
 * 1. window.webkit?.messageHandlers 存在 → iOS WKWebView
 * 2. window.wx 存在 → 微信小程序/公众号
 * 3. 无法确定 → browser（此时各策略均可尝试但大概率失败）
 *
 * @returns 检测到的环境类型
 */
function detectEnvironment(): BridgeEnvironment {
  if (typeof window === 'undefined') return 'browser'

  // 检测 iOS WKWebView
  const wk = (window as any).webkit
  if (
    wk &&
    wk.messageHandlers &&
    typeof wk.messageHandlers === 'object'
  ) {
    return 'ios'
  }

  // 检测微信环境
  if ((window as any).wx && typeof (window as any).wx === 'object') {
    return 'wechat'
  }

  // Android 通过 userAgent + bridge 对象双重判断
  const ua = navigator.userAgent.toLowerCase()
  const isAndroid = ua.includes('android') || ua.includes('adr')

  // 如果有 Android bridge 对象，确定为 Android
  // bridge 对象名由用户在选项中指定，检测时无法预知
  // 这里通过 userAgent 初步判断
  if (isAndroid) {
    return 'android'
  }

  // iOS 但无 WKWebView（可能是 UIWebView 或其他）
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) {
    return 'ios'
  }

  return 'browser'
}

/**
 * 检测各桥接策略接口的可用性
 *
 * @param androidBridgeName - Android 桥接对象名
 * @returns 各策略可用性状态
 */
function detectAvailableStrategies(androidBridgeName: string): EnvironmentInfo['availableStrategies'] {
  return {
    // iOS WKWebView: window.webkit.messageHandlers 存在
    messageHandlers: !!(
      (window as any).webkit &&
      (window as any).webkit.messageHandlers &&
      typeof (window as any).webkit.messageHandlers === 'object'
    ),
    // Android: window[bridgeName] 注入存在
    javascriptInterface: !!((window as any)[androidBridgeName]),
    // URL Scheme: 始终标记为 true（浏览器可展示机制，但不能真实拦截）
    urlScheme: true,
    // prompt: 始终可用（浏览器中原生 prompt 可用，但 Native 无法拦截）
    prompt: typeof window.prompt === 'function',
  }
}

/**
 * 根据环境自动选择最佳桥接策略
 *
 * 优先级:
 * 1. iOS → messageHandlers
 * 2. Android → javascriptInterface（如果 bridge 对象存在）
 * 3. 兜底 → urlScheme（最通用的兼容方案）
 * 4. 浏览器 → browser（降级模式）
 */
function autoSelectStrategy(
  environment: BridgeEnvironment,
  availableStrategies: EnvironmentInfo['availableStrategies'],
): BridgeStrategy {
  if (environment === 'ios' && availableStrategies.messageHandlers) {
    return 'messageHandlers'
  }
  if (environment === 'android' && availableStrategies.javascriptInterface) {
    return 'javascriptInterface'
  }
  if (availableStrategies.messageHandlers) {
    return 'messageHandlers'
  }
  if (availableStrategies.javascriptInterface) {
    return 'javascriptInterface'
  }
  // 非生产环境，使用 browser 降级
  if (environment === 'browser') {
    return 'browser'
  }
  // 兜底使用 URL Scheme（通用兼容方案）
  return 'urlScheme'
}

// ============================================================================
// URL Scheme 实现
// ============================================================================

/**
 * URL Scheme 调用实现
 *
 * 通过创建隐藏 iframe 修改 src 来触发 WebView 的 URL 拦截。
 * 适用于 iOS UIWebView / WKWebView 和 Android WebView 的通用方案。
 *
 * @param url - 完整的 Scheme URL
 */
function invokeUrlScheme(url: string): void {
  // 方式一：iframe（推荐，不会干扰当前页面导航）
  const iframe = document.createElement('iframe')
  iframe.src = url
  iframe.style.display = 'none'
  document.body.appendChild(iframe)
  // 使用 requestAnimationFrame 确保 iframe 已插入 DOM 后再移除
  requestAnimationFrame(() => {
    document.body.removeChild(iframe)
  })
}

// ============================================================================
// useJsBridge — 主组合式函数
// ============================================================================

/**
 * 创建 JSBridge 通信实例
 *
 * 支持 4 种桥接策略，自动检测运行环境并选择最佳通信方式。
 * 浏览器环境优雅降级，输出引导信息。
 *
 * @param options - 可选配置项
 * @returns JSBridge 实例的响应式状态和操作方法
 *
 * @example
 * ```typescript
 * // 基础用法（自动检测）
 * const bridge = useJsBridge()
 * await bridge.call('getDeviceInfo')
 *
 * // 自定义配置
 * const bridge = useJsBridge({
 *   androidBridgeName: 'AppBridge',
 *   urlSchemePrefix: 'myapp',
 *   timeout: 10000,
 * })
 *
 * // 手动指定策略
 * bridge.setStrategy('urlScheme')
 *
 * // 浏览器环境启用 mock（调试用）
 * const bridge = useJsBridge({ enableBrowserMock: true })
 * ```
 */
export function useJsBridge(options: JsBridgeOptions = {}) {
  // ==========================================================================
  // 配置
  // ==========================================================================

  const {
    androidBridgeName = 'NativeBridge',
    urlSchemePrefix = 'jsbridge',
    timeout = 30000,
    enableBrowserMock = false,
  } = options

  // ==========================================================================
  // 环境检测
  // ==========================================================================

  /** 运行时环境 */
  const environment = detectEnvironment()

  /** 各策略可用性 */
  const availableStrategies = detectAvailableStrategies(androidBridgeName)

  // ==========================================================================
  // 响应式状态
  // ==========================================================================

  /** 当前使用的桥接策略 */
  const strategy = ref<BridgeStrategy>(
    options.strategy ?? autoSelectStrategy(environment, availableStrategies),
  )

  /** 桥接状态 */
  const status = ref<BridgeStatus>('ready')

  /** 调用记录列表（最新在前，最大 50 条） */
  const callLog = ref<BridgeCallRecord[]>([])

  // ==========================================================================
  // 回调管理
  // ==========================================================================

  /**
   * 等待 Native 回调的 Promise 队列
   * - messageHandlers: Native 通过 window.dispatchEvent(CustomEvent) 回调
   * - urlScheme: Native 执行完逻辑后同样通过 CustomEvent 回调
   * - javascriptInterface/prompt: 同步返回，不需要此机制
   *
   * Map<callbackId, { resolve, reject, timer }>
   */
  const pendingCallbacks = new Map<string, {
    resolve: (value: unknown) => void
    reject: (reason: unknown) => void
    timer: ReturnType<typeof setTimeout>
    method: string
  }>()

  /**
   * Native 事件监听器注册表
   * Map<事件类型, Set<回调函数>>
   */
  const eventListeners = new Map<string, Set<(data: unknown) => void>>()

  // ==========================================================================
  // 回调监听器安装
  // ==========================================================================

  /**
   * 监听来自 Native 的回调事件
   *
   * 对于 messageHandlers 和 urlScheme 等异步策略，
   * Native 执行完逻辑后会通过 window.dispatchEvent(new CustomEvent(callbackId, { detail: result }))
   * 的方式通知 JS 侧。此函数安装全局监听器。
   */
  function setupCallbackListener(): void {
    window.addEventListener('_bridge_callback', ((event: CustomEvent) => {
      const { callbackId, result, error } = event.detail || {}
      if (!callbackId) return

      const pending = pendingCallbacks.get(callbackId)
      if (!pending) return

      clearTimeout(pending.timer)
      pendingCallbacks.delete(callbackId)

      if (error) {
        pending.reject(new Error(error))
      } else {
        pending.resolve(result)
      }
    }) as EventListener)
  }

  // 安装回调监听器
  setupCallbackListener()

  // ==========================================================================
  // 日志管理
  // ==========================================================================

  /** 最大日志条数 */
  const MAX_LOG_SIZE = 50

  /**
   * 向调用日志中添加一条记录
   */
  function addCallRecord(record: BridgeCallRecord): void {
    callLog.value.unshift(record)
    if (callLog.value.length > MAX_LOG_SIZE) {
      callLog.value.pop()
    }
  }

  /**
   * 更新调用记录的状态
   */
  function updateCallRecord(id: string, updates: Partial<BridgeCallRecord>): void {
    const record = callLog.value.find((r) => r.id === id)
    if (record) {
      Object.assign(record, updates)
    }
  }

  // ==========================================================================
  // 核心：call 方法（4 种策略实现）
  // ==========================================================================

  /**
   * 通过 messageHandlers 策略调用 Native 方法
   *
   * 工作原理:
   * 1. 生成 callbackId，将 Promise resolve/reject 存入 pendingCallbacks
   * 2. 通过 window.webkit.messageHandlers[method].postMessage() 发送消息
   * 3. Native 端接收到消息后执行对应逻辑
   * 4. Native 通过 window.dispatchEvent(new CustomEvent('_bridge_callback', { detail: { callbackId, result } })) 回调
   * 5. pendingCallbacks 中的 resolve 被触发，Promise 完成
   *
   * @param method - 方法名（对应 WKUserContentController 注册的 handler name）
   * @param params - 调用参数
   * @param callbackId - 回调 ID
   * @returns Promise，解析为 Native 返回的结果
   */
  function callViaMessageHandlers(method: string, params: unknown, callbackId: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      // 设置超时保护
      const timer = setTimeout(() => {
        pendingCallbacks.delete(callbackId)
        reject(new Error(`[JSBridge] Native 调用超时: ${method} (${timeout}ms)`))
      }, timeout)

      // 注册回调到等待队列
      pendingCallbacks.set(callbackId, { resolve, reject, timer, method })

      try {
        // 通过 iOS WKWebView 的 messageHandlers 发送消息
        (window as any).webkit.messageHandlers[method].postMessage({
          ...(params as Record<string, unknown> ?? {}),
          _callbackId: callbackId,
        })
      } catch (err) {
        clearTimeout(timer)
        pendingCallbacks.delete(callbackId)
        reject(new Error(`[JSBridge] messageHandlers 调用失败 [${method}]: ${err}`))
      }
    })
  }

  /**
   * 通过 @JavascriptInterface 策略调用 Native 方法
   *
   * 工作原理:
   * 1. 直接调用 window[bridgeName].call(method, jsonParams)
   * 2. Android WebView 的 @JavascriptInterface 注解方法同步执行
   * 3. 返回 JSON 字符串，JS 侧解析
   *
   * @param method - 方法名
   * @param params - 调用参数（序列化为 JSON）
   * @returns Promise，解析为 Native 返回的结果
   */
  function callViaJavascriptInterface(method: string, params: unknown): Promise<unknown> {
    return new Promise((resolve, reject) => {
      try {
        const bridgeObj = (window as any)[androidBridgeName]
        if (!bridgeObj || typeof bridgeObj.call !== 'function') {
          reject(new Error(`[JSBridge] Android 桥接对象未找到: window.${androidBridgeName}.call`))
          return
        }

        // Android @JavascriptInterface 方法同步调用
        const resultJson = bridgeObj.call(method, JSON.stringify(params ?? {}))

        if (typeof resultJson === 'string') {
          const result = safeJsonParse(resultJson)
          resolve(result)
        } else {
          // 某些实现可能直接返回对象
          resolve(resultJson)
        }
      } catch (err) {
        reject(new Error(`[JSBridge] @JavascriptInterface 调用失败 [${method}]: ${err}`))
      }
    })
  }

  /**
   * 通过 URL Scheme 策略调用 Native 方法
   *
   * 工作原理:
   * 1. 生成 callbackId，将 Promise resolve/reject 存入 pendingCallbacks
   * 2. 创建隐藏 iframe，src 设为 jsbridge://method/encodedParams?callbackId=xxx
   * 3. Native 端 WKNavigationDelegate / shouldOverrideUrlLoading 拦截
   * 4. Native 解析 URL，执行逻辑
   * 5. Native 通过 window.dispatchEvent(CustomEvent) 回调结果
   *
   * @param method - 方法名
   * @param params - 调用参数（URL 编码后拼接到 URL）
   * @param callbackId - 回调 ID
   * @returns Promise，解析为 Native 返回的结果
   */
  function callViaUrlScheme(method: string, params: unknown, callbackId: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      // 设置超时保护
      const timer = setTimeout(() => {
        pendingCallbacks.delete(callbackId)
        reject(new Error(`[JSBridge] URL Scheme 调用超时: ${method} (${timeout}ms)`))
      }, timeout)

      // 注册回调到等待队列
      pendingCallbacks.set(callbackId, { resolve, reject, timer, method })

      try {
        // 构建 URL: jsbridge://method/encodedData?callbackId=xxx
        const paramsStr = encodeURIComponent(JSON.stringify(params ?? {}))
        const url = `${urlSchemePrefix}://${method}/${paramsStr}?_cb=${callbackId}`

        // 通过 iframe 触发 URL 导航
        invokeUrlScheme(url)
      } catch (err) {
        clearTimeout(timer)
        pendingCallbacks.delete(callbackId)
        reject(new Error(`[JSBridge] URL Scheme 调用失败 [${method}]: ${err}`))
      }
    })
  }

  /**
   * 通过 prompt 策略调用 Native 方法
   *
   * 工作原理:
   * 1. JS 调用 window.prompt(jsonString)
   * 2. Native WebChromeClient.onJsPrompt 拦截
   * 3. Native 解析 JSON，执行逻辑，返回结果 JSON
   * 4. JS 侧解析返回的 JSON
   *
   * 注意: prompt 会阻塞 JS 线程，不适合耗时操作。
   * 仅推荐在 iOS UIWebView 等不支持 messageHandlers 的旧环境使用。
   *
   * @param method - 方法名
   * @param params - 调用参数
   * @returns Promise，解析为 Native 返回的结果
   */
  function callViaPrompt(method: string, params: unknown): Promise<unknown> {
    return new Promise((resolve, reject) => {
      try {
        const message = JSON.stringify({
          method,
          params: params ?? {},
          _callbackId: generateCallbackId(),
        })

        // prompt 是同步的，会阻塞直到用户（或 Native）返回
        const resultStr = window.prompt(message)

        if (resultStr === null) {
          // 用户取消（或 Native 未拦截）
          reject(new Error(`[JSBridge] prompt 被取消或未拦截 [${method}]`))
          return
        }

        const result = safeJsonParse(resultStr)
        resolve(result)
      } catch (err) {
        reject(new Error(`[JSBridge] prompt 调用失败 [${method}]: ${err}`))
      }
    })
  }

  /**
   * 浏览器环境降级处理
   *
   * 在浏览器中无法调用真实 Native 接口，输出引导信息帮助开发者定位问题。
   * 如果 enableBrowserMock 为 true，返回模拟数据便于页面开发和调试。
   *
   * @param method - 方法名
   * @param params - 调用参数
   * @returns Promise，解析为引导信息或模拟数据
   */
  function callViaBrowser(method: string, params: unknown): Promise<unknown> {
    return new Promise((_resolve, reject) => {
      const msg = [
        `[JSBridge] 当前运行在浏览器环境，无法调用真实 Native 接口。`,
        `  方法: ${method}`,
        `  参数: ${JSON.stringify(params)}`,
        `  请使用真机或模拟器在 WebView 中测试。`,
        ``,
        `  ├─ iOS 集成: WKUserContentController addScriptMessageHandler`,
        `  ├─ Android 集成: WebView addJavascriptInterface`,
        `  ├─ URL Scheme: WKNavigationDelegate / shouldOverrideUrlLoading`,
        `  └─ prompt: WebChromeClient onJsPrompt`,
      ].join('\n')

      console.warn(msg)

      if (enableBrowserMock) {
        // 模拟模式：返回假数据便于开发
        console.warn(`[JSBridge] enableBrowserMock=true，返回模拟数据`)
        _resolve({
          _mock: true,
          _message: `浏览器模拟模式 — 该方法应在 WebView 中真实调用`,
          method,
          params,
          environment: 'browser',
        })
      } else {
        reject(new Error(`[JSBridge] 浏览器环境无法调用 Native 方法: ${method}。${msg}`))
      }
    })
  }

  // ==========================================================================
  // 公开 API
  // ==========================================================================

  /**
   * 调用 Native 方法
   *
   * 核心的 JS → Native 调用接口。根据当前策略自动路由到对应的实现：
   *
   * | 策略 | 机制 | 回调方式 |
   * |---|---|---|
   * | messageHandlers | `webkit.messageHandlers[name].postMessage()` | CustomEvent 异步 |
   * | javascriptInterface | `window[bridgeName].call()` | 同步返回 |
   * | urlScheme | iframe.src = `jsbridge://...` | CustomEvent 异步 |
   * | prompt | `prompt(JSON.stringify(...))` | 同步返回 |
   * | browser | 控制台引导 | reject 或 mock |
   *
   * @param method - Native 方法名（需与 Native 端约定一致）
   * @param params - 调用参数（可选，会被序列化传递给 Native）
   * @returns Promise<T>，解析为 Native 返回的结果
   *
   * @example
   * ```typescript
   * // 获取设备信息（无参数）
   * const info = await bridge.call('getDeviceInfo')
   * console.log(info)
   *
   * // 显示 Toast（带参数）
   * await bridge.call('showToast', { message: 'Hello!', duration: 2000 })
   *
   * // 调用扫码
   * const result = await bridge.call('scanQRCode')
   * ```
   */
  async function call<T = unknown>(method: string, params?: unknown): Promise<T> {
    const currentStrategy = strategy.value
    const startTime = Date.now()

    // 创建调用记录
    const record: BridgeCallRecord = {
      id: generateId(),
      method,
      params,
      strategy: currentStrategy,
      status: 'pending',
      timestamp: new Date(),
    }
    addCallRecord(record)

    status.value = 'initializing'

    try {
      let result: unknown

      // 根据当前策略路由到对应的实现
      switch (currentStrategy) {
        case 'messageHandlers': {
          const callbackId = generateCallbackId()
          result = await callViaMessageHandlers(method, params, callbackId)
          break
        }
        case 'javascriptInterface': {
          result = await callViaJavascriptInterface(method, params)
          break
        }
        case 'urlScheme': {
          const callbackId = generateCallbackId()
          result = await callViaUrlScheme(method, params, callbackId)
          break
        }
        case 'prompt': {
          result = await callViaPrompt(method, params)
          break
        }
        case 'browser':
        default: {
          result = await callViaBrowser(method, params)
          break
        }
      }

      // 更新调用记录为成功
      updateCallRecord(record.id, {
        status: 'success',
        result,
        duration: Date.now() - startTime,
      })
      status.value = 'ready'

      return result as T
    } catch (err: any) {
      // 更新调用记录为失败
      updateCallRecord(record.id, {
        status: 'error',
        error: err.message,
        duration: Date.now() - startTime,
      })
      status.value = 'error'

      throw err
    }
  }

  /**
   * 监听 Native 事件
   *
   * 通过 window.addEventListener 监听 Native 侧派发的事件。
   * Native 端调用 window.dispatchEvent(new CustomEvent(eventName, { detail: data })) 来触发。
   *
   * @param event - 事件名称（Native 端需使用相同名称派发 CustomEvent）
   * @param callback - 事件回调，接收 Native 传入的数据
   *
   * @example
   * ```typescript
   * // 监听 App 前后台切换
   * bridge.on('appState', (data: any) => {
   *   console.log('App 状态:', data.state)
   * })
   *
   * // 监听网络变化
   * bridge.on('networkChange', (data: any) => {
   *   console.log('网络变为:', data.type)
   * })
   *
   * // 监听物理返回键
   * bridge.on('backButton', () => {
   *   router.back()
   * })
   * ```
   */
  function on(event: string, callback: (data: unknown) => void): void {
    // 注册到内部监听器注册表（便于管理）
    if (!eventListeners.has(event)) {
      eventListeners.set(event, new Set())
    }
    eventListeners.get(event)!.add(callback)

    // 通过 window 自定义事件监听 Native 事件
    // Native 端通过 window.dispatchEvent(new CustomEvent(event, { detail: data })) 触发
    const handler = (event: Event) => {
      callback((event as CustomEvent).detail ?? (event as CustomEvent).detail)
    }
    // 将 handler 挂载到 callback 上，便于 off 时移除
    ;(callback as any)._nativeHandler = handler
    window.addEventListener(event, handler)
  }

  /**
   * 取消监听 Native 事件
   *
   * @param event - 事件名称
   * @param callback - 要移除的回调函数（必须是传入 on() 的同一个引用）
   *
   * @example
   * ```typescript
   * const handler = (data) => console.log(data)
   * bridge.on('appState', handler)
   * // ... 取消监听
   * bridge.off('appState', handler)
   * ```
   */
  function off(event: string, callback: (data: unknown) => void): void {
    // 从监听器注册表中移除
    const listeners = eventListeners.get(event)
    if (listeners) {
      listeners.delete(callback)
      if (listeners.size === 0) {
        eventListeners.delete(event)
      }
    }

    // 移除 window 事件监听
    const handler = (callback as any)._nativeHandler
    if (handler) {
      window.removeEventListener(event, handler)
      delete (callback as any)._nativeHandler
    }
  }

  /**
   * 注册具名 Handler，供 Native 侧主动调用
   *
   * 这是 Native → JS 主动通信的关键接口。JS 将回调函数挂载到 window 对象上，
   * Native 端可以通过 evaluateJavascript / WKWebView evaluateJavaScript 等方式
   * 直接调用 window[handlerName](params)。
   *
   * 典型场景:
   * - 分享完成后 Native 回调分享结果
   * - 扫码后 Native 返回扫码内容
   * - 支付完成后 Native 告知支付状态
   * - 权限请求后 Native 告知授权结果
   *
   * @param name - Handler 名称（挂载到 window[name]，需与 Native 端约定一致）
   * @param callback - 处理函数，接收 Native 传入的参数，可返回值
   *
   * @example
   * ```typescript
   * // 注册分享结果回调
   * bridge.registerHandler('onShareResult', (result: any) => {
   *   if (result.success) {
   *     alert(`分享成功到 ${result.platform}`)
   *   }
   *   return { handled: true }
   * })
   * ```
   *
   * @remarks
   * Native 端调用方式:
   * - iOS: `webView.evaluateJavaScript("window.onShareResult(#{json})")`
   * - Android: `webView.evaluateJavascript("window.onShareResult(#{json})", null)`
   */
  function registerHandler(name: string, callback: (params: unknown) => unknown): void {
    if (typeof window === 'undefined') return

    // 挂载到 window 上，Native 可直接调用
    (window as any)[name] = (params: unknown) => {
      try {
        return callback(params)
      } catch (err) {
        console.error(`[JSBridge] Handler 执行错误 [${name}]:`, err)
        return { error: `Handler execution failed: ${err}` }
      }
    }
  }

  /**
   * 取消注册具名 Handler
   *
   * 从 window 上移除已注册的 Handler，避免 Native 端误调用。
   *
   * @param name - 要取消注册的 Handler 名称
   */
  function unregisterHandler(name: string): void {
    if (typeof window === 'undefined') return
    delete (window as any)[name]
  }

  /**
   * 手动设置桥接策略
   *
   * 覆盖自动检测的结果，强制使用指定的桥接策略。
   * 通常在自动检测不准确或需要测试特定策略时使用。
   *
   * @param s - 要使用的桥接策略
   *
   * @example
   * ```typescript
   * // 强制使用 URL Scheme
   * bridge.setStrategy('urlScheme')
   *
   * // 强制使用 prompt
   * bridge.setStrategy('prompt')
   * ```
   */
  function setStrategy(s: BridgeStrategy): void {
    strategy.value = s
    console.info(`[JSBridge] 桥接策略已切换为: ${s}`)
  }

  /**
   * 获取详细的运行环境信息
   *
   * 返回当前运行环境的完整检测结果，包括平台信息、各策略接口可用性等。
   * 主要用于 Demo 页面展示和环境调试。
   *
   * @returns 环境信息对象
   */
  function getEnvironmentInfo(): EnvironmentInfo {
    return {
      environment,
      strategy: strategy.value,
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      availableStrategies: { ...availableStrategies },
      androidBridgeName: environment === 'android' ? androidBridgeName : undefined,
      urlSchemePrefix,
    }
  }

  /**
   * 清空调用日志
   */
  function clearLogs(): void {
    callLog.value = []
  }

  /**
   * 获取支持的桥接策略列表（供 UI 选择器使用）
   */
  function getStrategies(): { value: BridgeStrategy; label: string; available: boolean }[] {
    return [
      {
        value: 'messageHandlers',
        label: 'messageHandlers (iOS WKWebView)',
        available: availableStrategies.messageHandlers,
      },
      {
        value: 'javascriptInterface',
        label: `@JavascriptInterface (window.${androidBridgeName})`,
        available: availableStrategies.javascriptInterface,
      },
      {
        value: 'urlScheme',
        label: `URL Scheme (${urlSchemePrefix}://)`,
        available: true,
      },
      {
        value: 'prompt',
        label: 'prompt 拦截',
        available: availableStrategies.prompt,
      },
      {
        value: 'browser',
        label: '浏览器降级模式',
        available: environment === 'browser',
      },
    ]
  }

  // ==========================================================================
  // 返回值
  // ==========================================================================

  return {
    // --- 响应式状态 ---
    /** 当前使用的桥接策略 */
    strategy: readonly(strategy) as Ref<BridgeStrategy>,
    /** 桥接连接状态 */
    status: readonly(status) as Ref<BridgeStatus>,
    /** JS → Native 调用记录（最新在前） */
    callLog: readonly(callLog) as Ref<BridgeCallRecord[]>,

    // --- 核心 API ---
    /** 调用 Native 方法 */
    call,
    /** 监听 Native 事件 */
    on,
    /** 取消监听 Native 事件 */
    off,
    /** 注册 Handler 供 Native 调用 */
    registerHandler,
    /** 取消注册 Handler */
    unregisterHandler,

    // --- 工具方法 ---
    /** 手动设置桥接策略 */
    setStrategy,
    /** 获取环境信息 */
    getEnvironmentInfo,
    /** 获取支持的策略列表 */
    getStrategies,
    /** 清空调用日志 */
    clearLogs,
  }
}
