# JSBridge 真实通信 — 技术文档

## 目录

1. [JSBridge 概念](#1-jsbridge-概念)
2. [四种桥接策略详解](#2-四种桥接策略详解)
3. [项目架构](#3-项目架构)
4. [环境检测策略树](#4-环境检测策略树)
5. [API 参考](#5-api-参考)
6. [iOS 集成步骤](#6-ios-集成步骤-swift)
7. [Android 集成步骤](#7-android-集成步骤-kotlin)
8. [URL Scheme 集成](#8-url-scheme-集成)
9. [常见问题](#9-常见问题)
10. [URL Scheme 实现原理详解](#10-url-scheme-实现原理详解)
11. [messageHandlers 实现原理详解（iOS WKWebView）](#11-messagehandlers-实现原理详解ios-wkwebview)
12. [@JavascriptInterface 实现原理详解（Android WebView）](#12-javascriptinterface-实现原理详解android-webview)
13. [prompt 实现原理详解](#13-prompt-实现原理详解)
11. [messageHandlers 实现原理详解](#11-messagehandlers-实现原理详解ios-wkwebview)
12. [@JavascriptInterface 实现原理详解](#12-javascriptinterface-实现原理详解android-webview)
13. [prompt 实现原理详解](#13-prompt-实现原理详解)

---

## 1. JSBridge 概念

### 1.1 什么是 JSBridge

JSBridge 是连接 **JavaScript 运行环境（WebView）** 与 **Native 运行环境（iOS/Android）** 的通信桥梁。Hybrid 应用中 Web 页面无法直接调用设备的原生能力（摄像头、GPS、拨号盘、剪贴板等），JSBridge 提供了标准的双向通信机制。

### 1.2 为什么需要多种策略

不同的 WebView 引擎和系统版本支持的通信机制不同：

| 时期 | 主流方案 | 原因 |
|---|---|---|
| 2014 年前 | URL Scheme / prompt 拦截 | WebView 能力有限，无标准 JS 接口注入 |
| 2014-2018 | Android @JavascriptInterface + iOS URL Scheme | Android 4.2+ 支持安全注入，iOS 仍受限 |
| 2018+ | WKWebView messageHandlers + @JavascriptInterface | iOS 8+ WKWebView 渐成主流 |

一个健壮的 Hybrid SDK 需要同时支持多种策略，在不同环境间自动切换。

---

## 2. 四种桥接策略详解

### 2.1 messageHandlers（iOS WKWebView）

**机制：**

```
JS:  window.webkit.messageHandlers['method'].postMessage(params)
       │
       ▼
iOS:  WKUserContentController
         └─ didReceive scriptMessage
               └─ 执行原生逻辑
                     └─ webView.evaluateJavaScript("window.dispatchEvent(...)") 回调
```

**特点：**
- 🍎 苹果官方推荐，iOS 8+ WKWebView 支持
- 异步通信，不阻塞 JS 线程
- 可传递复杂 JSON 数据（无大小限制）
- Native 通过 `evaluateJavaScript` 回调结果

**回调机制：**

```typescript
// JS 侧生成 callbackId，通过 postMessage 传递给 Native
const callbackId = 'cb_1712345678_1'
window.webkit.messageHandlers['getDeviceInfo'].postMessage({
  key: 'value',
  _callbackId: callbackId,  // Native 需要原样带回
})

// Native 执行完毕后回调
// iOS: webView.evaluateJavaScript("
//   window.dispatchEvent(new CustomEvent('_bridge_callback', {
//     detail: { callbackId: 'cb_1712345678_1', result: {...} }
//   }))
// ")
```

---

### 2.2 @JavascriptInterface（Android WebView）

**机制：**

```
JS:  window.NativeBridge.call('method', JSON.stringify(params))
       │
       ▼
Android: @JavascriptInterface 注解方法
           └─ 同步执行原生逻辑
                 └─ 返回 JSON 字符串
                       │
                       ▼
JS:  JSON.parse(result)
```

**特点：**
- 🤖 Android 官方推荐，4.2+ 支持（需标注 `@JavascriptInterface`）
- 同步调用，方法返回值直接返回给 JS
- 可传递大量数据（无大小限制）
- Android 侧在子线程执行，不阻塞 UI

**⚠️ 安全注意事项：**
- 4.2 以下版本存在安全漏洞，JS 可反射调用所有 public 方法
- 必须在方法上标注 `@JavascriptInterface`（4.2+）
- 不要注入到 API 17 以下的 WebView

---

### 2.3 URL Scheme

**机制：**

```
JS:  iframe.src = 'jsbridge://method/encodedParams?_cb=callbackId'
       │
       ▼
iOS: WKNavigationDelegate
       └─ decidePolicyFor navigationAction
             └─ 拦截 URL，解析 method/params
                   └─ 执行逻辑，evaluateJavaScript 回调

Android: WebViewClient.shouldOverrideUrlLoading
           └─ 拦截 URL，解析 method/params
                 └─ 执行逻辑，evaluateJavascript 回调
```

**特点：**
- 🔧 跨平台通用，兼容所有 WebView
- URL 长度受限（通常 2KB~8KB），不适合传大量数据
- 使用 iframe 避免页面跳转
- 连续调用时需注意间隔，某些系统会丢弃过快触发的请求

**URL 格式：**

```
jsbridge://methodName/encodeURIComponent(JSON.stringify(params))?_cb=callbackId
│          │          │                                        │
前缀      方法名       URL 编码的参数                          回调 ID
```

---

### 2.4 prompt 拦截

**机制：**

```
JS:  const result = prompt(JSON.stringify({ method, params, _callbackId }))
       │
       ▼
Android: WebChromeClient.onJsPrompt
           └─ 解析 message JSON
                 └─ 执行逻辑
                       └─ result.confirm(JSON.stringify(result))

iOS: UIWebView 通过 shouldStartLoadWithRequest 拦截
       （现代已不再使用）
```

**特点：**
- ⏳ 兼容旧版 iOS UIWebView（iOS 8 以下）
- 同步调用，会阻塞 JS 线程
- 不适用于耗时操作
- 现代开发中应优先使用 **messageHandlers** 或 **@JavascriptInterface**

---

## 3. 项目架构

```
src/composables/useJsBridge.ts
│
├── 类型定义层
│   ├── BridgeStrategy       — 5 种策略枚举
│   ├── BridgeEnvironment    — 4 种环境枚举
│   ├── BridgeStatus         — 3 种状态枚举
│   ├── JsBridgeOptions      — 配置项
│   ├── BridgeCallRecord     — 调用记录
│   └── EnvironmentInfo      — 环境检测结果
│
├── 环境检测引擎
│   ├── detectEnvironment()         — 自动检测 iOS/Android/WeChat/Browser
│   ├── detectAvailableStrategies() — 检测各策略接口可用性
│   └── autoSelectStrategy()        — 根据环境选择最佳策略
│
├── 4 种策略实现
│   ├── callViaMessageHandlers()       — iOS WKWebView
│   ├── callViaJavascriptInterface()   — Android WebView
│   ├── callViaUrlScheme()             — 通用 URL 拦截
│   ├── callViaPrompt()                — prompt 拦截
│   └── callViaBrowser()               — 浏览器降级
│
├── 回调管理
│   ├── pendingCallbacks (Map) ← 等待 Native 响应的 Promise 队列
│   └── setupCallbackListener()  ← 监听 window._bridge_callback 事件
│
└── 公开 API
    ├── call(method, params)           → JS → Native
    ├── on(event, cb) / off(event, cb) → 监听 Native 事件
    ├── registerHandler(name, fn)      → 注册 Handler 供 Native 调用
    ├── unregisterHandler(name)        → 取消注册 Handler
    ├── setStrategy(strategy)          → 手动切换策略
    ├── getEnvironmentInfo()           → 获取环境信息
    ├── getStrategies()                → 获取策略列表
    └── clearLogs()                    → 清空日志
```

---

## 4. 环境检测策略树

```
useJsBridge 初始化
    │
    ├─ 1. detectEnvironment()
    │        │
    │        ├─ window.webkit?.messageHandlers 存在 ─────→ 'ios'
    │        ├─ window.wx 存在 ──────────────────────────→ 'wechat'
    │        ├─ userAgent 包含 android/adr ─────────────→ 'android'
    │        ├─ userAgent 包含 iphone/ipad/ipod ────────→ 'ios'
    │        └─ 以上都不满足 ────────────────────────────→ 'browser'
    │
    ├─ 2. detectAvailableStrategies()
    │        │
    │        ├─ messageHandlers:     window.webkit?.messageHandlers 存在?
    │        ├─ javascriptInterface: window[androidBridgeName] 存在?
    │        ├─ urlScheme:           始终 true（浏览器可展示机制）
    │        └─ prompt:              prompt 函数可用?
    │
    └─ 3. autoSelectStrategy()
             │
             ├─ iOS + messageHandlers 可用 ──→ messageHandlers
             ├─ Android + bridge 可用 ────────→ javascriptInterface
             ├─ messageHandlers 可用 ─────────→ messageHandlers
             ├─ javascriptInterface 可用 ─────→ javascriptInterface
             ├─ 浏览器环境 ────────────────────→ browser
             └─ 兜底 ──────────────────────────→ urlScheme
```

---

## 5. API 参考

### 5.1 `bridge.call(method, params?)`

调用 Native 方法。根据当前策略自动路由到对应的桥接实现。

```typescript
async function call<T = unknown>(method: string, params?: unknown): Promise<T>
```

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `method` | `string` | ✅ | Native 方法名，需与 Native 端约定一致 |
| `params` | `object` | ❌ | 调用参数，会被序列化后传递 |

**示例：**

```typescript
// 获取设备信息
const info = await bridge.call('getDeviceInfo')
console.log(info)

// 显示 Toast
await bridge.call('showToast', { message: 'Hello!', duration: 2000 })

// 扫码
const result = await bridge.call('scanQRCode')
```

---

### 5.2 `bridge.on(event, callback)` / `bridge.off(event, callback)`

监听 / 取消监听 Native 事件。Native 端通过 `window.dispatchEvent(new CustomEvent(eventName, { detail: data }))` 推送。

```typescript
function on(event: string, callback: (data: unknown) => void): void
function off(event: string, callback: (data: unknown) => void): void
```

**示例：**

```typescript
// 监听 App 前后台切换
const handler = (data: any) => {
  console.log('App 状态:', data.state)
}
bridge.on('appState', handler)

// 取消监听
bridge.off('appState', handler)
```

**Native 端推送方式：**

```swift
// iOS
let js = "window.dispatchEvent(new CustomEvent('appState', { detail: { state: 'background' } }))"
webView.evaluateJavaScript(js, completionHandler: nil)
```

```kotlin
// Android
val js = "window.dispatchEvent(new CustomEvent('appState', { detail: { state: 'background' } }))"
webView.evaluateJavascript(js, null)
```

---

### 5.3 `bridge.registerHandler(name, callback)` / `bridge.unregisterHandler(name)`

注册 / 取消注册具名 Handler。Handler 会挂载到 `window[name]` 上，Native 端可直接调用。

```typescript
function registerHandler(name: string, callback: (params: unknown) => unknown): void
function unregisterHandler(name: string): void
```

**示例：**

```typescript
// 注册分享结果回调
bridge.registerHandler('onShareResult', (result: any) => {
  if (result.success) {
    alert(`分享成功到 ${result.platform}`)
  }
  return { handled: true }
})

// 取消注册
bridge.unregisterHandler('onShareResult')
```

**Native 端调用方式：**

```swift
// iOS
let params = "{\"success\":true,\"platform\":\"WeChat\"}"
webView.evaluateJavaScript("window.onShareResult(\(params))", completionHandler: nil)
```

```kotlin
// Android
val params = "{\"success\":true,\"platform\":\"WeChat\"}"
webView.evaluateJavascript("window.onShareResult($params)", null)
```

---

### 5.4 `bridge.setStrategy(strategy)`

手动设置桥接策略，覆盖自动检测结果。

```typescript
function setStrategy(strategy: BridgeStrategy): void
```

| 策略值 | 说明 |
|---|---|
| `'messageHandlers'` | iOS WKWebView messageHandlers |
| `'javascriptInterface'` | Android @JavascriptInterface |
| `'urlScheme'` | URL Scheme 拦截 |
| `'prompt'` | prompt 拦截 |
| `'browser'` | 浏览器降级 |

---

### 5.5 其他方法

```typescript
function getEnvironmentInfo(): EnvironmentInfo   // 环境信息
function getStrategies(): StrategyItem[]          // 策略列表（含可用性）
function clearLogs(): void                        // 清空日志
```

---

## 6. iOS 集成步骤 (Swift)

### Step 1: 创建 WKWebView

```swift
import WebKit

class ViewController: UIViewController, WKScriptMessageHandler {
    var webView: WKWebView!

    override func viewDidLoad() {
        super.viewDidLoad()
        setupWebView()
    }

    func setupWebView() {
        let config = WKWebViewConfiguration()
        let controller = WKUserContentController()

        // 注册所有 JS 端可能调用的 Handler
        // 对应 JS: window.webkit.messageHandlers['xxx'].postMessage(params)
        controller.add(self, name: "getDeviceInfo")
        controller.add(self, name: "showToast")
        controller.add(self, name: "getLocation")
        controller.add(self, name: "scanQRCode")

        config.userContentController = controller
        webView = WKWebView(frame: view.bounds, configuration: config)
        view.addSubview(webView)

        // 加载 H5
        if let url = URL(string: "https://your-app.com") {
            webView.load(URLRequest(url: url))
        }
    }
}
```

### Step 2: 处理 JS 调用

```swift
// MARK: - WKScriptMessageHandler
extension ViewController: WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        let method = message.name
        guard let body = message.body as? [String: Any] else { return }
        let callbackId = body["_callbackId"] as? String ?? ""

        switch method {
        case "getDeviceInfo":
            let result: [String: Any] = [
                "platform": "iOS",
                "osVersion": UIDevice.current.systemVersion,
                "deviceModel": UIDevice.current.model,
                "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? "",
                "screenSize": "\(UIScreen.main.bounds.width)x\(UIScreen.main.bounds.height)"
            ]
            callbackToJS(callbackId: callbackId, result: result)

        case "showToast":
            let message = body["message"] as? String ?? ""
            let toast = body["duration"] as? Int ?? 2000
            showToast(message: message, duration: toast)
            callbackToJS(callbackId: callbackId, result: ["success": true])

        case "getLocation":
            // 调用 CLLocationManager...
            break

        default:
            callbackToJS(callbackId: callbackId, error: "Unknown method: \(method)")
        }
    }

    /// 回调 JS 侧
    func callbackToJS(callbackId: String, result: [String: Any]) {
        guard let jsonData = try? JSONSerialization.data(withJSONObject: result),
              let jsonStr = String(data: jsonData, encoding: .utf8) else { return }

        let js = """
        window.dispatchEvent(new CustomEvent('_bridge_callback', {
            detail: { callbackId: '\(callbackId)', result: \(jsonStr) }
        }))
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    func callbackToJS(callbackId: String, error: String) {
        let js = """
        window.dispatchEvent(new CustomEvent('_bridge_callback', {
            detail: { callbackId: '\(callbackId)', error: '\(error)' }
        }))
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }
}
```

### Step 3: Native → JS 通信

```swift
// 推送事件到 JS
func dispatchEventToJS(event: String, data: [String: Any]) {
    guard let jsonData = try? JSONSerialization.data(withJSONObject: data),
          let jsonStr = String(data: jsonData, encoding: .utf8) else { return }

    let js = "window.dispatchEvent(new CustomEvent('\(event)', { detail: \(jsonStr) }))"
    webView.evaluateJavaScript(js, completionHandler: nil)
}

// 调用 JS Handler
func callJSHandler(name: String, params: [String: Any]) {
    guard let jsonData = try? JSONSerialization.data(withJSONObject: params),
          let jsonStr = String(data: jsonData, encoding: .utf8) else { return }

    let js = "window.\(name)(\(jsonStr))"
    webView.evaluateJavaScript(js, completionHandler: nil)
}

// 使用示例
dispatchEventToJS(event: "appState", data: ["state": "background"])
callJSHandler(name: "onShareResult", params: ["success": true, "platform": "WeChat"])
```

---

## 7. Android 集成步骤 (Kotlin)

### Step 1: 创建 WebView 并注入桥接对象

```kotlin
class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val webView = WebView(this)
        webView.settings.javaScriptEnabled = true

        // 注入 @JavascriptInterface 桥接对象
        // JS 端通过 window.NativeBridge.call(method, params) 调用
        webView.addJavascriptInterface(JsBridge(webView, this), "NativeBridge")

        setContentView(webView)
        webView.loadUrl("https://your-app.com")
    }
}
```

### Step 2: 创建桥接对象

```kotlin
class JsBridge(private val webView: WebView, private val context: Context) {

    @JavascriptInterface
    fun call(method: String, params: String): String {
        return when (method) {
            "getDeviceInfo" -> handleGetDeviceInfo()
            "showToast" -> handleShowToast(params)
            "getLocation" -> handleGetLocation()
            "scanQRCode" -> handleScanQRCode()
            else -> """{"error": "unknown method: $method"}"""
        }
    }

    private fun handleGetDeviceInfo(): String {
        val info = mapOf(
            "platform" to "Android",
            "osVersion" to Build.VERSION.RELEASE,
            "deviceModel" to Build.MODEL,
            "appVersion" to getAppVersion(),
            "screenSize" to getScreenSize()
        )
        return JSONObject(info).toString()
    }

    private fun handleShowToast(params: String): String {
        try {
            val json = JSONObject(params)
            val message = json.optString("message", "")
            val duration = json.optInt("duration", 2000)
            Handler(Looper.getMainLooper()).post {
                Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
            }
            return """{"success": true}"""
        } catch (e: Exception) {
            return """{"success": false, "error": "${e.message}"}"""
        }
    }

    private fun handleGetLocation(): String {
        // 调用 FusedLocationProviderClient...
        return """{"lat": 39.90, "lng": 116.40, "address": "北京市朝阳区"}"""
    }

    private fun handleScanQRCode(): String {
        // 启动扫码 Activity...
        return """{"result": "https://example.com/product", "format": "QR_CODE"}"""
    }

    private fun getAppVersion(): String {
        return try {
            context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: ""
        } catch (e: Exception) { "" }
    }

    private fun getScreenSize(): String {
        val display = (context.getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay
        val point = Point()
        display.getRealSize(point)
        return "${point.x}x${point.y}"
    }
}
```

### Step 3: Native → JS 通信

```kotlin
// 推送事件到 JS
fun dispatchEventToJS(event: String, data: JSONObject) {
    val js = "window.dispatchEvent(new CustomEvent('$event', { detail: $data }))"
    webView.evaluateJavascript(js, null)
}

// 调用 JS Handler
fun callJSHandler(name: String, params: JSONObject) {
    val js = "window.$name($params)"
    webView.evaluateJavascript(js, null)
}

// 使用示例
val eventData = JSONObject().apply { put("state", "background") }
dispatchEventToJS("appState", eventData)

val handlerParams = JSONObject().apply {
    put("success", true)
    put("platform", "WeChat")
}
callJSHandler("onShareResult", handlerParams)
```

---

## 8. URL Scheme 集成

### 8.1 iOS 端拦截

```swift
// WKNavigationDelegate
func webView(_ webView: WKWebView,
             decidePolicyFor navigationAction: WKNavigationAction,
             decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {

    guard let url = navigationAction.request.url else {
        decisionHandler(.allow)
        return
    }

    if url.scheme == "jsbridge" {
        // 解析 URL: jsbridge://methodName/encodedParams?_cb=callbackId
        let method = url.host ?? ""
        let params = url.lastPathComponent.removingPercentEncoding ?? "{}"
        let callbackId = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first(where: { $0.name == "_cb" })?.value ?? ""

        // 处理逻辑...
        handleBridgeCall(method: method, params: params, callbackId: callbackId)

        decisionHandler(.cancel) // 取消导航
        return
    }

    decisionHandler(.allow)
}
```

### 8.2 Android 端拦截

```kotlin
// WebViewClient
webView.webViewClient = object : WebViewClient() {
    override fun shouldOverrideUrlLoading(
        view: WebView?,
        request: WebResourceRequest?
    ): Boolean {
        val url = request?.url?.toString() ?: return false

        if (url.startsWith("jsbridge://")) {
            try {
                // 解析 URL
                val uri = Uri.parse(url)
                val method = uri.host ?: ""
                val params = Uri.decode(uri.lastPathSegment ?: "{}")
                val callbackId = uri.getQueryParameter("_cb") ?: ""

                // 处理逻辑...
                handleBridgeCall(method, params, callbackId)
            } catch (e: Exception) {
                e.printStackTrace()
            }
            return true // 拦截
        }
        return false
    }
}
```

---

## 9. 常见问题

### Q1: 如何在浏览器中调试 JSBridge？

本项目的 `useJsBridge` 提供了两种浏览器模式：

1. **降级模式**（默认）：调用 `bridge.call()` 时会输出详细的引导信息到控制台，告知开发者需要哪些 Native 端配置
2. **模拟模式**：设置 `enableBrowserMock: true`，调用时会返回模拟数据，方便页面 UI 开发

### Q2: 调用超时了怎么办？

- 检查 Native 端是否已注册对应 Handler（iOS: `controller.add(self, name:)`）
- 检查 Android @JavascriptInterface 是否标注了 `@JavascriptInterface` 注解
- 检查 URL Scheme 拦截是否返回了 `decisionHandler(.cancel)` / `return true`
- 检查 Native 端回调时的 `callbackId` 是否正确传递

### Q3: URL Scheme 连续调用丢失？

某些系统会丢弃过于频繁的 URL Scheme 请求。建议：
- 请求间隔至少 100ms
- 使用 iframe 代替 `location.href`
- 必要时使用队列 + 间隔发送

### Q4: Android @JavascriptInterface 安全吗？

- API 17+ 强制要求 `@JavascriptInterface` 注解，未被注解的方法不可被 JS 调用
- API 16- 存在安全漏洞，建议最低 API 17+
- 不要在桥接方法中执行反射或动态代码执行
- 对传入参数做严格的类型校验

### Q5: 页面关闭时如何清理？

```typescript
import { onUnmounted } from 'vue'

onUnmounted(() => {
  // 取消注册所有 Handler
  bridge.unregisterHandler('onShareResult')
  bridge.unregisterHandler('onScanResult')

  // 取消所有事件监听（需保留回调引用）
  bridge.off('appState', myHandler)
})
```

---

## 10. URL Scheme 实现原理详解

### 10.1 整体通信架构

URL Scheme 是 JSBridge 中最通用的跨平台方案，不依赖 WebView 特定的 JS 接口注入能力，而是利用 **WebView 对 URL 导航的生命周期回调**来实现通信。

```
┌─────────────────────────────────────────────────────────────┐
│                     JS (H5 页面)                            │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  bridge.call('getDeviceInfo', params)                 │   │
│  │    │                                                  │   │
│  │    ├─ 1. 生成 callbackId (cb_xxxxx)                    │   │
│  │    ├─ 2. 存入 pendingCallbacks Map                     │   │
│  │    ├─ 3. 创建 iframe                                  │   │
│  │    │     src = 'jsbridge://getDeviceInfo/{"key":"val"  │   │
│  │    │                  ?_cb=cb_xxxxx'                   │   │
│  │    ├─ 4. 插入 DOM → WebView 触发 URL 导航请求          │   │
│  │    └─ 5. 等待 Promise resolve                          │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  window.addEventListener('_bridge_callback', fn)      │   │
│  │    ↑ Native 执行完毕后通过 evaluateJavaScript 触发     │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ iframe.src 变更
                            ▼
┌─────────────────────────────────────────────────────────────┐
│               WebView (Native 端)                           │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  iOS: WKNavigationDelegate                            │   │
│  │    decidePolicyFor navigationAction                   │   │
│  │    ├─ url.scheme == 'jsbridge'?                       │   │
│  │    ├─ 解析 url.host → method = 'getDeviceInfo'         │   │
│  │    ├─ 解析 url.path → params                          │   │
│  │    ├─ 解析 url.query → callbackId                     │   │
│  │    ├─ 执行原生逻辑                                     │   │
│  │    └─ evaluateJavaScript 回调 JS                       │   │
│  │       result = {...}                                  │   │
│  │       callbackId = cb_xxxxx                           │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Android: WebViewClient                               │   │
│  │    shouldOverrideUrlLoading                           │   │
│  │    ├─ url.startsWith('jsbridge://')?                   │   │
│  │    ├─ 解析 host/path/query                             │   │
│  │    ├─ return true (拦截)                               │   │
│  │    └─ evaluateJavascript 回调                          │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 10.2 JS → WebView（调用 Native）

#### 核心原理

H5 通过 **修改 iframe 的 src 为一个自定义 Scheme 的 URL**，触发 WebView 的 URL 导航请求。Native 端通过 WebView 的生命周期回调拦截该请求，解析 URL 中的方法名和参数。

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **JS 侧** | `document.createElement('iframe')` | 创建不可见 iframe |
| | `iframe.src = 'jsbridge://method/params?_cb=id'` | 设置自定义 Scheme URL |
| | `document.body.appendChild(iframe)` | 触发 URL 导航请求 |
| | `requestAnimationFrame(() => body.removeChild(iframe))` | 清理 iframe |
| **iOS 侧** | `WKNavigationDelegate.decidePolicyForNavigationAction` | 拦截所有导航请求 |
| | `URL.scheme` | 判断是否为自定义 Scheme ('jsbridge') |
| | `URL.host` | 获取方法名 (method) |
| | `URL.pathComponents` | 获取参数 |
| | `URLComponents.queryItems` | 获取 callbackId |
| | `decisionHandler(.cancel)` | **关键** — 取消导航，阻止 iframe 实际加载 |
| **Android 侧** | `WebViewClient.shouldOverrideUrlLoading` | 拦截 URL 加载请求 |
| | `Uri.parse(url).scheme` | 判断 Scheme |
| | `Uri.host` | 获取方法名 |
| | `Uri.getQueryParameter("_cb")` | 获取 callbackId |
| | `return true` | **关键** — 拦截 URL，阻止实际加载 |

#### 为什么用 iframe 而不是 location.href？

```typescript
// ❌ location.href 的问题：
// 1. 连续调用时只有最后一次生效（浏览器合并导航）
// 2. 会影响 WebView 的历史栈
// 3. 可能导致页面重新加载
window.location.href = 'jsbridge://methodA?data=1'
window.location.href = 'jsbridge://methodB?data=2' // methodA 被丢弃

// ✅ iframe 的优势：
// 1. 每次都是独立的导航请求，不会丢失
// 2. 不影响地址栏和历史栈
// 3. 不会触发页面重新加载
const iframe = document.createElement('iframe')
iframe.src = 'jsbridge://methodA?data=1'
iframe.style.display = 'none'
document.body.appendChild(iframe)
requestAnimationFrame(() => document.body.removeChild(iframe))
```

#### URL 格式规范

```
jsbridge://getDeviceInfo/{"key":"value"}?_cb=cb_1712345678_1
│        │  │              │                │
前缀    方法名 URL编码的参数                 回调ID
```

- **Scheme**: `jsbridge`（可配置，通过 `urlSchemePrefix` 选项）
- **Host**: 方法名
- **Path**: URL 编码后的 JSON 参数
- **Query `_cb`**: 回调 ID，用于 Native 执行完毕后通知 JS

---

### 10.3 WebView → JS（回调结果）

#### 核心原理

Native 端通过 `evaluateJavaScript`（iOS）或 `evaluateJavascript`（Android）直接在 WebView 中执行一段 JS 代码，触发 JS 侧预先注册的监听器。

#### 时序图

```
JS                          WebView (Native)
 │                              │
 ├─ call('getDeviceInfo')       │
 │   ├─ 生成 callbackId         │
 │   ├─ 存入 pendingCallbacks   │
 │   ├─ iframe.src = '...' ────→│
 │   │                          ├─ 拦截 URL
 │   │                          ├─ 解析 method/params
 │   │                          ├─ 执行原生逻辑
 │   │                          │   (GPS / 摄像头 / ...)
 │   │                          ├─ 构造结果 JSON
 │   │                          └─ evaluateJavaScript ──→
 │   │                            "window.dispatchEvent(   │
 │   │                              new CustomEvent(       │
 │   │                                '_bridge_callback',  │
 │   │                                { detail: {          │
 │   │                                  callbackId: 'cb_1',│
 │   │                                  result: {...}      │
 │   │                                }                    │
 │   │                              })                     │
 │   │                            )"                       │
 │   │                                                     │
 │   ├─ ← CustomEvent 触发                                  │
 │   ├─ 根据 callbackId 查找 Promise                        │
 │   ├─ clearTimeout(timer)                                │
 │   └─ resolve(result)                                    │
 │                              │
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `webView.evaluateJavaScript(jsString)` (iOS) | 在 WebView 中执行 JS 代码 |
| | `webView.evaluateJavascript(jsString, callback)` (Android) | 同上 |
| | `JSONSerialization.data(withJSONObject:)` (iOS) | 将 Native 数据序列化为 JSON 字符串 |
| | `JSONObject(json).toString()` (Android) | 同上 |
| **JS 侧** | `window.dispatchEvent(new CustomEvent(name, { detail }))` | 触发自定义事件 |
| | `window.addEventListener('_bridge_callback', handler)` | 监听 Native 回调 |
| | `CustomEvent.detail` | 承载 Native 回传的 callbackId + result/error |

#### 回调消息格式

```typescript
// Native 端执行的 JS 代码
window.dispatchEvent(new CustomEvent('_bridge_callback', {
  detail: {
    callbackId: 'cb_1712345678_1',          // 原样返回 JS 传入的 callbackId
    result: {                                 // 成功时的返回数据
      platform: 'iOS',
      osVersion: '17.5',
      deviceModel: 'iPhone 15 Pro'
    }
    // error: 'something went wrong'         // 失败时返回错误信息（与 result 二选一）
  }
}))
```

#### 回调 ID 匹配机制

```typescript
// JS 侧伪代码
const pendingCallbacks = new Map<string, {
  resolve: (value: any) => void,
  reject: (reason: any) => void,
  timer: number
}>()

// 发送调用时
const callbackId = generateCallbackId()   // → 'cb_1712345678_1'
pendingCallbacks.set(callbackId, { resolve, reject, timer })

// 接收回调时
window.addEventListener('_bridge_callback', (event: CustomEvent) => {
  const { callbackId, result, error } = event.detail
  const pending = pendingCallbacks.get(callbackId)
  if (!pending) return  // 可能是过期回调，忽略

  clearTimeout(pending.timer)
  pendingCallbacks.delete(callbackId)

  if (error) pending.reject(new Error(error))
  else       pending.resolve(result)
})
```

---

### 10.4 WebView → JS（事件推送）

#### 核心原理

与回调机制本质相同，但不需要 callbackId。Native 端在任意时刻主动调用 `evaluateJavaScript` 触发一个具名的 CustomEvent，JS 侧通过 `on(event, callback)` 注册监听器。

#### 时序图

```
Native                             JS
 │                                  │
 ├─ 某个原生事件触发                  │
 │   (app进入后台/网络变化/电量变化)    │
 │                                  │
 ├─ 构造事件数据 JSON                 │
 │                                  │
 └─ evaluateJavaScript ────────────→│
   "window.dispatchEvent(           │
      new CustomEvent('appState',   │
        { detail: {                 │
          state: 'background'       │
        }                           │
      })                            │
    )"                              │
                                    ├─ window.addEventListener('appState', fn)
                                    ├─ fn(detail) 执行
                                    └─ console.log('App 状态:', 'background')
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `webView.evaluateJavaScript(jsString)` | 在 WebView 中执行 JS 事件分发代码 |
| **JS 侧 (bridge.on)** | `window.addEventListener(eventName, handler)` | 注册事件监听器 |
| **JS 侧 (bridge.off)** | `window.removeEventListener(eventName, handler)` | 移除事件监听器 |
| **事件载体** | `new CustomEvent(name, { detail: data })` | 标准浏览器 API，可携带任意 JSON 数据 |

#### 事件 vs 回调的区别

| 维度 | Native → JS 回调 | Native → JS 事件 |
|---|---|---|
| **触发时机** | 响应 JS 的 `call()` 调用后 | Native 任意时刻主动推送 |
| **是否需要 callbackId** | ✅ 是（匹配对应的 Promise） | ❌ 否（广播式） |
| **监听方式** | `window.addEventListener('_bridge_callback')` | `window.addEventListener(eventName)` |
| **一对一/一对多** | 一对一（一个 call 对应一个回调） | 一对多（一个事件多个监听器） |
| **典型场景** | `getDeviceInfo` 的返回值 | `appState` 变化通知 |

---

### 10.5 JS → WebView（Handler 注册 + Native 调用）

#### 核心原理

JS 将回调函数挂载到 `window` 对象的具名属性上，Native 端通过 `evaluateJavaScript` 直接调用该函数。

#### 时序图

```
JS                                     Native
 │                                      │
 ├─ registerHandler('onShareResult',fn) │
 │   window.onShareResult = fn         │
 │                                      │
 │              (一段时间后)              │
 │                                      ├─ 用户完成分享操作
 │                                      │
 │                                      └─ evaluateJavaScript ──────→
 │                                        "window.onShareResult({    │
 │                                          success: true,          │
 │                                          platform: 'WeChat'      │
 │                                        })"                       │
 │                                                                   │
 ├─ ← fn(params) 被执行                                              │
 ├─ 处理分享结果                                                      │
 └─ return { handled: true }                                         │
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **JS 侧 (registerHandler)** | `window[name] = callback` | 将函数挂载到 window 的具名属性上 |
| **JS 侧 (unregisterHandler)** | `delete window[name]` | 从 window 上移除函数 |
| **Native 端** | `webView.evaluateJavaScript("window.onShareResult(#{json})")` | 直接调用 window 上的函数并传参 |

#### Handler 与 Event 的核心区别

```
Event:   Native → window.dispatchEvent(CustomEvent) → window.addEventListener
          广播式，一对多，无返回值

Handler: Native → window.handlerName(params) → 直接函数调用
          点对点，一对一，可以有返回值
```

| 维度 | Event (`on/off`) | Handler (`registerHandler`) |
|---|---|---|
| **JS 注册方式** | `window.addEventListener` | `window[name] = fn` |
| **Native 调用方式** | `evaluateJavaScript("dispatchEvent(...)")` | `evaluateJavaScript("window[name](...)")` |
| **多监听器支持** | ✅ 一个事件可绑多个监听器 | ❌ 一个 name 只能有一个 Handler |
| **返回值** | 无 | ✅ 可以有返回值（回传给 Native） |
| **取消注册** | `removeEventListener` | `delete window[name]` |
| **适用场景** | 系统状态变化（广播） | 操作结果回调（点对点） |

---

### 10.6 所用 API 汇总

| 通信方向 | 机制 | JS 端 API | iOS 端 API | Android 端 API |
|---|---|---|---|---|
| **JS → Native** | URL Scheme 拦截 | `iframe.src = 'jsbridge://...'` | `WKNavigationDelegate.decidePolicyForNavigationAction` | `WebViewClient.shouldOverrideUrlLoading` |
| **Native → JS 回调** | 自定义事件 | `addEventListener('_bridge_callback')` | `webView.evaluateJavaScript("dispatchEvent(...)")` | `webView.evaluateJavascript("dispatchEvent(...)", null)` |
| **Native → JS 事件** | 自定义事件 | `addEventListener(eventName)` | 同上 `evaluateJavaScript` | 同上 `evaluateJavascript` |
| **Native → JS Handler** | 直接函数调用 | `window[name] = fn` | `evaluateJavaScript("window[name](...)")` | `evaluateJavascript("window[name](...)", null)` |
| | | `delete window[name]` | | |

### 10.7 完整的数据流示例

以下展示一次完整的 `bridge.call('getDeviceInfo')` 调用全链路：

```
Step 1: JS 生成 callbackId + 创建 iframe
──────────────────────────────────────────
  callbackId = 'cb_1712345678_1'
  iframe.src = 'jsbridge://getDeviceInfo/{}?_cb=cb_1712345678_1'
  pendingCallbacks.set('cb_1712345678_1', promise)

Step 2: WebView 拦截 URL（Native 端）
──────────────────────────────────────────
  iOS:  decidePolicyFor navigationAction
          scheme = 'jsbridge'
          host = 'getDeviceInfo'
          query = '_cb=cb_1712345678_1'
        decisionHandler(.cancel)   ← 拦截导航

  Android: shouldOverrideUrlLoading
             startsWith('jsbridge://')
             Uri.host = 'getDeviceInfo'
             Uri.getQueryParameter('_cb') = 'cb_1712345678_1'
           return true   ← 拦截导航

Step 3: Native 执行原生逻辑
──────────────────────────────────────────
  iOS:  UIDevice.current.systemVersion
        UIDevice.current.model
        UIScreen.main.bounds

  Android: Build.VERSION.RELEASE
           Build.MODEL
           getScreenSize()

Step 4: Native 回调 JS
──────────────────────────────────────────
  iOS:  let json = '{"platform":"iOS","osVersion":"17.5",...}'
        let js = "window.dispatchEvent(new CustomEvent('_bridge_callback', {
                   detail: { callbackId: 'cb_1712345678_1', result: \(json) }
                 }))"
        webView.evaluateJavaScript(js)

  Android: val json = JSONObject(map).toString()
           val js = "window.dispatchEvent(new CustomEvent('_bridge_callback', {
                      detail: { callbackId: 'cb_1712345678_1', result: $json }
                    }))"
           webView.evaluateJavascript(js, null)

Step 5: JS 接收回调并 resolve Promise
──────────────────────────────────────────
  window.addEventListener('_bridge_callback', (event) => {
    const { callbackId, result } = event.detail
    // callbackId === 'cb_1712345678_1'
    pendingCallbacks.get(callbackId).resolve(result)
  })
```

---

## 11. messageHandlers 实现原理详解（iOS WKWebView）

### 11.1 整体通信架构

`messageHandlers` 是 iOS WKWebView 提供的原生 JS 桥接方案，通过 `WKUserContentController` 向 WebView 注入消息处理器。这是 **苹果官方推荐** 的方案，也是四者中最高效、最安全的。

```
┌─────────────────────────────────────────────────────────────┐
│                     JS (H5 页面)                            │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  bridge.call('getDeviceInfo', params)                 │   │
│  │    │                                                  │   │
│  │    ├─ 1. 生成 callbackId (cb_xxxxx)                    │   │
│  │    ├─ 2. 存入 pendingCallbacks Map                     │   │
│  │    ├─ 3. 直接调 bridge API                             │   │
│  │    │  window.webkit.messageHandlers                    │   │
│  │    │    ['getDeviceInfo'].postMessage({                │   │
│  │    │      ...params,                                   │   │
│  │    │      _callbackId: 'cb_xxxxx'                      │   │
│  │    │    })                                             │   │
│  │    └─ 4. 等待 Promise resolve                          │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  window.addEventListener('_bridge_callback', fn)      │   │
│  │    ↑ Native 执行完毕后通过 evaluateJavaScript 触发     │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ WKScriptMessage
                            ▼
┌─────────────────────────────────────────────────────────────┐
│               iOS WKWebView (Native 端)                     │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  WKUserContentController                             │   │
│  │    .add(self, name: "getDeviceInfo")                  │   │
│  │    .add(self, name: "showToast")                      │   │
│  │    .add(self, name: "scanQRCode")                     │   │
│  │    ...                                                │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  WKScriptMessageHandler                              │   │
│  │    func userContentController(                       │   │
│  │      _ controller: WKUserContentController,           │   │
│  │      didReceive message: WKScriptMessage             │   │
│  │    ) {                                               │   │
│  │      let method = message.name                       │   │
│  │      let body = message.body as? [String: Any]       │   │
│  │      let callbackId = body["_callbackId"]            │   │
│  │      // 执行原生逻辑...                                │   │
│  │      // evaluateJavaScript 回调                       │   │
│  │    }                                                 │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 11.2 JS → WebView（调用 Native）

#### 核心原理

Native 端通过 `WKUserContentController.add(_:name:)` 向 WebView 注册具名的消息处理器（Script Message Handler）。JS 端通过 `window.webkit.messageHandlers[name].postMessage(data)` 向指定处理器发送消息。这是 **异步通信**——`postMessage` 立即返回，Native 处理完毕后通过 `evaluateJavaScript` 回调结果。

#### 与 URL Scheme 的本质区别

| 对比维度 | messageHandlers | URL Scheme |
|---|---|---|
| **通信机制** | 直接调用 Native 注册的 Handler | 通过 URL 导航间接拦截 |
| **数据传递** | `postMessage` 参数直接传递（对象/JSON） | URL 编码后拼接在 URL 中 |
| **数据大小** | 无限制 | 受 URL 长度限制（2KB~8KB） |
| **性能** | 零拷贝，直接传递 | 需 URL 编码解码，有序列化开销 |
| **苹果推荐度** | ⭐⭐⭐⭐⭐ 官方推荐 | ⚠️ 不推荐，仅做兼容兜底 |

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `WKUserContentController.add(self, name:)` | 注册具名消息处理器，name 与 JS 端 method 对应 |
| | `WKScriptMessageHandler` 协议 | 接收 JS 消息的回调协议 |
| | `func userContentController(_:didReceive:)` | 消息到达时的回调方法 |
| | `WKScriptMessage.name` | 获取方法名（即注册时的 name） |
| | `WKScriptMessage.body` | 获取 JS 传递的数据（自动反序列化为 Any） |
| **JS 侧** | `window.webkit.messageHandlers` | WKWebView 自动注入的 JS 对象（只读） |
| | `.messageHandlers[name]` | 获取指定名称的消息处理器 |
| | `.postMessage(data)` | 向 Native 发送消息，data 可以是对象/数组/字符串/数字 |
| | `dispatchEvent(new CustomEvent(...))` | Native 回调结果给 JS |

#### 调用链详解

```javascript
// Step 1: JS 调用 postMessage
window.webkit.messageHandlers['getDeviceInfo'].postMessage({
  needBatteryLevel: true,       // 自定义参数
  _callbackId: 'cb_123456789'   // 回调 ID（应用层约定，非 API 内置）
})
// postMessage 是异步的，立即返回，不阻塞 JS

// Step 2: iOS 端接收消息
// func userContentController(_ controller: WKUserContentController,
//                            didReceive message: WKScriptMessage) {
//     if message.name == "getDeviceInfo" {
//         let body = message.body as! [String: Any]
//         let callbackId = body["_callbackId"] as! String
//         let needBattery = body["needBatteryLevel"] as? Bool
//         // 调用原生 API 获取信息...
//     }
// }

// Step 3: iOS 端执行完毕后回调 JS
// let result = ["platform": "iOS", "osVersion": "17.5"]
// let js = """
//   window.dispatchEvent(new CustomEvent('_bridge_callback', {
//     detail: { callbackId: 'cb_123456789', result: \(resultJSON) }
//   }))
// """
// webView.evaluateJavaScript(js, completionHandler: nil)

// Step 4: JS 侧收到回调，resolve Promise
window.addEventListener('_bridge_callback', (event) => {
  const { callbackId, result } = event.detail
  if (callbackId === 'cb_123456789') {
    // resolve(result)
  }
})
```

#### postMessage 可传递的数据类型

| 类型 | 示例 | Native 端接收类型 |
|---|---|---|
| 对象 | `{ key: "value" }` | `[String: Any]` (iOS) |
| 数组 | `[1, 2, 3]` | `[Any]` (iOS) |
| 字符串 | `"hello"` | `String` (iOS) |
| 数字 | `42` | `NSNumber` (iOS) |
| 布尔 | `true` | `NSNumber` (iOS) |
| null | `null` | `NSNull` (iOS) |

---

### 11.3 WebView → JS（回调结果）

#### 核心原理

与 URL Scheme 完全相同的回调机制：Native 通过 `evaluateJavaScript` 执行一段 JS 代码，触发 `window.dispatchEvent(new CustomEvent(...))`，JS 侧通过 `addEventListener` 监听。

#### 时序图

```
JS (H5)                    iOS WKWebView (Native)
 │                              │
 ├─ postMessage({               │
 │    _callbackId: 'cb_1',      │
 │    ...                       │
 │  }) ────────────────────────→│
 │                              ├─ WKScriptMessageHandler 接收
 │                              ├─ 解析 message.name / body
 │                              ├─ 执行原生逻辑
 │                              │   (UIDevice / CLLocation / ...)
 │                              ├─ 构造回调 JSON
 │                              └─ evaluateJavaScript ──────→
 │    "window.dispatchEvent(     │
 │      new CustomEvent(        │
 │        '_bridge_callback',   │
 │        { detail: {           │
 │          callbackId: 'cb_1', │
 │          result: {...}       │
 │        }                     │
 │      })                      │
 │    )"                        │
 │                              │
 ├─ ← CustomEvent 触发           │
 ├─ 匹配 callbackId              │
 └─ resolve(result)              │
 │                              │
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `webView.evaluateJavaScript(jsString, completionHandler)` | 在 WebView 上下文中执行 JS，可传参和获取返回值 |
| | `JSONSerialization.data(withJSONObject:)` | 将 Dictionary 序列化为 JSON 字符串 |
| **JS 侧** | `window.dispatchEvent(new CustomEvent(name, { detail }))` | 触发自定义事件 |
| | `window.addEventListener(name, handler)` | 监听自定义事件 |
| | `CustomEvent.detail` | 承载回调数据（callbackId + result/error） |

#### evaluateJavaScript 详解

```swift
// evaluateJavaScript 是 WKWebView 最核心的 JS 通信 API
// 签名:
webView.evaluateJavaScript(jsString: String,
                          completionHandler: ((Any?, Error?) -> Void)?)

// 用法 1: 执行 JS，获取返回值
webView.evaluateJavaScript("document.title") { result, error in
    // result = "前端技术实践" (String)
}

// 用法 2: 执行 JS，无返回值
webView.evaluateJavaScript("console.log('hello')", completionHandler: nil)

// 用法 3: 执行 JS，传递 JSON 数据（回调 JS 核心方式）
let result = ["platform": "iOS", "osVersion": "17.5"]
let jsonData = try! JSONSerialization.data(withJSONObject: result)
let jsonStr = String(data: jsonData, encoding: .utf8)!
let js = """
window.dispatchEvent(new CustomEvent('_bridge_callback', {
    detail: { callbackId: 'cb_1', result: \(jsonStr) }
}))
"""
webView.evaluateJavaScript(js, completionHandler: nil)
```

---

### 11.4 WebView → JS（事件推送）

#### 核心原理

与 URL Scheme 完全相同。Native 通过 `evaluateJavaScript` 派发 CustomEvent。

```swift
// iOS Native 推送事件到 JS
let eventData = ["state": "background"]
let jsonData = try! JSONSerialization.data(withJSONObject: eventData)
let jsonStr = String(data: jsonData, encoding: .utf8)!
let js = "window.dispatchEvent(new CustomEvent('appState', { detail: \(jsonStr) }))"
webView.evaluateJavaScript(js, completionHandler: nil)
```

#### 所用 API

与 URL Scheme 的事件推送完全一致，参见 [10.4 节](#104-webview--js事件推送)。

---

### 11.5 JS → WebView（Handler 注册 + Native 调用）

#### 核心原理

与 URL Scheme 完全相同。JS 将函数挂载到 `window[name]`，Native 通过 `evaluateJavaScript` 调用。

```swift
// iOS Native 调用 JS Handler
let params = ["success": true, "platform": "WeChat"]
let jsonData = try! JSONSerialization.data(withJSONObject: params)
let jsonStr = String(data: jsonData, encoding: .utf8)!
let js = "window.onShareResult(\(jsonStr))"
webView.evaluateJavaScript(js, completionHandler: nil)
```

#### 所用 API

参见 [10.5 节](#105-js--webviewhandler-注册--native-调用)。

---

### 11.6 所用 API 汇总

| 通信方向 | JS 端 API | iOS 端 API | 备注 |
|---|---|---|---|
| **JS → Native** | `window.webkit.messageHandlers[name].postMessage(data)` | `WKUserContentController.add(_:name:)` | name 必须两端一致 |
| | | `WKScriptMessageHandler.userContentController(_:didReceive:)` | 接收消息的入口 |
| | | `WKScriptMessage.name / body` | 解析方法名和数据 |
| **Native → JS 回调** | `addEventListener('_bridge_callback', fn)` | `webView.evaluateJavaScript(js)` | 异步回调 |
| **Native → JS 事件** | `addEventListener(eventName, fn)` | `webView.evaluateJavaScript(js)` | 主动推送 |
| **Native → JS Handler** | `window[name] = fn` | `webView.evaluateJavaScript("window[name](...)")` | 直接调用 |

---

### 11.7 完整数据流示例

```
Step 1: JS 调用 postMessage
──────────────────────────────────────────
  window.webkit.messageHandlers['getDeviceInfo'].postMessage({
    needBatteryLevel: true,
    _callbackId: 'cb_1712345678_1'
  })

Step 2: iOS WKWebView 接收消息
──────────────────────────────────────────
  func userContentController(_ controller: WKUserContentController,
                             didReceive message: WKScriptMessage) {
    guard message.name == "getDeviceInfo" else { return }
    let body = message.body as! [String: Any]
    let callbackId = body["_callbackId"] as! String

Step 3: 执行原生逻辑
──────────────────────────────────────────
    let device = UIDevice.current
    let screen = UIScreen.main
    let result: [String: Any] = [
      "platform": "iOS",
      "osVersion": device.systemVersion,
      "deviceModel": device.model,
      "screenSize": "\(screen.bounds.width)x\(screen.bounds.height)",
      "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? ""
    ]

Step 4: evaluateJavaScript 回调
──────────────────────────────────────────
    let jsonData = try! JSONSerialization.data(withJSONObject: result)
    let jsonStr = String(data: jsonData, encoding: .utf8)!
    let js = """
      window.dispatchEvent(new CustomEvent('_bridge_callback', {
        detail: { callbackId: '\(callbackId)', result: \(jsonStr) }
      }))
    """
    webView.evaluateJavaScript(js, completionHandler: nil)
  }

Step 5: JS 接收回调
──────────────────────────────────────────
  // 参见 URL Scheme 章节 Step 5（机制完全相同）
```

---

## 12. @JavascriptInterface 实现原理详解（Android WebView）

### 12.1 整体通信架构

`@JavascriptInterface` 是 Android WebView 提供的官方 JS 桥接方案。Native 端将一个 Java/Kotlin 对象注入到 WebView 的 JS 全局作用域中，JS 端可以直接调用该对象上的方法。这是 **四者中唯一支持同步返回值** 的方案。

```
┌─────────────────────────────────────────────────────────────┐
│                     JS (H5 页面)                            │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  bridge.call('getDeviceInfo', params)                 │   │
│  │    │                                                  │   │
│  │    ├─ 直接调用 window 上的桥接对象                     │   │
│  │    │  const json = window.NativeBridge.call(          │   │
│  │    │    'getDeviceInfo',                              │   │
│  │    │    JSON.stringify(params)                        │   │
│  │    │  )                                               │   │
│  │    ├─ 同步返回 JSON 字符串                              │   │
│  │    └─ JSON.parse(json)                                │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  window.addEventListener(eventName, fn)               │   │
│  │    ↑ Native 通过 evaluateJavascript 派发事件           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ 同步调用
                            ▼
┌─────────────────────────────────────────────────────────────┐
│               Android WebView (Native 端)                   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  webView.addJavascriptInterface(                     │   │
│  │    JsBridge(),          ← Java/Kotlin 对象            │   │
│  │    "NativeBridge"       ← JS 中的全局变量名            │   │
│  │  )                                                    │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  class JsBridge {                                     │   │
│  │    @JavascriptInterface                               │   │
│  │    fun call(method: String,                           │   │
│  │              params: String): String {                │   │
│  │      return when(method) {                            │   │
│  │        "getDeviceInfo" -> handleDeviceInfo()          │   │
│  │        "showToast" -> handleShowToast(params)         │   │
│  │        else -> """{"error":"unknown"}"""              │   │
│  │      }                                                │   │
│  │    }                                                  │   │
│  │  }                                                    │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 12.2 JS → WebView（调用 Native）

#### 核心原理

Android 通过 `WebView.addJavascriptInterface(object, name)` 将一个 Java/Kotlin 对象注入到 WebView 的 JS 全局作用域中，以 `window[name]` 的形式暴露。JS 端可以直接调用该对象上标注了 `@JavascriptInterface` 的方法。**方法返回值会同步返回给 JS**，无需回调机制。

#### 与 messageHandlers 的本质区别

| 对比维度 | @JavascriptInterface | messageHandlers |
|---|---|---|
| **通信机制** | 对象方法注入，JS 直接调用 Java 方法 | 消息发布-订阅，postMessage 异步 |
| **返回值** | ✅ **同步返回**，方法 return 即结果 | ❌ 异步，需通过 evaluateJavaScript 回调 |
| **数据序列化** | 需手动 `JSON.stringify` / `JSON.parse` | `postMessage` 自动处理，body 直接是对象 |
| **线程模型** | 在绑定线程执行（API 19+ 子线程） | 在主线程回调 |
| **安全性** | 需标注 `@JavascriptInterface`（API 17+） | WKWebView 自动隔离 |

#### 为什么 @JavascriptInterface 能同步返回？

Android WebView 的 JS 引擎（V8 / WebKit JavaScriptCore）与 Java/Kotlin 运行时之间通过 **JNI（Java Native Interface）** 桥接。当 JS 调用 `window.NativeBridge.call(...)` 时：

1. WebView 内部将 JS 调用路由到 Java 对象的对应方法
2. JNI 调用在 WebView 的内置线程池中执行（API 19+，不阻塞 UI）
3. **Java 方法执行期间，JS 线程挂起等待**
4. Java 方法返回后，返回值通过 JNI 传回 JS 引擎
5. JS 线程恢复执行，拿到返回值

这就是同步调用的本质——JS 线程会阻塞等待 Java 方法返回。

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `webView.addJavascriptInterface(bridgeObj, name)` | 注入桥接对象到 JS 全局作用域 |
| | `@JavascriptInterface` 注解 | 标注可被 JS 调用的方法（API 17+ 必须） |
| **JS 端** | `window[name]` | 访问注入的桥接对象 |
| | `.call(method, paramsJson)` | 调用 Native 方法（方法名由注入对象定义） |
| | `JSON.stringify()` / `JSON.parse()` | 参数和返回值的序列化/反序列化 |

#### 调用链详解

```javascript
// Step 1: JS 调用注入的 Native 方法（同步！）
const resultJson = window.NativeBridge.call(
  'getDeviceInfo',
  JSON.stringify({ needBatteryLevel: true })
)
// JS 线程在这里阻塞，等待 Java 方法返回

// Step 2: 返回值已就绪
const result = JSON.parse(resultJson)
console.log(result.platform) // "Android"
```

```kotlin
// Step 1: Native 端注入桥接对象
class JsBridge {
    @JavascriptInterface  // API 17+ 必须标注，否则 JS 无法调用
    fun call(method: String, params: String): String {
        return when (method) {
            "getDeviceInfo" -> {
                // 调用 Android API 获取设备信息
                val info = mapOf(
                    "platform" to "Android",
                    "osVersion" to Build.VERSION.RELEASE,
                    "deviceModel" to Build.MODEL,
                    "screenSize" to getScreenSize()
                )
                JSONObject(info).toString()  // 同步返回 JSON
            }
            "showToast" -> {
                val json = JSONObject(params)
                val message = json.optString("message", "")
                // Toast 需要主线程
                Handler(Looper.getMainLooper()).post {
                    Toast.makeText(context, message, Toast.LENGTH_SHORT).show()
                }
                """{"success": true}"""
            }
            else -> """{"error": "unknown method: $method"}"""
        }
    }
}

// 注入
webView.addJavascriptInterface(JsBridge(), "NativeBridge")
// 现在 JS 端可以通过 window.NativeBridge.call() 调用
```

#### ⚠️ 子线程注意事项

API 19+ 的 WebView 在**子线程**中执行 `@JavascriptInterface` 方法。这意味着：
- 不能直接操作 UI（需 `Handler(Looper.getMainLooper()).post {}`）
- 不能直接访问主线程专属对象（如 Activity 的成员变量）
- 适合执行非 UI 操作（数据查询、文件 I/O、网络请求）

```kotlin
@JavascriptInterface
fun getLocation(params: String): String {
    // ❌ 错误：不能在子线程直接操作 UI
    // Toast.makeText(context, "获取位置中...", Toast.LENGTH_SHORT).show()

    // ✅ 正确：通过 Handler 切回主线程
    Handler(Looper.getMainLooper()).post {
        Toast.makeText(context, "获取位置中...", Toast.LENGTH_SHORT).show()
    }

    // ✅ 非 UI 操作可以直接执行
    val location = getLastKnownLocation()  // 不涉及 UI 的操作
    return JSONObject(location).toString()
}
```

#### 安全约束

```kotlin
// ❌ 不标注 @JavascriptInterface → API 17+ 无法调用
fun unsafeMethod(): String = "hacked"

// ✅ 正确标注
@JavascriptInterface
fun safeMethod(): String = "ok"

// ❌ 不要接受通用类型
@JavascriptInterface
fun dangerous(any: Any): String = "???"

// ✅ 只接受明确的 String 类型
@JavascriptInterface
fun safe(input: String): String = "ok"
```

---

### 12.3 WebView → JS（回调结果）

#### 核心原理

@JavascriptInterface 本身是同步的，但某些 Native 操作是异步的（如 GPS 定位、扫码启动）。这时需要 Native 端通过 `evaluateJavascript` 将结果回调给 JS。

有两种模式：

**模式 A：同步返回（适合快速操作）**
```kotlin
@JavascriptInterface
fun getDeviceInfo(params: String): String {
    // 直接返回，JS 端同步拿到结果
    val info = mapOf("platform" to "Android", ...)
    return JSONObject(info).toString()
}
```

**模式 B：异步回调（适合耗时操作）**
```kotlin
@JavascriptInterface
fun startScan(params: String): String {
    // 先返回一个"已启动"状态
    Handler(Looper.getMainLooper()).post {
        startScannerActivity { qrResult ->
            // 扫码完成后通过 evaluateJavascript 回调
            val result = mapOf("result" to qrResult, "format" to "QR_CODE")
            val json = JSONObject(result).toString()
            val js = "window.dispatchEvent(new CustomEvent('_bridge_callback', {
                detail: { callbackId: 'cb_xxx', result: $json }
            }))"
            webView.evaluateJavascript(js, null)
        }
    }
    return """{"status": "scanning"}"""
}
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `webView.evaluateJavascript(jsString, callback)` | 执行 JS 代码（与 iOS 的 evaluateJavaScript 对应） |
| | `JSONObject(obj).toString()` | 数据序列化为 JSON |
| **JS 侧** | `JSON.parse()` | 解析同步返回值 |
| | `addEventListener('_bridge_callback', fn)` | 接收异步回调（与 URL Scheme / messageHandlers 相同） |

---

### 12.4 WebView → JS（事件推送）

#### 核心原理

与 iOS 完全相同：通过 `evaluateJavascript` 执行 JS 代码，派发 CustomEvent。

```kotlin
// Android Native 推送事件到 JS
val eventData = JSONObject().apply { put("state", "background") }
val js = "window.dispatchEvent(new CustomEvent('appState', { detail: $eventData }))"
webView.evaluateJavascript(js, null)
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **Native 端** | `webView.evaluateJavascript(jsString, valueCallback?)` | 与 iOS 的 evaluateJavaScript 对应 |
| | | 第二个参数可选，接收 JS 返回值 |
| **JS 侧** | `window.addEventListener(eventName, fn)` | 监听事件 |

⚠️ `evaluateJavascript` 与 `evaluateJavaScript` 的区别：

| 对比 | iOS `evaluateJavaScript` | Android `evaluateJavascript` |
|---|---|---|
| 返回值 | `completionHandler` 闭包异步返回 | `ValueCallback` 回调异步返回 |
| 返回值类型 | `Any?`（自动桥接） | `String?`（始终返回字符串） |
| 空返回值 | `nil` | `"null"` 字符串 |
| 错误处理 | `completionHandler` 的 `Error?` 参数 | 无错误回调 |

---

### 12.5 JS → WebView（Handler 注册 + Native 调用）

#### 核心原理

与 URL Scheme 完全相同。JS 将函数挂载到 `window[name]`，Native 通过 `evaluateJavascript` 调用。

```kotlin
// Android Native 调用 JS Handler
val params = JSONObject().apply {
    put("success", true)
    put("platform", "WeChat")
}
val js = "window.onShareResult($params)"
webView.evaluateJavascript(js, null)
```

#### 所用 API

参见 [10.5 节](#105-js--webviewhandler-注册--native-调用)。

---

### 12.6 所用 API 汇总

| 通信方向 | JS 端 API | Android 端 API | 备注 |
|---|---|---|---|
| **JS → Native**（同步） | `window[bridgeName].call(method, paramsJson)` | `webView.addJavascriptInterface(obj, name)` | 同步返回 JSON |
| | | `@JavascriptInterface` 注解 | API 17+ 必须 |
| | | `JSONObject(obj).toString()` | 序列化返回值 |
| **JS → Native**（异步） | `addEventListener('_bridge_callback', fn)` | `webView.evaluateJavascript(js, cb)` | 耗时操作需异步回调 |
| **Native → JS 事件** | `addEventListener(eventName, fn)` | `webView.evaluateJavascript(js, null)` | 事件推送 |
| **Native → JS Handler** | `window[name] = fn` | `webView.evaluateJavascript("window[name](...)", null)` | 直接调用 |

---

### 12.7 完整数据流示例

```
Step 1: JS 同步调用
──────────────────────────────────────────
  const json = window.NativeBridge.call(
    'getDeviceInfo',
    JSON.stringify({ needBattery: true })
  )
  // JS 线程阻塞，等待 Java 返回

Step 2: Android @JavascriptInterface 接收
──────────────────────────────────────────
  @JavascriptInterface
  fun call(method: String, params: String): String {
    if (method == "getDeviceInfo") {
      // 在子线程中执行

Step 3: 执行原生逻辑
──────────────────────────────────────────
      val display = (context.getSystemService(Context.WINDOW_SERVICE)
                      as WindowManager).defaultDisplay
      val point = Point()
      display.getRealSize(point)
      val info = mapOf(
        "platform" to "Android",
        "osVersion" to Build.VERSION.RELEASE,
        "deviceModel" to Build.MODEL,
        "screenSize" to "${point.x}x${point.y}",
        "appVersion" to getAppVersion()
      )

Step 4: 同步返回 JSON
──────────────────────────────────────────
      return JSONObject(info).toString()
    }
    return """{"error":"unknown"}"""
  }

Step 5: JS 收到返回值
──────────────────────────────────────────
  const result = JSON.parse(json)
  // JS 线程恢复执行
  console.log(result.platform) // "Android"

  注意：如果操作是异步的（如扫码、定位），
  则 @JavascriptInterface 方法先返回"启动成功"，
  实际操作完成后通过 evaluateJavascript + CustomEvent 回调。
```

---

## 13. prompt 实现原理详解

### 13.1 整体通信架构

`prompt` 策略是最早期的 JSBridge 方案，利用 **`window.prompt()` 对话框可以被 WebView 拦截** 的特性实现通信。JS 调用 `prompt(jsonString)` 时会弹出一个输入对话框，Native 端通过 `WebChromeClient.onJsPrompt`（Android）或 `UIWebView` 的 `shouldStartLoadWithRequest`（iOS 旧版）拦截，解析参数并返回结果。

**⚠️ 现代开发中不推荐此方案**，仅用于兼容旧版 iOS UIWebView（iOS 8 以下，不支持 WKWebView 的场景）。

```
┌─────────────────────────────────────────────────────────────┐
│                     JS (H5 页面)                            │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  bridge.call('getDeviceInfo', params)                 │   │
│  │    │                                                  │   │
│  │    ├─ const json = prompt(JSON.stringify({            │   │
│  │    │   method: 'getDeviceInfo',                       │   │
│  │    │   params: {...},                                  │   │
│  │    │   _callbackId: 'cb_1'                            │   │
│  │    │ }))                                              │   │
│  │    ├─ ⏸️ JS 线程阻塞等待用户/ Native 输入              │   │
│  │    ├─ ← Native 通过返回值传入 JSON                     │   │
│  │    └─ JSON.parse(json)                                │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  window.addEventListener(eventName, fn)               │   │
│  │    ↑ Native 通过 evaluateJavascript 派发事件           │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ prompt() 对话框
                            ▼
┌─────────────────────────────────────────────────────────────┐
│               Android WebView (Native 端)                   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  WebChromeClient.onJsPrompt                          │   │
│  │    override fun onJsPrompt(                          │   │
│  │      view: WebView?,                                 │   │
│  │      url: String?,                                   │   │
│  │      message: String?,      ← prompt() 参数            │   │
│  │      defaultValue: String?,                          │   │
│  │      result: JsResult?       ← 用于返回结果            │   │
│  │    ): Boolean {                                      │   │
│  │      // 解析 message 中的 JSON                        │   │
│  │      // 执行原生逻辑                                   │   │
│  │      result?.confirm(jsonResult)  ← 返回给 JS         │   │
│  │      return true               ← 拦截对话框           │   │
│  │    }                                                  │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 13.2 JS → WebView（调用 Native）

#### 核心原理

JS 调用 `window.prompt(message)` 时，Native 端的 `WebChromeClient.onJsPrompt` 被触发。Native 解析 `message` 中的 JSON（含方法名和参数），执行对应逻辑，然后通过 `JsResult.confirm(resultJson)` 将结果返回给 JS。

**prompt 是同步的**——JS 线程会一直阻塞，直到 Native 调用 `JsResult.confirm()` 或用户手动输入。

#### 与其他方案的本质区别

| 对比维度 | prompt | @JavascriptInterface | messageHandlers | URL Scheme |
|---|---|---|---|---|
| **通信机制** | 对话框拦截 | 对象注入 | 消息处理器 | URL 导航拦截 |
| **同步/异步** | ⚠️ **同步阻塞** | ✅ 同步（不阻塞 UI） | 异步 | 异步 |
| **阻塞 JS 线程** | ✅ 是（JS 线程挂起） | ✅ 是（返回前挂起） | ❌ 否 | ❌ 否 |
| **UI 线程阻塞** | ❌ 不阻塞（WebChromeClient 在主线程） | ✅ 不阻塞（API 19+ 子线程） | ❌ 主线程回调 | ❌ 主线程回调 |
| **数据类型** | 字符串 JSON | 字符串 JSON | 任意对象 | URL 编码字符串 |
| **推荐度** | ❌ 不推荐 | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐（iOS） | ⭐⭐⭐⭐（兼容） |

#### prompt 阻塞的本质

```typescript
// JS 线程在这里完全挂起
const result = prompt(JSON.stringify({ method: 'getDeviceInfo' }))
// 这行代码在 prompt 返回前不会执行
console.log('用户/ Native 返回了:', result)
```

这与 `alert()` 和 `confirm()` 的行为完全一致——浏览器内置的模态对话框都会阻塞 JS 执行。

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **JS 端** | `window.prompt(message)` | 显示输入对话框，返回用户输入（或 Native 注入的返回值） |
| | `JSON.stringify()` / `JSON.parse()` | 序列化/反序列化通信数据 |
| **Android 端** | `WebChromeClient.onJsPrompt(view, url, message, defaultValue, result)` | 拦截 prompt 对话框 |
| | `JsResult.confirm(value)` | 向 JS 返回结果（代替用户输入） |
| | `return true` | 拦截对话框（不显示 UI） |
| **iOS 端（旧版）** | `UIWebViewDelegate.webView(_:shouldStartLoadWith: ...)` | 通过 URL 拦截模拟（非标准） |

#### 调用链详解

```javascript
// Step 1: JS 调用 prompt（同步阻塞）
const resultStr = prompt(JSON.stringify({
  method: 'getDeviceInfo',
  params: { needBattery: true },
  _callbackId: 'cb_1'
}))
// JS 线程挂起在此行

// Step 4: Native 返回后，JS 恢复执行
const result = JSON.parse(resultStr)
console.log(result.platform)
```

```kotlin
// Step 2: Android WebChromeClient 拦截
override fun onJsPrompt(
    view: WebView?,
    url: String?,
    message: String?,       // ← JS 传入的 JSON
    defaultValue: String?,
    result: JsResult?       // ← 用于返回结果给 JS
): Boolean {

    // Step 3: 解析并执行
    try {
        val json = JSONObject(message ?: "{}")
        val method = json.optString("method")
        val params = json.optString("params", "{}")
        val callbackId = json.optString("_callbackId", "")

        val output = when (method) {
            "getDeviceInfo" -> {
                val info = mapOf(
                    "platform" to "Android",
                    "osVersion" to Build.VERSION.RELEASE,
                    "deviceModel" to Build.MODEL
                )
                JSONObject(info).toString()
            }
            else -> """{"error":"unknown method: $method"}"""
        }

        // 返回结果给 JS（prompt 的返回值）
        result?.confirm(output)
    } catch (e: Exception) {
        result?.confirm("""{"error":"${e.message}"}""")
    }

    return true  // 拦截对话框，不显示 UI
}
```

#### ⚠️ prompt 的致命缺陷

1. **阻塞 JS 线程**：长时间操作会导致页面完全无响应
2. **UI 闪烁风险**：某些系统 WebView 在拦截前会短暂显示对话框
3. **iOS 不标准**：WKWebView 不支持 onJsPrompt，UIWebView 只能通过 URL 拦截模拟
4. **用户干扰**：如果 Native 未拦截，用户会看到真实的输入对话框
5. **无类型安全**：所有数据都通过字符串 JSON 传递

---

### 13.3 WebView → JS（回调结果）

#### 核心原理

prompt 本身的特性决定了它是 **同步返回** 的——`JsResult.confirm(value)` 的 value 直接成为 `prompt()` 的返回值。但如果有异步操作（如定位），仍需要通过 `evaluateJavascript` + CustomEvent 机制。

```kotlin
// 方式一：同步返回（适合快速操作）
override fun onJsPrompt(...): Boolean {
    result?.confirm("""{"platform":"Android","osVersion":"14"}""")
    return true
}

// 方式二：异步回调（适合耗时操作）
override fun onJsPrompt(...): Boolean {
    val callbackId = JSONObject(message).optString("_callbackId")
    result?.confirm("""{"status":"processing"}""")  // 先返回

    // 异步执行完毕后回调
    Handler(Looper.getMainLooper()).postDelayed({
        val js = """
          window.dispatchEvent(new CustomEvent('_bridge_callback', {
            detail: { callbackId: '$callbackId', result: {"done": true} }
          }))
        """
        webView.evaluateJavascript(js, null)
    }, 1000)

    return true
}
```

#### 所用 API

| 角色 | API / 机制 | 说明 |
|---|---|---|
| **同步返回** | `JsResult.confirm(jsonString)` | prompt 的返回值，JS 端 prompt() 直接拿到 |
| **异步回调** | `webView.evaluateJavascript(js, null)` | 与 @JavascriptInterface 相同 |
| **JS 侧** | `window.addEventListener('_bridge_callback', fn)` | 接收异步回调 |

---

### 13.4 WebView → JS（事件推送）

#### 核心原理

与 @JavascriptInterface 和 messageHandlers 完全相同：通过 `evaluateJavascript` 派发 CustomEvent。

#### 所用 API

参见 [12.4 节](#124-webview--js事件推送)。

---

### 13.5 JS → WebView（Handler 注册 + Native 调用）

#### 核心原理

与 URL Scheme 完全相同。JS 将函数挂载到 `window[name]`，Native 通过 `evaluateJavascript` 调用。

#### 所用 API

参见 [10.5 节](#105-js--webviewhandler-注册--native-调用)。

---

### 13.6 所用 API 汇总

| 通信方向 | JS 端 API | Android 端 API | 备注 |
|---|---|---|---|
| **JS → Native**（同步） | `window.prompt(jsonString)` | `WebChromeClient.onJsPrompt` | 同步阻塞，不推荐 |
| | | `JsResult.confirm(value)` | 返回结果给 JS |
| **JS → Native**（异步） | `addEventListener('_bridge_callback', fn)` | `webView.evaluateJavascript(js, null)` | 异步回调 |
| **Native → JS 事件** | `addEventListener(eventName, fn)` | `webView.evaluateJavascript(js, null)` | 事件推送 |
| **Native → JS Handler** | `window[name] = fn` | `webView.evaluateJavascript("window[name](...)", null)` | 直接调用 |

---

### 13.7 完整数据流示例

```
Step 1: JS 调用 prompt（同步阻塞）
──────────────────────────────────────────
  const result = prompt(JSON.stringify({
    method: 'getDeviceInfo',
    params: {},
    _callbackId: 'cb_1712345678_1'
  }))
  // ⏸️ JS 线程挂起

Step 2: Android WebChromeClient 拦截
──────────────────────────────────────────
  override fun onJsPrompt(
    view: WebView?,
    url: String?,
    message: String?,
    defaultValue: String?,
    result: JsResult?
  ): Boolean {
    val json = JSONObject(message)

Step 3: 解析并执行原生逻辑
──────────────────────────────────────────
    val method = json.optString("method")
    if (method == "getDeviceInfo") {
      val info = mapOf(
        "platform" to "Android",
        "osVersion" to Build.VERSION.RELEASE
      )

Step 4: 通过 JsResult.confirm 返回结果
──────────────────────────────────────────
      result?.confirm(JSONObject(info).toString())
    }
    return true
  }

Step 5: JS 线程恢复，拿到返回值
──────────────────────────────────────────
  const deviceInfo = JSON.parse(result)
  console.log(deviceInfo.platform) // "Android"
  // JS 从挂起状态恢复执行

  注意：prompt 阻塞期间，页面所有 JS 都暂停执行，
  包括动画、定时器、滚动事件等。长时间操作应避免使用。
```

---

### 13.8 四种策略完整对比

| 维度 | messageHandlers | @JavascriptInterface | URL Scheme | prompt |
|---|---|---|---|---|
| **平台** | iOS WKWebView | Android WebView | 跨平台 | 跨平台（旧版） |
| **官方推荐** | ✅ 苹果推荐 | ✅ Google 推荐 | ⚠️ 兼容方案 | ❌ 不推荐 |
| **JS → Native** | `webkit.messageHandlers[name].postMessage()` | `window[bridge].call()` | `iframe.src = 'scheme://...'` | `prompt(JSON)` |
| **返回方式** | 异步 CustomEvent | 同步 return / 异步 CustomEvent | 异步 CustomEvent | 同步 JsResult.confirm |
| **阻塞 JS** | ❌ 否 | ✅ 是 | ❌ 否 | ✅ 是 |
| **数据大小** | 无限制 | 无限制 | URL 长度限制 | 无限制 |
| **数据类型** | 任意对象 | JSON 字符串 | URL 编码字符串 | JSON 字符串 |
| **调试难度** | ⭐⭐ | ⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐ |
| **兼容性** | iOS 8+ | Android 4.2+ | 全部 | 全部（需 WebView 支持） |
| **安全性** | 高 | 中（需注解） | 低（URL 伪造） | 低（prompt 伪造） |
| **性能** | 最快 | 快 | 中（URL 编解码） | 慢（阻塞） |

---

> **文档版本**: 1.0.0
> **最后更新**: 2026-07-03
> **相关代码**: `src/composables/useJsBridge.ts` | `src/views/jsbridge/Demo.vue`
