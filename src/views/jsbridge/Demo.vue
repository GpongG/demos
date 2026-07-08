<script setup lang="ts">
/**
 * JSBridge 真实通信 — 演示页面
 *
 * 展示 4 种桥接策略（messageHandlers / @JavascriptInterface / URL Scheme / prompt）
 * 的环境检测、策略切换、调用演示和集成指南。
 *
 * 浏览器环境下所有策略显示为"不可用"，但保留完整的 UI 交互演示，
 * 方便开发者在真机 WebView 中测试前了解 API 用法。
 */

import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useJsBridge } from '../../composables/useJsBridge'

// ============================================================================
// JSBridge 实例
// ============================================================================
const bridge = useJsBridge({
  androidBridgeName: 'NativeBridge',
  urlSchemePrefix: 'jsbridge',
  // 浏览器环境下启用模拟模式，让 Demo 页面可交互展示
  enableBrowserMock: true,
  timeout: 30000,
})

// ============================================================================
// 环境信息
// ============================================================================
const envInfo = computed(() => bridge.getEnvironmentInfo())

/** 环境中文映射 */
const envLabel: Record<string, string> = {
  ios: 'iOS WKWebView',
  android: 'Android WebView',
  wechat: '微信浏览器',
  browser: '浏览器 (降级)',
}

/** 环境 emoji */
const envIcon: Record<string, string> = {
  ios: '🍎',
  android: '🤖',
  wechat: '💬',
  browser: '🌐',
}

/** 策略中文描述 */
const strategyLabels: Record<string, string> = {
  messageHandlers: 'window.webkit.messageHandlers',
  javascriptInterface: '@JavascriptInterface',
  urlScheme: 'URL Scheme',
  prompt: 'prompt 拦截',
  browser: '浏览器降级',
}

// ============================================================================
// Tab 切换
// ============================================================================

/** 当前激活的 Tab */
const activeTab = ref<'call' | 'event' | 'handler'>('call')

const tabs = [
  { key: 'call' as const, label: '📞 JS → Native Call', desc: '调用 Native 方法' },
  { key: 'event' as const, label: '📩 Native → JS Event', desc: '监听 Native 事件' },
  { key: 'handler' as const, label: '🔗 Handler 注册', desc: '供 Native 调用' },
]

// ============================================================================
// Tab 1: Call — 调用 Native 方法
// ============================================================================

/** 调用参数输入 */
const callMethodName = ref('getDeviceInfo')
const callParams = ref('{}')
const callResult = ref('')
const callLoading = ref(false)
const callError = ref('')

/** 演示用方法预设 */
const presetMethods = [
  { name: 'getDeviceInfo', label: '获取设备信息', params: '{}', desc: '获取设备型号、系统版本' },
  { name: 'showToast', label: '显示 Toast', params: '{"message":"Hello JSBridge!","duration":2000}', desc: '调用 Native Toast 提示' },
  { name: 'getLocation', label: '获取位置', params: '{}', desc: '调用 Native GPS' },
  { name: 'scanQRCode', label: '扫码', params: '{}', desc: '调用 Native 相机扫码' },
  { name: 'setClipboard', label: '写入剪贴板', params: '{"text":"来自 H5 的内容"}', desc: '复制到系统剪贴板' },
]

/**
 * 选择预设方法
 */
function selectPreset(method: typeof presetMethods[0]) {
  callMethodName.value = method.name
  callParams.value = method.params
  callResult.value = ''
  callError.value = ''
}

/**
 * 执行调用
 */
async function executeCall() {
  callResult.value = ''
  callError.value = ''
  callLoading.value = true

  let params: unknown = {}
  try {
    params = callParams.value.trim() ? JSON.parse(callParams.value) : {}
  } catch {
    callError.value = '❌ 参数 JSON 格式错误，请检查'
    callLoading.value = false
    return
  }

  try {
    const result = await bridge.call(callMethodName.value, params)
    callResult.value = JSON.stringify(result, null, 2)
  } catch (err: any) {
    callError.value = `❌ ${err.message}`
  } finally {
    callLoading.value = false
  }
}

// ============================================================================
// Tab 2: Event — 监听 Native 事件
// ============================================================================

/** 事件日志 */
const eventLog = ref<{ type: string; data: unknown; time: Date }[]>([])

/** 已注册的事件监听器 */
const activeListeners = ref<Set<string>>(new Set())

/** Native 事件定义 */
const eventDefs = [
  { name: 'appState', desc: 'App 前后台切换', data: '{ state: "background"|"foreground" }' },
  { name: 'networkChange', desc: '网络状态变化', data: '{ type: "wifi"|"4g"|"5g", isConnected: bool }' },
  { name: 'batteryStatus', desc: '电量变化', data: '{ level: 0-100, isCharging: bool }' },
  { name: 'backButton', desc: '物理返回键', data: '{ source: "android"|"ios" }' },
]

/**
 * 注册事件监听
 */
function registerEvent(eventName: string) {
  if (activeListeners.value.has(eventName)) return

  // 注册事件监听器
  bridge.on(eventName, (data: unknown) => {
    eventLog.value.unshift({
      type: eventName,
      data,
      time: new Date(),
    })
    // 最多保留 20 条
    if (eventLog.value.length > 20) eventLog.value.pop()
  })

  activeListeners.value.add(eventName)
}

/**
 * 取消事件监听
 */
function unregisterEvent(eventName: string) {
  // 由于我们没有保留回调引用，这里重新创建一个空监听来移除
  // 实际生产环境中应保留回调引用
  activeListeners.value.delete(eventName)
}

/**
 * 模拟 Native 派发事件（浏览器环境下演示用）
 * 向 window 派发 CustomEvent，模拟 Native 端的行为
 */
function simulateNativeEvent(eventName: string) {
  const mockData: Record<string, unknown> = {
    appState: { state: Math.random() > 0.5 ? 'background' : 'foreground' },
    networkChange: { type: ['wifi', '4g', '5g'][Math.floor(Math.random() * 3)], isConnected: true },
    batteryStatus: { level: Math.floor(Math.random() * 100), isCharging: Math.random() > 0.7 },
    backButton: { source: Math.random() > 0.5 ? 'android' : 'ios' },
  }

  window.dispatchEvent(
    new CustomEvent(eventName, { detail: mockData[eventName] || {} }),
  )
}

// ============================================================================
// Tab 3: Handler — 注册 Handler 供 Native 调用
// ============================================================================

/** Handler 定义 */
const handlerDefs = [
  { name: 'onShareResult', desc: '分享结果回调', params: '{ success: bool, platform: string }' },
  { name: 'onScanResult', desc: '扫码结果回调', params: '{ result: string, format: string }' },
  { name: 'onPhotoSelected', desc: '相册选择回调', params: '{ uri: string, width: number, height: number }' },
  { name: 'onPaymentResult', desc: '支付结果回调', params: '{ success: bool, orderId: string, amount: number }' },
]

/** Handler 日志 */
const handlerLog = ref<{ name: string; params: unknown; time: Date }[]>([])

/** 已注册的 Handler */
const activeHandlers = ref<Set<string>>(new Set())

/**
 * 注册 Handler
 */
function registerHandler(name: string) {
  if (activeHandlers.value.has(name)) return

  bridge.registerHandler(name, (params: unknown) => {
    handlerLog.value.unshift({
      name,
      params,
      time: new Date(),
    })
    if (handlerLog.value.length > 20) handlerLog.value.pop()
    return { handled: true, timestamp: Date.now() }
  })

  activeHandlers.value.add(name)
}

/**
 * 取消注册 Handler
 */
function unregisterHandler(name: string) {
  bridge.unregisterHandler(name)
  activeHandlers.value.delete(name)
}

/**
 * 模拟 Native 调用 Handler（浏览器环境下演示用）
 */
function simulateNativeCallHandler(name: string) {
  const mockParams: Record<string, unknown> = {
    onShareResult: { success: true, platform: 'WeChat', message: '分享成功' },
    onScanResult: { result: `PROD_${Math.random().toString(36).slice(2, 8).toUpperCase()}`, format: 'QR_CODE' },
    onPhotoSelected: { uri: 'file:///storage/image.jpg', width: 1920, height: 1080, size: 2048000 },
    onPaymentResult: { success: Math.random() > 0.3, orderId: `ORD${Date.now()}`, amount: parseFloat((Math.random() * 1000).toFixed(2)), message: '支付成功' },
  }

  // 通过 window 调用 Handler（模拟 Native 端 evaluateJavascript 的行为）
  const handlerFn = (window as any)[name]
  if (typeof handlerFn === 'function') {
    handlerFn(mockParams[name] || {})
  } else {
    handlerLog.value.unshift({
      name,
      params: { error: `Handler "${name}" 未注册` },
      time: new Date(),
    })
  }
}

// ============================================================================
// 集成指南（折叠面板）
// ============================================================================

// ============================================================================
// 格式化
// ============================================================================

function formatTime(date: Date) {
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}

function strategyStatus(strategy: string): 'success' | 'warning' | 'error' {
  const info = envInfo.value
  if (strategy === 'messageHandlers') return info.availableStrategies.messageHandlers ? 'success' : 'error'
  if (strategy === 'javascriptInterface') return info.availableStrategies.javascriptInterface ? 'success' : 'error'
  if (strategy === 'urlScheme') return 'success'
  if (strategy === 'prompt') return info.availableStrategies.prompt ? 'success' : 'error'
  if (strategy === 'browser') return info.environment === 'browser' ? 'success' : 'error'
  return 'error'
}

function strategyStatusText(strategy: string): string {
  const s = strategyStatus(strategy)
  if (strategy === 'browser' && s === 'success') return '当前环境'
  if (s === 'success') return '接口可用'
  return '接口不可用'
}

// ============================================================================
// 生命周期
// ============================================================================

onMounted(() => {
  console.info('[JSBridge Demo] 页面已加载，环境:', envInfo.value.environment, '策略:', envInfo.value.strategy)
  console.info('[JSBridge Demo] 可用策略:', envInfo.value.availableStrategies)
})

onUnmounted(() => {
  // 清理所有监听器和 Handler
  activeListeners.value.forEach((name) => {
    bridge.off(name, () => {})
  })
  activeHandlers.value.forEach((name) => {
    bridge.unregisterHandler(name)
  })
})
</script>

<template>
  <div class="container demo">
    <!-- ================================================================ -->
    <!-- Header -->
    <!-- ================================================================ -->
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>JSBridge 真实通信</h1>
    </header>

    <!-- ================================================================ -->
    <!-- 状态栏 -->
    <!-- ================================================================ -->
    <div class="env-bar">
      <div class="env-item">
        <span class="env-icon">{{ envIcon[envInfo.environment] || '🌐' }}</span>
        <div class="env-info">
          <span class="env-label">运行环境</span>
          <span class="env-value">{{ envLabel[envInfo.environment] || envInfo.environment }}</span>
        </div>
      </div>
      <div class="env-item">
        <span class="env-icon">🔌</span>
        <div class="env-info">
          <span class="env-label">桥接策略</span>
          <span class="env-value">{{ strategyLabels[envInfo.strategy] || envInfo.strategy }}</span>
        </div>
      </div>
      <div class="env-item">
        <span class="env-icon">📋</span>
        <div class="env-info">
          <span class="env-label">调用记录</span>
          <span class="env-value">{{ bridge.callLog.value.length }} 条</span>
        </div>
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- 浏览器环境提示 -->
    <!-- ================================================================ -->
    <div v-if="envInfo.environment === 'browser'" class="browser-notice">
      <span class="notice-icon">⚠️</span>
      <div class="notice-text">
        <strong>当前运行在浏览器环境</strong>，无法调用真实 Native 接口。
        Demo 使用<strong>模拟模式</strong>展示 JSBridge 的调用流程。
        请在真机或模拟器的 WebView 中测试真实桥接。
      </div>
    </div>

    <!-- ================================================================ -->
    <!-- 策略选择器 -->
    <!-- ================================================================ -->
    <section class="panel">
      <h3>桥接策略选择器</h3>
      <p class="panel-desc">自动检测可用策略，也可手动切换以测试不同桥接方案</p>

      <div class="strategy-grid">
        <button
          v-for="s in bridge.getStrategies()"
          :key="s.value"
          class="strategy-card"
          :class="{
            active: envInfo.strategy === s.value,
            available: s.available,
            unavailable: !s.available,
          }"
          @click="bridge.setStrategy(s.value)"
        >
          <div class="strategy-header">
            <span class="strategy-name">{{ s.label }}</span>
            <span class="strategy-badge" :class="s.available ? 'ok' : 'no'">
              {{ s.available ? '✓' : '✗' }}
            </span>
          </div>
          <span class="strategy-status">{{ strategyStatusText(s.value) }}</span>
        </button>
      </div>
    </section>

    <!-- ================================================================ -->
    <!-- 环境详情（折叠） -->
    <!-- ================================================================ -->
    <details class="panel env-details">
      <summary class="env-details-summary">📋 查看详细环境信息</summary>
      <div class="env-details-content">
        <div class="detail-row">
          <span class="detail-label">User-Agent</span>
          <code class="detail-value ua">{{ envInfo.userAgent }}</code>
        </div>
        <div class="detail-row">
          <span class="detail-label">平台</span>
          <code class="detail-value">{{ envInfo.platform }}</code>
        </div>
        <div v-for="(available, name) in envInfo.availableStrategies" :key="name" class="detail-row">
          <span class="detail-label">策略: {{ name }}</span>
          <code class="detail-value" :class="available ? 'success' : 'error'">
            {{ available ? '✅ 可用' : '❌ 不可用' }}
          </code>
        </div>
      </div>
    </details>

    <!-- ================================================================ -->
    <!-- Tab 导航 -->
    <!-- ================================================================ -->
    <div class="tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="tab-btn"
        :class="{ active: activeTab === tab.key }"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
        <small>{{ tab.desc }}</small>
      </button>
    </div>

    <!-- ================================================================ -->
    <!-- Tab 1: JS → Native Call -->
    <!-- ================================================================ -->
    <div v-if="activeTab === 'call'" class="tab-content">
      <section class="panel call-panel">
        <h3>📞 JS → Native 方法调用</h3>
        <p class="panel-desc">填写方法名和参数，调用 Native 能力。当前策略: <code>{{ envInfo.strategy }}</code></p>

        <!-- 预设方法 -->
        <div class="preset-section">
          <p class="section-label">快速选择预设方法：</p>
          <div class="preset-grid">
            <button
              v-for="m in presetMethods"
              :key="m.name"
              class="preset-btn"
              :class="{ selected: callMethodName === m.name }"
              @click="selectPreset(m)"
            >
              <span class="preset-name">{{ m.label }}</span>
              <code class="preset-method">{{ m.name }}</code>
            </button>
          </div>
        </div>

        <!-- 参数输入 -->
        <div class="call-form">
          <div class="form-row">
            <label>方法名</label>
            <input v-model="callMethodName" type="text" placeholder="getDeviceInfo" class="input mono" />
          </div>
          <div class="form-row">
            <label>参数 (JSON)</label>
            <textarea v-model="callParams" rows="3" placeholder='{"key": "value"}' class="input mono" />
          </div>

          <button
            class="btn btn-call"
            :disabled="callLoading"
            @click="executeCall"
          >
            {{ callLoading ? '调用中...' : `🚀 调用 ${callMethodName}` }}
          </button>
        </div>

        <!-- 调用结果 -->
        <div v-if="callResult" class="result-box success">
          <p class="result-label">✅ 调用成功</p>
          <pre>{{ callResult }}</pre>
        </div>
        <div v-if="callError" class="result-box error">
          <p class="result-label">❌ 调用失败</p>
          <pre>{{ callError }}</pre>
        </div>
      </section>
    </div>

    <!-- ================================================================ -->
    <!-- Tab 2: Native → JS Event -->
    <!-- ================================================================ -->
    <div v-if="activeTab === 'event'" class="tab-content">
      <section class="panel event-panel">
        <h3>📩 Native → JS 事件监听</h3>
        <p class="panel-desc">注册事件监听器，接收 Native 侧推送的事件。点击"模拟派发"可在浏览器中测试。</p>

        <div class="event-grid">
          <div v-for="ev in eventDefs" :key="ev.name" class="event-card">
            <div class="event-header">
              <code class="event-name">{{ ev.name }}</code>
              <span class="event-desc">{{ ev.desc }}</span>
            </div>
            <div class="event-data">
              <span class="data-label">数据格式:</span>
              <code>{{ ev.data }}</code>
            </div>
            <div class="event-actions">
              <button
                class="btn btn-sm btn-primary"
                :disabled="activeListeners.has(ev.name)"
                @click="registerEvent(ev.name)"
              >
                {{ activeListeners.has(ev.name) ? '✅ 已监听' : '注册监听' }}
              </button>
              <button
                class="btn btn-sm btn-danger"
                :disabled="!activeListeners.has(ev.name)"
                @click="unregisterEvent(ev.name)"
              >
                取消监听
              </button>
              <button
                v-if="envInfo.environment === 'browser'"
                class="btn btn-sm btn-ghost"
                :disabled="!activeListeners.has(ev.name)"
                @click="simulateNativeEvent(ev.name)"
              >
                模拟派发
              </button>
            </div>
          </div>
        </div>

        <!-- 事件日志 -->
        <div class="log-section">
          <h4>事件日志</h4>
          <div class="log-list">
            <div v-if="eventLog.length === 0" class="empty">暂无事件，请先注册监听</div>
            <div v-for="(ev, i) in eventLog" :key="i" class="log-item">
              <span class="log-time">{{ formatTime(ev.time) }}</span>
              <span class="log-type">{{ ev.type }}</span>
              <code class="log-data">{{ JSON.stringify(ev.data) }}</code>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- ================================================================ -->
    <!-- Tab 3: Handler 注册 -->
    <!-- ================================================================ -->
    <div v-if="activeTab === 'handler'" class="tab-content">
      <section class="panel handler-panel">
        <h3>🔗 Handler 注册（Native → JS）</h3>
        <p class="panel-desc">注册具名 Handler，供 Native 端通过 evaluateJavascript 主动调用。</p>

        <div class="handler-grid">
          <div v-for="h in handlerDefs" :key="h.name" class="handler-card">
            <div class="handler-header">
              <code class="handler-name">{{ h.name }}</code>
              <span class="handler-desc">{{ h.desc }}</span>
            </div>
            <div class="handler-params">
              <span class="data-label">参数格式:</span>
              <code>{{ h.params }}</code>
            </div>
            <div class="handler-actions">
              <button
                class="btn btn-sm btn-primary"
                :disabled="activeHandlers.has(h.name)"
                @click="registerHandler(h.name)"
              >
                {{ activeHandlers.has(h.name) ? '✅ 已注册' : '注册 Handler' }}
              </button>
              <button
                class="btn btn-sm btn-danger"
                :disabled="!activeHandlers.has(h.name)"
                @click="unregisterHandler(h.name)"
              >
                取消注册
              </button>
              <button
                v-if="envInfo.environment === 'browser'"
                class="btn btn-sm btn-ghost"
                :disabled="!activeHandlers.has(h.name)"
                @click="simulateNativeCallHandler(h.name)"
              >
                模拟 Native 调用
              </button>
            </div>
            <div v-if="envInfo.environment === 'browser'" class="native-call-hint">
              <code>window.{{ h.name }}(params)</code>
            </div>
          </div>
        </div>

        <!-- Handler 日志 -->
        <div class="log-section">
          <h4>Handler 调用日志</h4>
          <div class="log-list">
            <div v-if="handlerLog.length === 0" class="empty">暂无调用，请先注册 Handler</div>
            <div v-for="(h, i) in handlerLog" :key="i" class="log-item">
              <span class="log-time">{{ formatTime(h.time) }}</span>
              <span class="log-type handler-call">Handler</span>
              <span class="log-handler">{{ h.name }}</span>
              <code class="log-data">{{ JSON.stringify(h.params) }}</code>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- ================================================================ -->
    <!-- 调用记录 -->
    <!-- ================================================================ -->
    <section class="panel">
      <div class="call-log-header">
        <h3>📋 调用记录</h3>
        <button class="btn btn-sm btn-ghost" @click="bridge.clearLogs()">清空</button>
      </div>
      <div class="log-list call-log">
        <div v-if="bridge.callLog.value.length === 0" class="empty">暂无调用记录</div>
        <div
          v-for="(record, i) in bridge.callLog.value"
          :key="i"
          class="log-item call-item"
          :class="record.status"
        >
          <span class="log-time">{{ formatTime(record.timestamp) }}</span>
          <span class="log-badge" :class="record.status">
            {{ record.status === 'pending' ? '...' : record.status === 'success' ? '✓' : '✗' }}
          </span>
          <span class="log-strategy">{{ record.strategy }}</span>
          <span class="log-method">{{ record.method }}</span>
          <span v-if="record.duration" class="log-duration">{{ record.duration }}ms</span>
        </div>
      </div>
    </section>

    <!-- ================================================================ -->
    <!-- 集成指南 -->
    <!-- ================================================================ -->
<details class="panel integration-guide">
      <summary class="guide-summary">📖 集成指南 — iOS / Android 端配置代码</summary>

      <div class="guide-content">
        <!-- iOS 集成 -->
        <div class="guide-section">
          <h4>🍎 iOS WKWebView 集成 (Swift)</h4>
          <pre class="code-block swift">// 1. 创建 WKWebView 配置
let config = WKWebViewConfiguration()
let controller = WKUserContentController()

// 2. 注册所有需要接收 JS 消息的 Handler
//    JS 端通过 window.webkit.messageHandlers[method].postMessage(params) 调用
controller.add(self, name: "getDeviceInfo")
controller.add(self, name: "showToast")
controller.add(self, name: "getLocation")
controller.add(self, name: "scanQRCode")
// ... 按需注册

config.userContentController = controller
let webView = WKWebView(frame: .zero, configuration: config)

// 3. 实现 WKScriptMessageHandler 协议
extension ViewController: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        let method = message.name
        let body = message.body as? [String: Any]
        let callbackId = body?["_callbackId"] as? String ?? ""

        switch method {
        case "getDeviceInfo":
            let result = ["platform": "iOS", "systemVersion": UIDevice.current.systemVersion]
            // 回调 JS
            let js = "window.dispatchEvent(new CustomEvent('_bridge_callback', { detail: { callbackId: '\(callbackId)', result: \(result) } }))"
            webView.evaluateJavaScript(js, completionHandler: nil)
        default:
            break
        }
    }
}

// 4. Native → JS 事件推送
let eventData = ["state": "background"]
let js = "window.dispatchEvent(new CustomEvent('appState', { detail: \(eventData) }))"
webView.evaluateJavaScript(js, completionHandler: nil)

// 5. Native 调用 JS Handler
let handlerParams = "{\"success\":true,\"platform\":\"WeChat\"}"
webView.evaluateJavaScript("window.onShareResult(\(handlerParams))", completionHandler: nil)</pre>
        </div>

        <!-- Android 集成 -->
        <div class="guide-section">
          <h4>🤖 Android WebView 集成 (Kotlin)</h4>
          <pre class="code-block kotlin">class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val webView = WebView(this)
        webView.settings.javaScriptEnabled = true

        // 1. 注入 @JavascriptInterface 桥接对象
        //    JS 端通过 window.NativeBridge.call(method, params) 调用
        webView.addJavascriptInterface(JsBridge(), "NativeBridge")

        // URL Scheme 拦截
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?, request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                if (url.startsWith("jsbridge://")) {
                    // 解析 URL: jsbridge://method/encodedParams?_cb=callbackId
                    val method = url.substringAfter("://").substringBefore("/")
                    val params = url.substringAfter("/").substringBefore("?")
                    val callbackId = url.substringAfter("_cb=")
                    // 处理逻辑...
                    // 回调: webView.evaluateJavascript(...)
                    return true
                }
                return false
            }
        }

        // prompt 拦截（可选，兼容旧版）
        webView.webChromeClient = object : WebChromeClient() {
            override fun onJsPrompt(
                view: WebView?,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: JsResult?
            ): Boolean {
                // 解析 message JSON，执行逻辑，返回结果
                result?.confirm("{\"result\":\"ok\"}")
                return true
            }
        }
    }
}

/** @JavascriptInterface 桥接对象 */
class JsBridge {
    @JavascriptInterface
    fun call(method: String, params: String): String {
        return when (method) {
            "getDeviceInfo" -> {
                val info = mapOf("platform" to "Android", "osVersion" to Build.VERSION.RELEASE)
                JSONObject(info).toString()
            }
            "showToast" -> {
                runOnUiThread {
                    Toast.makeText(context, params, Toast.LENGTH_SHORT).show()
                }
                "{\"success\":true}"
            }
            else -> "{\"error\":\"unknown method: $method\"}"
        }
    }
}

// Native → JS 事件推送
val js = "window.dispatchEvent(new CustomEvent('appState', { detail: { state: 'background' } }))"
webView.evaluateJavascript(js, null)

// Native 调用 JS Handler
val handlerParams = "{\"success\":true,\"platform\":\"WeChat\"}"
webView.evaluateJavascript("window.onShareResult($handlerParams)", null)</pre>
        </div>

        <!-- URL Scheme Native 端 -->
        <div class="guide-section">
          <h4>🔗 URL Scheme 拦截（通用方案）</h4>
          <pre class="code-block">// iOS: WKNavigationDelegate
func webView(_ webView: WKWebView,
             decidePolicyFor navigationAction: WKNavigationAction,
             decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    if let url = navigationAction.request.url,
       url.scheme == "jsbridge" {
        let method = url.host ?? ""
        let params = url.lastPathComponent
        let callbackId = url.queryParameters?["_cb"] ?? ""
        // 处理逻辑...
        decisionHandler(.cancel)
        return
    }
    decisionHandler(.allow)
}

// Android: WebViewClient.shouldOverrideUrlLoading
override fun shouldOverrideUrlLoading(
    view: WebView?, request: WebResourceRequest?
): Boolean {
    val url = request?.url?.toString() ?: return false
    if (url.startsWith("jsbridge://")) {
        // 解析并处理...
        return true  // 拦截
    }
    return false
}</pre>
        </div>
      </div>
    </details>
  </div>
</template>

<style scoped>
/* ====================================================================
   布局
   ==================================================================== */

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

/* ====================================================================
   环境状态栏
   ==================================================================== */

.env-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.env-item {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 16px;
  flex: 1;
  min-width: 180px;
}

.env-icon {
  font-size: 20px;
}

.env-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.env-label {
  font-size: 11px;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.env-value {
  font-size: 14px;
  font-weight: 600;
}

/* ====================================================================
   浏览器提示
   ==================================================================== */

.browser-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: rgba(229, 192, 123, 0.1);
  border: 1px solid var(--warning);
  border-radius: var(--radius);
  padding: 12px 16px;
  margin-bottom: 16px;
}

.notice-icon {
  font-size: 18px;
  flex-shrink: 0;
  margin-top: 1px;
}

.notice-text {
  font-size: 13px;
  line-height: 1.6;
  color: var(--warning);
}

/* ====================================================================
   通用面板
   ==================================================================== */

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
  margin-bottom: 16px;
}

.panel h3 {
  font-size: 16px;
  margin-bottom: 4px;
}

.panel-desc {
  color: var(--text-muted);
  font-size: 13px;
  margin-bottom: 16px;
}

/* ====================================================================
   策略选择器
   ==================================================================== */

.strategy-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 8px;
}

.strategy-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  text-align: left;
  transition: border-color 0.2s;
}

.strategy-card:hover:not(.unavailable) {
  border-color: var(--primary);
}

.strategy-card.active {
  border-color: var(--primary);
  background: rgba(66, 184, 131, 0.08);
}

.strategy-card.unavailable {
  opacity: 0.5;
  cursor: not-allowed;
}

.strategy-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.strategy-name {
  font-size: 12px;
  font-weight: 600;
}

.strategy-badge {
  font-size: 12px;
  font-weight: 700;
}

.strategy-badge.ok {
  color: var(--primary);
}

.strategy-badge.no {
  color: var(--danger);
}

.strategy-status {
  font-size: 11px;
  color: var(--text-muted);
}

/* ====================================================================
   环境详情
   ==================================================================== */

.env-details-summary {
  cursor: pointer;
  font-size: 14px;
  color: var(--text-muted);
  user-select: none;
}

.env-details-summary:hover {
  color: var(--primary);
}

.env-details-content {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.detail-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.detail-label {
  font-size: 13px;
  color: var(--text-muted);
  min-width: 140px;
  flex-shrink: 0;
}

.detail-value {
  font-size: 12px;
  word-break: break-all;
}

.detail-value.success {
  color: var(--primary);
}

.detail-value.error {
  color: var(--danger);
}

.detail-value.ua {
  font-size: 11px;
  max-height: 60px;
  overflow-y: auto;
}

/* ====================================================================
   Tab 导航
   ==================================================================== */

.tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 4px;
}

.tab-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 16px;
  background: transparent;
  border-radius: 6px;
  font-size: 13px;
  transition: background 0.2s;
}

.tab-btn:hover {
  background: var(--bg);
}

.tab-btn.active {
  background: var(--primary-dim);
  color: var(--primary);
}

.tab-btn small {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 400;
}

.tab-btn.active small {
  color: var(--primary);
}

/* ====================================================================
   Call Tab
   ==================================================================== */

.preset-section {
  margin-bottom: 16px;
}

.section-label {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 6px;
}

.preset-btn {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  text-align: left;
  transition: border-color 0.2s;
}

.preset-btn:hover {
  border-color: var(--primary);
}

.preset-btn.selected {
  border-color: var(--primary);
  background: rgba(66, 184, 131, 0.08);
}

.preset-name {
  font-size: 12px;
  font-weight: 600;
}

.preset-method {
  font-size: 11px;
  color: var(--text-muted);
}

.call-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

.form-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-row label {
  font-size: 13px;
  color: var(--text-muted);
}

.input {
  padding: 8px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.input:focus {
  border-color: var(--primary);
}

.input.mono {
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
}

textarea.input {
  resize: vertical;
}

.btn-call {
  background: var(--primary);
  color: #000;
  font-size: 14px;
  font-weight: 600;
  padding: 10px 20px;
}

.btn-call:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-call:disabled {
  opacity: 0.5;
}

.result-box {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid;
  border-radius: 6px;
}

.result-box.success {
  border-color: var(--primary);
  background: rgba(66, 184, 131, 0.06);
}

.result-box.error {
  border-color: var(--danger);
  background: rgba(224, 108, 117, 0.06);
}

.result-label {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}

.result-box pre {
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-all;
  line-height: 1.5;
}

.result-box.success pre {
  color: var(--primary);
}

.result-box.error pre {
  color: var(--danger);
}

/* ====================================================================
   Event Tab
   ==================================================================== */

.event-grid,
.handler-grid {
  display: grid;
  gap: 10px;
  margin-bottom: 16px;
}

.event-card,
.handler-card {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px;
}

.event-header,
.handler-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.event-name,
.handler-name {
  font-size: 13px;
  color: var(--warning);
  font-weight: 600;
}

.event-desc,
.handler-desc {
  font-size: 12px;
  color: var(--text-muted);
}

.event-data,
.handler-params {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 12px;
}

.data-label {
  color: var(--text-muted);
  flex-shrink: 0;
}

.event-actions,
.handler-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.btn-sm {
  font-size: 12px;
  padding: 4px 10px;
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

.btn-ghost:hover:not(:disabled) {
  border-color: var(--text-muted);
}

.native-call-hint {
  margin-top: 8px;
  padding: 6px 8px;
  background: rgba(97, 175, 239, 0.1);
  border-radius: 4px;
  font-size: 12px;
}

.native-call-hint code {
  color: #61afef;
}

/* ====================================================================
   日志
   ==================================================================== */

.log-section {
  margin-top: 8px;
}

.log-section h4 {
  font-size: 14px;
  color: var(--text-muted);
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border);
}

.log-list {
  max-height: 240px;
  overflow-y: auto;
  font-size: 12px;
}

.empty {
  color: var(--text-muted);
  font-style: italic;
  padding: 8px 0;
}

.log-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  flex-wrap: wrap;
}

.log-time {
  color: var(--text-muted);
  flex-shrink: 0;
  font-size: 11px;
  min-width: 65px;
}

.log-type {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
}

.log-type.handler-call {
  background: rgba(198, 120, 221, 0.15);
  color: #c678dd;
}

.log-handler {
  color: var(--warning);
  font-weight: 500;
}

.log-data {
  color: var(--text-muted);
  font-size: 11px;
  word-break: break-all;
  flex: 1;
  min-width: 80px;
}

/* ====================================================================
   调用记录
   ==================================================================== */

.call-log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.call-log-header h3 {
  margin-bottom: 0;
}

.call-log {
  max-height: 200px;
}

.call-item {
  gap: 6px;
}

.log-badge {
  font-size: 11px;
  font-weight: 700;
}

.log-badge.pending {
  color: var(--warning);
}

.log-badge.success {
  color: var(--primary);
}

.log-badge.error {
  color: var(--danger);
}

.log-strategy {
  font-size: 11px;
  color: var(--text-muted);
  background: var(--bg);
  padding: 1px 6px;
  border-radius: 4px;
}

.log-method {
  font-weight: 600;
  font-size: 12px;
}

.log-duration {
  color: var(--text-muted);
  font-size: 11px;
}

/* ====================================================================
   集成指南
   ==================================================================== */

.guide-summary {
  cursor: pointer;
  font-size: 15px;
  font-weight: 600;
  user-select: none;
}

.guide-summary:hover {
  color: var(--primary);
}

.guide-content {
  margin-top: 16px;
}

.guide-section {
  margin-bottom: 20px;
}

.guide-section h4 {
  font-size: 14px;
  margin-bottom: 8px;
  color: var(--text-muted);
}

.code-block {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 16px;
  font-size: 12px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre;
  max-height: 400px;
  overflow-y: auto;
}

/* ====================================================================
   响应式
   ==================================================================== */

@media (max-width: 600px) {
  .tabs {
    flex-direction: column;
  }

  .strategy-grid {
    grid-template-columns: 1fr;
  }

  .env-item {
    min-width: 100%;
  }
}
</style>
