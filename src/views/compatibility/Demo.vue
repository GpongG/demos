<script setup lang="ts">
import { ref, computed } from 'vue'

// ===================== 类型 =====================
interface Scenario {
  title: string
  desc: string
  code: string
  /** 当前浏览器是否支持该特性的检测函数 */
  detect: () => { supported: boolean; detail: string }
  /** 模拟降级演示的交互 HTML */
  demoHTML: string
}

interface Category {
  name: string
  icon: string
  scenarios: Scenario[]
}

// ===================== 辅助函数 =====================
function testWebPSupport(): boolean {
  const canvas = document.createElement('canvas')
  return canvas.toDataURL('image/webp').startsWith('data:image/webp')
}

function testWebGLSupport(): { supported: boolean; detail: string } {
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    if (!gl) return { supported: false, detail: 'WebGL 上下文创建失败' }
    const debugInfo = (gl as any).getExtension('WEBGL_debug_renderer_info')
    const renderer = debugInfo
      ? (gl as any).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : '未知'
    return { supported: true, detail: `渲染器: ${renderer}` }
  } catch {
    return { supported: false, detail: 'WebGL 不可用' }
  }
}

function testWebGPUSupport(): boolean {
  return typeof (navigator as any).gpu !== 'undefined'
}

function testWasmSupport(): boolean {
  try {
    if (typeof WebAssembly !== 'undefined') {
      const module = new WebAssembly.Module(new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]))
      return module instanceof WebAssembly.Module
    }
  } catch { /* ignore */ }
  return false
}

function testCSSSupports(property: string, value: string): boolean {
  return CSS.supports(property, value)
}

function testLocalStorage(): { supported: boolean; detail: string } {
  try {
    const key = '__test__'
    localStorage.setItem(key, '1')
    localStorage.removeItem(key)
    return { supported: true, detail: `可用 (配额约 ${typeof navigator.storage?.estimate === 'function' ? '需查询' : '~5MB'})` }
  } catch {
    return { supported: false, detail: '不可用（可能为隐私模式或已禁用）' }
  }
}

function testSessionStorage(): { supported: boolean; detail: string } {
  try {
    const key = '__test__'
    sessionStorage.setItem(key, '1')
    sessionStorage.removeItem(key)
    return { supported: true, detail: '可用' }
  } catch {
    return { supported: false, detail: '不可用' }
  }
}

function testIndexedDB(): { supported: boolean; detail: string } {
  try {
    indexedDB.open('__test__')
    return { supported: true, detail: '可用' }
  } catch {
    return { supported: false, detail: '不可用' }
  }
}

function testCookie(): { supported: boolean; detail: string } {
  try {
    document.cookie = '__test__=1; path=/; max-age=5'
    const ok = document.cookie.includes('__test__=1')
    return { supported: ok, detail: ok ? '可用' : '不可用（可能禁用 Cookie）' }
  } catch {
    return { supported: false, detail: '不可用' }
  }
}

function testIntersectionObserver(): { supported: boolean; detail: string } {
  if (typeof IntersectionObserver !== 'undefined') {
    return { supported: true, detail: 'IntersectionObserver 可用' }
  }
  return { supported: false, detail: 'IntersectionObserver 不可用，需 polyfill 或降级到 scroll 事件' }
}

// testResizeObserver 和 testMutationObserver 函数已移除（未使用）

function parseUA(): { browser: string; version: string; os: string; mobile: boolean } {
  const ua = navigator.userAgent
  let browser = '未知'
  let version = ''
  let os = '未知'
  let mobile = false

  if (/Edg\//.test(ua)) {
    browser = 'Edge'
    version = ua.match(/Edg\/([\d.]+)/)?.[1] || ''
  } else if (/Chrome\//.test(ua) && !/Edg\//.test(ua)) {
    browser = 'Chrome'
    version = ua.match(/Chrome\/([\d.]+)/)?.[1] || ''
  } else if (/Firefox\//.test(ua)) {
    browser = 'Firefox'
    version = ua.match(/Firefox\/([\d.]+)/)?.[1] || ''
  } else if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) {
    browser = 'Safari'
    version = ua.match(/Version\/([\d.]+)/)?.[1] || ''
  }

  if (/iPhone|iPad|iPod/.test(ua)) {
    os = 'iOS'
    mobile = true
  } else if (/Android/.test(ua)) {
    os = 'Android'
    mobile = true
  } else if (/Mac OS X/.test(ua)) {
    os = 'macOS'
  } else if (/Windows/.test(ua)) {
    os = 'Windows'
  } else if (/Linux/.test(ua)) {
    os = 'Linux'
  }

  return { browser, version, os, mobile }
}

function testPointerEvents(): { supported: boolean; detail: string } {
  if (typeof PointerEvent !== 'undefined') {
    return { supported: true, detail: `Pointer Events 可用 (maxTouchPoints=${navigator.maxTouchPoints})` }
  }
  return { supported: false, detail: 'Pointer Events 不可用，降级到 Touch/Mouse 事件' }
}

function testTouchSupport(): { supported: boolean; detail: string } {
  const touchPoints = navigator.maxTouchPoints
  const ontouch = 'ontouchstart' in window
  return {
    supported: ontouch || touchPoints > 0,
    detail: `maxTouchPoints=${touchPoints}, ontouchstart=${ontouch}`
  }
}

function testOnline(): boolean {
  return navigator.onLine
}



function testCSSVariables(): { supported: boolean; detail: string } {
  const supported = CSS.supports('--test', '0')
  return { supported, detail: supported ? 'CSS 变量可用' : 'CSS 变量不可用（需降级到硬编码值）' }
}

function testBackdropFilter(): { supported: boolean; detail: string } {
  const supported = CSS.supports('backdrop-filter', 'blur(10px)') || CSS.supports('-webkit-backdrop-filter', 'blur(10px)')
  return { supported, detail: supported ? 'backdrop-filter 可用' : 'backdrop-filter 不可用，需降级到纯色/半透明背景' }
}

// ===================== 兼容性场景数据 =====================
const categories: Category[] = [
  // ========== 🔍 特性检测 ==========
  {
    name: '特性检测',
    icon: '🔍',
    scenarios: [
      {
        title: '图片格式检测 — WebP / AVIF',
        desc: '检测浏览器是否支持 WebP 或 AVIF 格式，不支持则降级到 JPEG/PNG。这是图片 CDN 和上传组件中的常用策略。',
        code: `// 检测 WebP 支持
function supportsWebP(): boolean {
  const canvas = document.createElement('canvas')
  return canvas
    .toDataURL('image/webp')
    .startsWith('data:image/webp')
}

// 检测 AVIF 支持（通过创建 <img> 尝试加载）
function supportsAVIF(): Promise<boolean> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(true)
    img.onerror = () => resolve(false)
    // 1 像素 AVIF 图片
    img.src = 'data:image/avif;base64,' +
      'AAAAIGZ0eXBhdmlmAAAAAGF2aWZJ' +
      'U0gBAABhbmRsZXIAAAAAbW5vMgA' +
      'AAAAAQ3JlYXRvcgA='
  })
}

// 使用策略
const format = supportsWebP() ? 'webp'
  : supportsAVIF() ? 'avif'
  : 'jpeg'`,
        detect: () => {
          const webp = testWebPSupport()
          const avifSupported = false // 简化检测
          const formats: string[] = []
          if (webp) formats.push('WebP ✅')
          if (avifSupported) formats.push('AVIF ✅')
          formats.push('JPEG ✅ (fallback)')
          return {
            supported: webp,
            detail: `支持格式: ${formats.join(', ')}${webp ? '' : '\nWebP 不可用 → 降级到 JPEG'}`
          }
        },
        demoHTML: `<div class="demo-img-compare">
  <div class="img-card">
    <div class="img-label">当前格式</div>
    <div class="img-placeholder demo-webp">WebP 图片</div>
  </div>
  <div class="img-card">
    <div class="img-label">降级格式</div>
    <div class="img-placeholder demo-jpeg">JPEG 图片</div>
  </div>
</div>`,
      },
      {
        title: 'Web API 检测',
        desc: '使用前检测 WebGL、WebGPU、WebAssembly 等现代 API 是否可用，避免在不支持的环境报错。',
        code: `// 检测 WebGL
function hasWebGL(): boolean {
  const canvas = document.createElement('canvas')
  return !!(canvas.getContext('webgl')
    || canvas.getContext('experimental-webgl'))
}

// 检测 WebGPU
function hasWebGPU(): boolean {
  return typeof navigator.gpu !== 'undefined'
}

// 检测 WebAssembly
function hasWasm(): boolean {
  try {
    if (typeof WebAssembly === 'object'
      && typeof WebAssembly.instantiate === 'function') {
      const mod = new WebAssembly.Module(
        new Uint8Array([0x00, 0x61, 0x73, 0x6d, ...])
      )
      return mod instanceof WebAssembly.Module
    }
  } catch { /* 不支持 */ }
  return false
}

// 安全调用
const effects = hasWebGL()
  ? '启用 WebGL 特效'
  : '使用 Canvas 2D 降级方案'`,
        detect: () => {
          const gl = testWebGLSupport()
          const wgpu = testWebGPUSupport()
          const wasm = testWasmSupport()
          return {
            supported: gl.supported && wasm,
            detail: [
              `WebGL: ${gl.supported ? '✅' : '❌'} ${gl.detail}`,
              `WebGPU: ${wgpu ? '✅' : '❌'}`,
              `WebAssembly: ${wasm ? '✅' : '❌'}`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="api-grid">
  <div class="api-item"><span class="api-dot gl"></span> WebGL</div>
  <div class="api-item"><span class="api-dot gpu"></span> WebGPU</div>
  <div class="api-item"><span class="api-dot wasm"></span> WebAssembly</div>
  <div class="api-item"><span class="api-dot bl"></span> Web Bluetooth</div>
  <div class="api-item"><span class="api-dot usb"></span> WebUSB</div>
  <div class="api-item"><span class="api-dot midi"></span> Web MIDI</div>
</div>`,
      },
      {
        title: 'CSS 属性检测 — CSS.supports()',
        desc: '用 CSS.supports() 在 JS 中检测 CSS 属性支持情况，条件式加载不同样式。',
        code: `// CSS.supports(property, value)
// 返回 boolean

// 检测 Grid 布局
const hasGrid = CSS.supports('display', 'grid')

// 检测 Container Queries
const hasContainer = CSS.supports(
  'container-type', 'inline-size'
)

// 检测 subgrid
const hasSubgrid = CSS.supports(
  'grid-template-columns', 'subgrid'
)

// 检测 :has() 选择器
const hasHas = CSS.supports('selector(:has(a))')

// 策略式加载
const layout = hasContainer
  ? 'container-queries.css'
  : hasGrid
    ? 'grid.css'
    : 'flexbox.css' // 最终降级`,
        detect: () => {
          const items = [
            { name: 'display: grid', result: testCSSSupports('display', 'grid') },
            { name: 'display: flex', result: testCSSSupports('display', 'flex') },
            { name: 'container-type', result: testCSSSupports('container-type', 'inline-size') },
            { name: 'subgrid', result: testCSSSupports('grid-template-columns', 'subgrid') },
            { name: ':has()', result: CSS.supports('selector(:has(a))') },
            { name: 'aspect-ratio', result: testCSSSupports('aspect-ratio', '1') },
            { name: 'backdrop-filter', result: testCSSSupports('backdrop-filter', 'blur(10px)') || testCSSSupports('-webkit-backdrop-filter', 'blur(10px)') },
          ]
          return {
            supported: items.every(i => i.result),
            detail: items.map(i => `${i.name}: ${i.result ? '✅' : '❌'}`).join('\n')
          }
        },
        demoHTML: `<div class="supports-grid">
  <div class="sup-item"><span class="sup-dot"></span> display: grid</div>
  <div class="sup-item"><span class="sup-dot"></span> display: flex</div>
  <div class="sup-item"><span class="sup-dot"></span> container-type</div>
  <div class="sup-item"><span class="sup-dot"></span> subgrid</div>
  <div class="sup-item"><span class="sup-dot"></span> :has()</div>
  <div class="sup-item"><span class="sup-dot"></span> backdrop-filter</div>
</div>`,
      },
      {
        title: '存储 API 检测',
        desc: '检测各种客户端存储方案的可用性。隐私模式或旧浏览器可能禁用部分存储机制。',
        code: `// 检测 localStorage（隐私模式会抛出异常）
function checkStorage() {
  const results: Record<string, boolean> = {}

  try {
    const key = '__test__'
    localStorage.setItem(key, '1')
    localStorage.removeItem(key)
    results.localStorage = true
  } catch {
    results.localStorage = false
  }

  try {
    const db = indexedDB.open('__check__')
    results.indexedDB = true
  } catch {
    results.indexedDB = false
  }

  document.cookie = '__ck__=1; path=/; max-age=5'
  results.cookie = document.cookie
    .includes('__ck__=1')

  // 根据检测结果选择存储策略
  const strategy = results.localStorage
    ? 'localStorage'
    : results.indexedDB
      ? 'IndexedDB'
      : results.cookie
        ? 'Cookie (容量受限)'
        : '内存存储 (页面级)'

  return { results, strategy }
}`,
        detect: () => {
          const ls = testLocalStorage()
          const ss = testSessionStorage()
          const idb = testIndexedDB()
          const ck = testCookie()
          return {
            supported: ls.supported || idb.supported,
            detail: [
              `localStorage: ${ls.supported ? '✅' : '❌'} ${ls.detail}`,
              `sessionStorage: ${ss.supported ? '✅' : '❌'}`,
              `IndexedDB: ${idb.supported ? '✅' : '❌'}`,
              `Cookie: ${ck.supported ? '✅' : '❌'}`,
              `推荐方案: ${ls.supported ? 'localStorage' : idb.supported ? 'IndexedDB' : ck.supported ? 'Cookie' : '内存存储'}`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="storage-grid">
  <div class="storage-item"><span class="s-icon">📦</span> localStorage</div>
  <div class="storage-item"><span class="s-icon">📋</span> sessionStorage</div>
  <div class="storage-item"><span class="s-icon">🗄️</span> IndexedDB</div>
  <div class="storage-item"><span class="s-icon">🍪</span> Cookie</div>
</div>`,
      },
    ],
  },

  // ========== 🛠 Polyfill 实现 ==========
  {
    name: 'Polyfill 实现',
    icon: '🛠',
    scenarios: [
      {
        title: 'Array.prototype.includes',
        desc: 'ES2016 引入的 includes() 方法，在旧浏览器中需要手动实现 fallback。',
        code: `// 完整 polyfill（核心算法）
if (!Array.prototype.includes) {
  Array.prototype.includes =
    function <T>(searchElement: T, fromIndex?: number): boolean {
    // 1. 将 this 转为对象
    const o = Object(this)
    // 2. 获取 length
    const len = o.length >>> 0
    if (len === 0) return false

    // 3. 处理起始索引
    let k = fromIndex ?? 0
    if (k < 0) k = Math.max(len + k, 0)

    // 4. 遍历查找
    while (k < len) {
      const current = o[k]
      // 处理 NaN（NaN !== NaN）
      if (searchElement === current
        || (typeof searchElement === 'number'
          && typeof current === 'number'
          && isNaN(searchElement)
          && isNaN(current))) {
        return true
      }
      k++
    }
    return false
  }
}

// 使用
[1, 2, NaN].includes(NaN) // true
['a', 'b'].includes('c')  // false`,
        detect: () => {
          const supported = typeof Array.prototype.includes === 'function'
          return {
            supported,
            detail: supported
              ? '✅ 原生 includes 可用（ES2016+）'
              : '❌ 原生 includes 不可用，需 polyfill'
          }
        },
        demoHTML: `<div class="polyfill-demo">
  <div class="poly-row"><code>[1, 2, 3].includes(2)</code> → <strong>true</strong></div>
  <div class="poly-row"><code>[1, 2, 3].includes(4)</code> → <strong>false</strong></div>
  <div class="poly-row"><code>[1, NaN, 3].includes(NaN)</code> → <strong>true</strong> ⚠️ NaN 处理</div>
</div>`,
      },
      {
        title: 'Object.assign polyfill',
        desc: 'ES2015 引入的 Object.assign()，在低版本浏览器中需要手动实现浅拷贝。',
        code: `// Object.assign polyfill
if (!Object.assign) {
  Object.assign = function (target: any, ...sources: any[]): any {
    // 1. null/undefined 不能作为目标
    if (target == null) {
      throw new TypeError(
        'Cannot convert undefined or null to object'
      )
    }

    // 2. 包装为对象
    const to = Object(target)

    // 3. 遍历每个源对象
    for (const source of sources) {
      if (source != null) {
        // 4. 获取所有可枚举的自有属性
        //    （包括 String 和 Symbol 键）
        const keys = [
          ...Object.keys(source),
          ...Object.getOwnPropertySymbols(source),
        ]
        for (const key of keys) {
          to[key] = source[key]
        }
      }
    }
    return to
  }
}

// 使用
const obj = Object.assign(
  { a: 1 },
  { b: 2 },
  { c: 3 }
) // { a: 1, b: 2, c: 3 }`,
        detect: () => {
          const supported = typeof Object.assign === 'function'
          return {
            supported,
            detail: supported
              ? '✅ 原生 Object.assign 可用（ES2015+）'
              : '❌ 原生 Object.assign 不可用，需 polyfill'
          }
        },
        demoHTML: `<div class="polyfill-demo">
  <div class="poly-row"><code>Object.assign({a:1}, {b:2})</code> → <strong>{a:1, b:2}</strong></div>
  <div class="poly-row"><code>Object.assign({}, {x:1}, {y:2})</code> → <strong>{x:1, y:2}</strong></div>
  <div class="poly-row"><span class="note">注: 这是浅拷贝，嵌套对象仍是引用</span></div>
</div>`,
      },
      {
        title: 'requestAnimationFrame polyfill',
        desc: 'rAF 是现代浏览器动画循环的标准方案。在旧浏览器中用 setTimeout 做降级。',
        code: `// rAF polyfill — 降级到 setTimeout
(function () {
  if (typeof requestAnimationFrame !== 'undefined') return

  const fps = 60
  const interval = 1000 / fps  // ~16.67ms
  let lastTime = Date.now()

  window.requestAnimationFrame =
    function (callback: FrameRequestCallback): number {
    const now = Date.now()
    const delta = Math.max(
      0, interval - (now - lastTime)
    )
    lastTime = now + delta
    // 用 setTimeout 模拟帧回调
    return window.setTimeout(
      () => callback(now),
      delta
    )
  }

  window.cancelAnimationFrame =
    function (id: number): void {
    clearTimeout(id)
  }
})()

// 动画使用 — 与原生 API 完全兼容
let count = 0
function animate() {
  count++
  updateUI(count)
  requestAnimationFrame(animate)
}`,
        detect: () => {
          const supported = typeof requestAnimationFrame === 'function'
          return {
            supported,
            detail: supported
              ? '✅ 原生 requestAnimationFrame 可用'
              : '❌ 不可用，需 setTimeout 降级'
          }
        },
        demoHTML: `<div class="polyfill-demo">
  <div class="poly-row"><span class="dot-anim"></span> rAF 帧率: <strong>60fps</strong> (同步显示器刷新)</div>
  <div class="poly-row"><span class="dot-fallback"></span> setTimeout 降级: <strong>~60fps</strong> (CPU 占用略高)</div>
  <div class="poly-row"><span class="note">当前帧间隔: ${typeof requestAnimationFrame === 'function' ? '与 VSync 同步' : '16.67ms (模拟)'}</span></div>
</div>`,
      },
      {
        title: 'core-js 统一 Polyfill 方案',
        desc: 'core-js 是 JavaScript 标准库的模块化 polyfill，配合 @babel/preset-env 可按需注入，是工程化最佳实践。',
        code: `// ===== core-js 介绍 =====
// core-js 提供了 ES2015~ES2023 所有标准 API 的 polyfill
// 常用子包:
//   core-js        — 全部 polyfill（~150KB gzip）
//   core-js/stable — 稳定的 polyfill
//   core-js/actual — 最新规范的 polyfill
//
// 配合 Babel 使用（推荐）:
// {
//   "presets": ["@babel/preset-env", {
//     "useBuiltIns": "usage",    // 按需注入
//     "corejs": { "version": 3 } // core-js 3
//   }]
// }
// → Babel 自动检测代码中用到的 API 只注入所需 polyfill

// ===== 手动按需导入 =====
import 'core-js/actual/array/includes'
import 'core-js/actual/array/flat'
import 'core-js/actual/object/assign'
import 'core-js/actual/string/replace-all'
import 'core-js/actual/promise'
import 'core-js/actual/map'

// ===== 全局安装 =====
// 入口文件: import 'core-js/stable'
// 或:        import 'core-js/actual'

// ===== 安全检测 =====
// core-js 会检查原型是否已存在
// 如果 Array.prototype.includes 已有则跳过
// 不会重复覆盖原生实现`,
        detect: () => {
          const hasIncludes = typeof Array.prototype.includes === 'function'
          const hasAssign = typeof Object.assign === 'function'
          const hasFlat = typeof Array.prototype.flat === 'function'
          const hasPadStart = typeof String.prototype.padStart === 'function'
          const nativeCount = [hasIncludes, hasAssign, hasFlat, hasPadStart].filter(Boolean).length
          return {
            supported: nativeCount >= 4,
            detail: [
              `原生 API 支持度 (4项检测):`,
              `  Array.prototype.includes: ${hasIncludes ? '✅' : '❌'}`,
              `  Object.assign: ${hasAssign ? '✅' : '❌'}`,
              `  Array.prototype.flat: ${hasFlat ? '✅' : '❌'}`,
              `  String.prototype.padStart: ${hasPadStart ? '✅' : '❌'}`,
              ``,
              `支持 ${nativeCount}/4 项`,
              nativeCount < 4
                ? `⚠️ 不支持的 API 需 core-js polyfill`
                : `✅ 当前浏览器原生支持良好`,
              ``,
              `📦 推荐: npm i core-js@3 + @babel/preset-env`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="polyfill-demo">
  <div class="poly-row" style="background:color-mix(in srgb, var(--primary) 10%, var(--surface)); border-color:var(--primary);">
    <strong>📦 core-js 3</strong> — JavaScript 标准库 polyfill
  </div>
  <div class="poly-row">
    <span class="core-badge core-auto">⚡ auto</span>
    <code>@babel/preset-env + useBuiltIns:'usage'</code>
  </div>
  <div class="poly-row">
    <span class="core-badge core-manual">📋 manual</span>
    <code>import 'core-js/actual/array/includes'</code>
  </div>
  <div class="poly-row">
    <span class="core-badge core-global">🌐 global</span>
    <code>import 'core-js/stable'</code>
  </div>
  <div class="poly-row">
    <span class="core-size">📊 按需注入: 仅输出用到的 polyfill，<strong>避免冗余</strong></span>
  </div>
  <div class="poly-row">
    <span class="core-note">💡 推荐方案: Babel + @babel/preset-env + core-js 3</span>
  </div>
</div>`,
      },
      {
        title: 'Vite + vite-plugin-babel 集成',
        desc: 'Vite 默认用 esbuild 不跑 Babel，但通过 vite-plugin-babel 插件可引入 @babel/preset-env 自动注入 core-js polyfill。',
        code: `// ===== 背景 =====
// Vite dev 用 esbuild 做转译（快）
// Vite build 用 Rollup 打包
// 两者都不自动注入 core-js polyfill
//
// 解决方案:
// vite-plugin-babel 让 Vite 编译时额外经过 Babel

// ===== 1. 安装依赖 =====
// npm i -D vite-plugin-babel @babel/core @babel/preset-env
// npm i core-js@3

// ===== 2. vite.config.ts 配置 =====
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import babel from 'vite-plugin-babel'

export default defineConfig({
  plugins: [
    vue(),
    babel({
      // 匹配需要 Babel 处理的文件
      filter: /\\\\.(js|ts|vue)$/,
      babelConfig: {
        presets: [
          ['@babel/preset-env', {
            targets: {
              browsers: [
                '> 1%',
                'last 2 versions',
                'not dead',
              ],
            },
            useBuiltIns: 'usage',   // 按需注入
            corejs: 3,              // core-js 3
          }],
        ],
      },
    }),
  ],
})

// ===== 3. 效果 =====
// 源码:
const list = [1, 2, 3]
list.includes(2)

// 编译后自动注入:
// import "core-js/modules/es.array.includes.js"
// const list = [1, 2, 3]
// list.includes(2)
//
// 只有你用到的 API 才会注入
// 不会全量打包 core-js`,
        detect: () => {
          const hasBabelPlugin = false
          const hasIncludes = typeof Array.prototype.includes === 'function'
          const hasFlat = typeof Array.prototype.flat === 'function'
          const hasAssign = typeof Object.assign === 'function'
          const hasFrom = typeof Array.from === 'function'
          return {
            supported: hasIncludes && hasAssign && hasFlat,
            detail: [
              `当前浏览器原生支持度:`,
              `  Array.prototype.includes: ${hasIncludes ? '✅' : '❌'}`,
              `  Array.prototype.flat: ${hasFlat ? '✅' : '❌'}`,
              `  Object.assign: ${hasAssign ? '✅' : '❌'}`,
              `  Array.from: ${hasFrom ? '✅' : '❌'}`,
              ``,
              `Vite 项目集成步骤:`,
              `  1. npm i -D vite-plugin-babel @babel/core @babel/preset-env`,
              `  2. npm i core-js@3`,
              `  3. vite.config.ts 中添加 babel() 插件`,
              `  4. Babel 自动注入用到的 polyfill 🎯`,
              ``,
              `${hasBabelPlugin ? '📦 vite-plugin-babel 已安装' : '📭 当前项目未安装 vite-plugin-babel'}`,
              `💡 推荐: 新项目用 Vite 时按此配置，dev 快、polyfill 准`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="polyfill-demo">
  <div class="poly-row" style="background:color-mix(in srgb, #7c5cfc 10%, var(--surface)); border-color:#7c5cfc;">
    <strong>⚡ Vite + vite-plugin-babel</strong> — esbuild 转译 + Babel polyfill
  </div>
  <div class="poly-row">
    <span class="vite-badge dev">🟢 Vite Dev</span>
    <code>esbuild → 快</code>
    <span class="vite-arrow">+</span>
    <span class="vite-badge babel">🔵 Babel</span>
    <code>→ core-js polyfill</code>
  </div>
  <div class="poly-row">
    <span class="vite-badge build">🟠 Vite Build</span>
    <code>Rollup + Babel → 产物含 polyfill</code>
  </div>
  <div class="poly-row" style="background:#1a1b26; color:#a9b1d6; font-family:'JetBrains Mono',monospace; font-size:12px; line-height:1.6;">
    <span style="color:#98c379">// 编译后产物</span>
    <br>import "core-js/modules/es.array.includes.js"
    <br>const list = [1, 2, 3]
    <br>list.includes(2)
  </div>
  <div class="poly-row">
    <span class="vite-tip">💡 仅注入你用到的 API，不冗余、不缺失</span>
  </div>
</div>`,
      },
    ],
  },

  // ========== 📉 优雅降级 ==========
  {
    name: '优雅降级',
    icon: '📉',
    scenarios: [
      {
        title: 'WebSocket → HTTP 轮询降级',
        desc: '当 WebSocket 不可用（如老旧代理服务器、企业防火墙）时，自动降级到 HTTP 长轮询，保证实时通信功能可用。',
        code: `// 实时通信降级策略
class RealtimeClient {
  private ws: WebSocket | null = null
  private pollingTimer: number | null = null
  private url: string

  constructor(url: string) {
    this.url = url
    this.connect()
  }

  private connect() {
    if (typeof WebSocket !== 'undefined') {
      try {
        this.ws = new WebSocket(this.url)
        this.ws.onopen = () =>
          console.log('[WS] 已连接')
        this.ws.onmessage = (e) =>
          this.onMessage(e.data)
        this.ws.onerror = () => {
          console.warn('[WS] 失败 → 降级轮询')
          this.fallbackToPolling()
        }
        return
      } catch { /* 忽略 */ }
    }
    this.fallbackToPolling()
  }

  private fallbackToPolling() {
    console.log('[Polling] 启动 HTTP 轮询')
    const poll = () => {
      fetch(this.url + '/poll')
        .then(r => r.json())
        .then(data => {
          this.onMessage(data)
          this.pollingTimer =
            window.setTimeout(poll, 3000)
        })
        .catch(() => {
          this.pollingTimer =
            window.setTimeout(poll, 5000)
        })
    }
    poll()
  }

  onMessage(data: any) {
    // 处理收到的消息
  }
}`,
        detect: () => {
          const supported = typeof WebSocket !== 'undefined'
          return {
            supported,
            detail: supported
              ? '✅ WebSocket 可用（优先使用）'
              : '❌ WebSocket 不可用 → HTTP 轮询降级'
          }
        },
        demoHTML: `<div class="degrade-demo">
  <div class="degrade-flow">
    <div class="flow-step active">🚀 WebSocket</div>
    <div class="flow-arrow">→</div>
    <div class="flow-step">${typeof WebSocket !== 'undefined' ? '✅' : '❌'} 可用?</div>
    <div class="flow-arrow">→</div>
    <div class="flow-step fallback">🔄 HTTP 轮询</div>
  </div>
  <div class="degrade-status">
    ${typeof WebSocket !== 'undefined'
      ? '当前: 使用 WebSocket 实时通信 ✅'
      : '当前: 已降级到 HTTP 长轮询 (每 3s)'}
  </div>
</div>`,
      },
      {
        title: 'CSS Grid → Flexbox → Float 降级链',
        desc: '现代布局 API 不可用时逐步降级，确保在任何浏览器中内容都可读可用。',
        code: `// 布局引擎降级链
function getLayoutEngine(): string {
  // 1. Subgrid（最先进）
  if (CSS.supports(
    'grid-template-columns', 'subgrid'
  )) return 'subgrid'

  // 2. Container Queries
  if (CSS.supports(
    'container-type', 'inline-size'
  )) return 'container-queries'

  // 3. CSS Grid（广泛支持）
  if (CSS.supports('display', 'grid'))
    return 'grid'

  // 4. Flexbox（更广泛）
  if (CSS.supports('display', 'flex'))
    return 'flexbox'

  // 5. 最终降级
  return 'float'
}

// HTML 模板根据引擎选择不同类名
const engine = getLayoutEngine()
document.body.className =
  \`layout-\${engine}\`

// CSS 中分别定义各引擎的规则
// .layout-grid  { display: grid; ... }
// .layout-flex  { display: flex; ... }
// .layout-float { float: left; ... }`,
        detect: () => {
          const hasGrid = testCSSSupports('display', 'grid')
          const hasFlex = testCSSSupports('display', 'flex')
          const hasContainer = testCSSSupports('container-type', 'inline-size')
          const hasSubgrid = testCSSSupports('grid-template-columns', 'subgrid')
          const level = hasSubgrid ? 'Subgrid' : hasContainer ? 'Container Queries' : hasGrid ? 'Grid' : hasFlex ? 'Flexbox' : 'Float'
          return {
            supported: hasGrid,
            detail: `布局链检测:\nSubgrid: ${hasSubgrid ? '✅' : '❌'}\nContainer: ${hasContainer ? '✅' : '❌'}\nGrid: ${hasGrid ? '✅' : '❌'}\nFlexbox: ${hasFlex ? '✅' : '❌'}\n当前引擎: ${level}`
          }
        },
        demoHTML: `<div class="layout-chain">
  <div class="chain-bar" style="background:var(--primary)">Subgrid</div>
  <div class="chain-arrow">→</div>
  <div class="chain-bar" style="background:#7c5cfc">Container Q.</div>
  <div class="chain-arrow">→</div>
  <div class="chain-bar" style="background:#5b8def">Grid</div>
  <div class="chain-arrow">→</div>
  <div class="chain-bar" style="background:#48b884">Flexbox</div>
  <div class="chain-arrow">→</div>
  <div class="chain-bar" style="background:#e8a838">Float</div>
</div>`,
      },
      {
        title: 'IntersectionObserver → scroll 事件降级',
        desc: '懒加载和无限滚动常用 IntersectionObserver，不可用时降级到 scroll 事件监听 + 节流。',
        code: `// 懒加载降级策略
function createLazyLoader(options: {
  rootMargin?: string
  threshold?: number
} = {}) {
  const observers = new Map<
    Element, () => void
  >()

  // 优先使用 IntersectionObserver
  if (typeof IntersectionObserver
    !== 'undefined') {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const cb = observers.get(
              entry.target
            )
            cb?.()
            io.unobserve(entry.target)
            observers.delete(entry.target)
          }
        }
      },
      { rootMargin: options.rootMargin }
    )

    return {
      observe(el: Element, cb: () => void) {
        observers.set(el, cb)
        io.observe(el)
      },
      destroy() {
        io.disconnect()
        observers.clear()
      }
    }
  }

  // 降级: scroll 事件 + 节流
  function checkVisibility(el: Element) {
    const rect = el.getBoundingClientRect()
    return rect.top < window.innerHeight + 200
  }

  const onScroll = throttle(() => {
    for (const [el, cb] of observers) {
      if (checkVisibility(el)) {
        cb()
        observers.delete(el)
      }
    }
  }, 100)

  window.addEventListener('scroll', onScroll)

  return {
    observe(el: Element, cb: () => void) {
      observers.set(el, cb)
      // 立即检查
      if (checkVisibility(el)) cb()
    },
    destroy() {
      window.removeEventListener('scroll', onScroll)
      observers.clear()
    }
  }
}`,
        detect: () => {
          const result = testIntersectionObserver()
          return result
        },
        demoHTML: `<div class="degrade-demo">
  <div class="lazy-compare">
    <div class="lazy-card">
      <div class="lazy-icon">👁️</div>
      <div class="lazy-label">IntersectionObserver</div>
      <div class="lazy-badge" :class="{ on: typeof IntersectionObserver !== 'undefined' }">
        ${typeof IntersectionObserver !== 'undefined' ? '✅ 使用中' : '❌ 不可用'}
      </div>
    </div>
    <div class="lazy-arrow">→</div>
    <div class="lazy-card">
      <div class="lazy-icon">📜</div>
      <div class="lazy-label">Scroll 事件 (降级)</div>
      <div class="lazy-badge fallback">
        ${typeof IntersectionObserver !== 'undefined' ? '备选' : '✅ 使用中'}
      </div>
    </div>
  </div>
</div>`,
      },
    ],
  },

  // ========== 🎨 CSS 兼容性 ==========
  {
    name: 'CSS 兼容性',
    icon: '🎨',
    scenarios: [
      {
        title: '@supports 特性查询',
        desc: 'CSS @supports 规则根据浏览器支持情况条件式应用样式，避免不支持的特性导致布局破坏。',
        code: `/* ===== 检测 display: grid ===== */
@supports (display: grid) {
  .layout {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
}

/* ===== 不支持的降级 ===== */
@supports not (display: grid) {
  .layout {
    display: flex;
    flex-wrap: wrap;
  }
  .layout > * {
    width: calc(50% - 8px);
  }
}

/* ===== 多重条件组合 ===== */
@supports ((display: grid)
  and (aspect-ratio: 1))
  or (display: flex) {
  /* 任意满足即生效 */
}

/* ===== JS 中对应检测 ===== */
if (CSS.supports('display', 'grid')) {
  // 使用 Grid
} else {
  // 使用 Flexbox 替代
}`,
        detect: () => {
          return {
            supported: true,
            detail: `CSS.supports() API: ${typeof CSS.supports === 'function' ? '✅ 可用' : '❌ 不可用'}`
          }
        },
        demoHTML: `<div class="supports-demo">
  <div class="supports-example">
    <div class="supports-block grid">display: grid ✅</div>
    <div class="supports-block flex">display: flex ✅</div>
    <div class="supports-block container">container-type ✅</div>
  </div>
  <div class="supports-code-sample">
    @supports (display: grid) { ... }
    @supports not (display: grid) { ... }
  </div>
</div>`,
      },
      {
        title: 'CSS 变量降级',
        desc: 'CSS 变量（Custom Properties）在 IE 等旧浏览器不支持，需要用静态值做 fallback。',
        code: `/* ===== CSS 变量 + Fallback ===== */
:root {
  --primary: #4a90d9;
  --spacing: 16px;
}

/* 方案A: 浏览器原生 fallback */
.card {
  /* var(--primary, #3b82f6) 中的
     第二个值是 fallback */
  background: var(--primary, #3b82f6);
  padding: var(--spacing, 12px);
}

/* 方案B: @supports 双重定义 */
@supports (--custom: property) {
  .card { background: var(--primary); }
}
@supports not (--custom: property) {
  .card { background: #4a90d9; }
}

/* 方案C: JS 检测 + 回写 */
if (!CSS.supports('--test', '0')) {
  document.documentElement.style.setProperty(
    '--primary', '#4a90d9'
  )
}`,
        detect: () => {
          const result = testCSSVariables()
          return {
            supported: result.supported,
            detail: result.supported
              ? '✅ CSS 变量可用\n可安全使用 var() 自定义属性'
              : '❌ CSS 变量不可用\n需提供静态 fallback 值'
          }
        },
        demoHTML: `<div class="cssvars-demo">
  <div class="cssvar-card" style="background:var(--primary, #3b82f6); padding:var(--spacing, 16px); border-radius:8px; color:#fff; text-align:center;">
    🎨 var(--primary, #3b82f6) fallback
  </div>
  <div class="cssvar-note">
    ${testCSSVariables().supported ? '✅ 当前浏览器支持 CSS 变量' : '❌ 当前浏览器不支持 CSS 变量，使用 fallback 值'}
  </div>
</div>`,
      },
      {
        title: 'backdrop-filter 毛玻璃降级',
        desc: 'backdrop-filter 实现毛玻璃效果，在不支持的浏览器中降级到半透明纯色背景。',
        code: `/* ===== 毛玻璃效果 + 降级 ===== */

/* 降级: 半透明背景 —— 始终生效 */
.glass {
  background: rgba(255, 255, 255, 0.75);
}

/* 增强: 毛玻璃 —— 仅支持时生效 */
@supports (backdrop-filter: blur(20px))
  or (-webkit-backdrop-filter: blur(20px)) {
  .glass {
    background: rgba(255, 255, 255, 0.3);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
  }
}

/* 或者用 JS 动态添加 */
if (CSS.supports('backdrop-filter', 'blur(10px)')) {
  el.classList.add('has-glass')
} else {
  // 保持纯色降级
}

/* Safari 需要 -webkit- 前缀 */
.glass {
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
}`,
        detect: () => {
          const result = testBackdropFilter()
          return result
        },
        demoHTML: `<div class="backdrop-demo">
  <div class="backdrop-bg">
    <div class="backdrop-glass">
      <span class="glass-text">backdrop-filter: blur(20px)</span>
      <span class="glass-status">${testBackdropFilter().supported ? '✅ 支持' : '❌ 降级到半透明'}</span>
    </div>
  </div>
</div>`,
      },
      {
        title: 'PostCSS — 自动处理 CSS 兼容性',
        desc: 'PostCSS 通过插件自动处理 CSS 兼容性：autoprefixer 加前缀、postcss-preset-env 转译未来语法。工程化标配，无需手动写 vendor prefix。',
        code: `// ===== PostCSS 是什么 =====
// PostCSS 是一个 CSS 处理工具（类似 Babel 之于 JS）
// 通过插件生态转换 CSS:
//   autoprefixer        → 自动加厂商前缀
//   postcss-preset-env  → 转译未来 CSS 语法
//   stylelint           → CSS 检查
//   cssnano             → 压缩

// ===== 安装 =====
// npm i -D postcss autoprefixer postcss-preset-env

// ===== postcss.config.js =====
module.exports = {
  plugins: [
    // autoprefixer — 自动添加浏览器前缀
    require('autoprefixer')({
      // 目标浏览器同 browserslist
      // 也可在 package.json 中配置
      overrideBrowserslist: [
        '> 1%',
        'last 2 versions',
        'not dead',
        'iOS >= 12',
        'Android >= 5',
      ],
    }),

    // postcss-preset-env — 转译未来 CSS
    require('postcss-preset-env')({
      stage: 2,  // 0=实验 ~ 4=稳定
      features: {
        'nesting-rules': true,  // CSS 嵌套
        'custom-media-queries': true,
      },
    }),
  ],
}

// ===== 效果: 源码 → 编译后 =====
// 源码（未来语法）:
// .card {
//   background: linear-gradient(..);
//   & > .title { color: blue; }
// }

// 编译后（兼容语法）:
// .card {
//   background: -webkit-linear-gradient(..);
//   background: -moz-linear-gradient(..);
//   background: linear-gradient(..);
// }
// .card > .title { color: blue; }

// ===== Vite 集成 =====
// Vite 内置 PostCSS 支持!
// 只需在项目根目录放 postcss.config.js
// 或 postcss.config.ts
// Vite 会自动检测并使用

// ===== 不用手动写前缀 =====
// ❌ 手动:
// .box {
//   -webkit-user-select: none;
//   -moz-user-select: none;
//   -ms-user-select: none;
//   user-select: none;
// }
//
// ✅ PostCSS + autoprefixer:
// .box { user-select: none; }
// → 编译后自动添加需要的厂商前缀`,
        detect: () => {
          const hasPostCSS = false // 无法在浏览器中检测
          const supportsGrid = testCSSSupports('display', 'grid')
          const supportsFlex = testCSSSupports('display', 'flex')
          const supportsBackdrop = testCSSSupports('backdrop-filter', 'blur(10px)')
          return {
            supported: supportsGrid && supportsFlex,
            detail: [
              `当前浏览器 CSS 支持度:`,
              `  display: grid: ${supportsGrid ? '✅' : '❌'}`,
              `  display: flex: ${supportsFlex ? '✅' : '❌'}`,
              `  backdrop-filter: ${supportsBackdrop ? '✅' : '❌'}`,
              ``,
              `如果当前浏览器不支持某些特性，autoprefixer 会:` ,
              `  • 已支持的属性 → 保留原生，不添加冗余前缀`,
              `  • 部分支持的属性 → 自动添加 -webkit- / -moz- 等`,
              `  • 完全不支持的属性 → 需配合 CSS fallback`,
              ``,
              `📦 集成步骤:`,
              `  1. npm i -D postcss autoprefixer`,
              `  2. 在项目根目录创建 postcss.config.js`,
              `  3. Vite / Webpack / 其他构建工具会自动加载`,
              ``,
              `${hasPostCSS ? '📦 PostCSS 已配置' : '📭 当前项目: 检查根目录 postcss.config.js'}`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="postcss-demo">
  <div class="pc-flow">
    <div class="pc-step"><span class="pc-icon">🎨</span>CSS 源码<br><span class="pc-sub">未来语法</span></div>
    <div class="pc-arrow">→</div>
    <div class="pc-step primary"><span class="pc-icon">⚙️</span>PostCSS<br><span class="pc-sub">autoprefixer + preset-env</span></div>
    <div class="pc-arrow">→</div>
    <div class="pc-step"><span class="pc-icon">🌐</span>编译后<br><span class="pc-sub">兼容所有浏览器</span></div>
  </div>
  <div class="pc-compare">
    <div class="pc-before">
      <div class="pc-compare-label">✏️ 源码</div>
      <pre class="pc-code">.box {
  user-select: none;
  backdrop-filter: blur(10px);
  & > .item {
    display: grid;
    gap: 16px;
  }
}</pre>
    </div>
    <div class="pc-after">
      <div class="pc-compare-label">⚡ 编译后</div>
      <pre class="pc-code pc-output">.box {
  -webkit-user-select: none;
  -moz-user-select: none;
  user-select: none;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}
.box > .item {
  display: grid;
  gap: 16px;
}</pre>
    </div>
  </div>
  <div class="pc-tip">💡 Vite 内置 PostCSS 支持，放 postcss.config.js 即可自动生效</div>
</div>`,
      },
    ],
  },

  // ========== 📱 平台/设备检测 ==========
  {
    name: '平台/设备检测',
    icon: '📱',
    scenarios: [
      {
        title: 'UA 解析与浏览器检测',
        desc: '通过 User-Agent 字符串解析浏览器类型、版本和操作系统，为不同环境做差异化处理。',
        code: `function parseUserAgent(ua: string) {
  let browser = '未知', version = ''
  let os = '未知', mobile = false

  // 浏览器检测（注意顺序: Edge > Chrome > Safari）
  if (/Edg\\//.test(ua)) {
    browser = 'Edge'
    version = ua.match(/Edg\\/([\\d.]+)/)?.[1] || ''
  } else if (/Chrome\\//.test(ua)) {
    browser = 'Chrome'
    version = ua.match(/Chrome\\/([\\d.]+)/)?.[1] || ''
  } else if (/Firefox\\//.test(ua)) {
    browser = 'Firefox'
    version = ua.match(/Firefox\\/([\\d.]+)/)?.[1] || ''
  } else if (/Safari\\//.test(ua)) {
    browser = 'Safari'
    version = ua.match(/Version\\/([\\d.]+)/)?.[1] || ''
  }

  // 操作系统
  if (/iPhone|iPad|iPod/.test(ua)) {
    os = 'iOS'; mobile = true
  } else if (/Android/.test(ua)) {
    os = 'Android'; mobile = true
  } else if (/Mac OS X/.test(ua)) {
    os = 'macOS'
  } else if (/Windows/.test(ua)) {
    os = 'Windows'
  } else if (/Linux/.test(ua)) {
    os = 'Linux'
  }

  return { browser, version, os, mobile }
}`,
        detect: () => {
          const info = parseUA()
          return {
            supported: true,
            detail: [
              `浏览器: ${info.browser} ${info.version}`,
              `操作系统: ${info.os}`,
              `移动端: ${info.mobile ? '✅ 是' : '❌ 否'}`,
              `UA: ${navigator.userAgent.substring(0, 80)}...`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="ua-demo">
  <div class="ua-display">
    <div class="ua-row"><span class="ua-label">浏览器</span><span class="ua-val">${parseUA().browser} ${parseUA().version}</span></div>
    <div class="ua-row"><span class="ua-label">系统</span><span class="ua-val">${parseUA().os}</span></div>
    <div class="ua-row"><span class="ua-label">移动端</span><span class="ua-val">${parseUA().mobile ? '📱 是' : '💻 否'}</span></div>
  </div>
</div>`,
      },
      {
        title: 'iOS vs Android vs Desktop 适配',
        desc: '不同平台有独特的交互习惯和视觉规范，检测平台后做差异化 UI 适配。',
        code: `// 平台检测与适配
function getPlatformAdapter() {
  const ua = navigator.userAgent

  // 平台检测
  const isIOS = /iPhone|iPad|iPod/.test(ua)
  const isAndroid = /Android/.test(ua)
  const isDesktop = !isIOS && !isAndroid

  return {
    // 字体适配
    fontSize: isIOS ? '17px'   // iOS HIG
      : isAndroid ? '16px'     // Material Design
      : '14px',                // Desktop

    // 点击反馈
    tapHighlight: isIOS
      ? 'rgba(0,0,0,0.1)'     // iOS 灰色
      : isAndroid
        ? 'rgba(0,0,0,0.2)'   // Android 波纹
        : 'transparent',       // Desktop 无

    // 滚动行为
    scrollBehavior: isDesktop
      ? 'smooth'               // Desktop 平滑滚动
      : isIOS
        ? 'auto'               // iOS 惯性滚动
        : 'auto',

    // 安全区域
    safeArea: isIOS
      ? 'env(safe-area-inset-bottom)'
      : '0px',
  }
}

// 应用适配
const adapter = getPlatformAdapter()
document.documentElement.style
  .setProperty('--safe-area-bottom',
    adapter.safeArea)`,
        detect: () => {
          const ua = navigator.userAgent
          const isIOS = /iPhone|iPad|iPod/.test(ua)
          const isAndroid = /Android/.test(ua)
          const platform = isIOS ? 'iOS' : isAndroid ? 'Android' : 'Desktop'
          return {
            supported: true,
            detail: `当前平台: ${platform}\n${platform === 'iOS' ? '字体 17px, 安全区域 env()' : platform === 'Android' ? '字体 16px, 波纹反馈' : '字体 14px, 平滑滚动'}`
          }
        },
        demoHTML: `<div class="platform-demo">
  <div class="plat-cards">
    <div class="plat-card ios">🍎 iOS</div>
    <div class="plat-card android">🤖 Android</div>
    <div class="plat-card desktop">💻 Desktop</div>
  </div>
  <div class="plat-current">
    当前: <strong>${/iPhone|iPad|iPod/.test(navigator.userAgent) ? '🍎 iOS' : /Android/.test(navigator.userAgent) ? '🤖 Android' : '💻 Desktop'}</strong>
  </div>
</div>`,
      },
      {
        title: 'Safari 怪癖检测',
        desc: 'Safari 在 Date 解析、fetch 缓存、autoplay、WebP 等方面有独特行为，需要特别处理。',
        code: `// Safari 怪癖检测与处理
const SafariChecks = {
  // 1. Date 格式兼容
  // Safari 不支持 YYYY-MM-DD 格式
  parseDate: (str: string) => {
    // Safari 友好: 转成 YYYY/MM/DD
    const safe = str.replace(/-/g, '/')
    return new Date(safe)
  },

  // 2. Audio autoplay
  // Safari 要求用户手势后才能播放
  canAutoPlay: () => {
    const a = document.createElement('audio')
    return a.autoplay !== undefined
      && 'allowedToPlay' in HTMLMediaElement.prototype
  },

  // 3. fetch 缓存
  // Safari 对 no-cache 处理不同
  fetchOptions: () => {
    return /Safari\\//.test(navigator.userAgent)
      && !/Chrome\\//.test(navigator.userAgent)
      ? { cache: 'reload' }
      : { cache: 'no-cache' }
  },

  // 4. 100vh 地址栏问题
  // 见独立场景: "100vh 地址栏兼容问题"
  // 推荐用 100dvh 或 JS 动态 --real-vh
}`,
        detect: () => {
          const ua = navigator.userAgent
          const isSafari = /Safari\//.test(ua) && !/Chrome\//.test(ua) && !/Edg\//.test(ua)
          return {
            supported: !isSafari,
            detail: isSafari
              ? '⚠️ 当前为 Safari\n需要注意: Date 格式、autoplay、100vh 等怪癖'
              : '✅ 当前非 Safari\n无需处理 Safari 特定兼容性问题'
          }
        },
        demoHTML: `<div class="safari-demo">
  <div class="safari-issues">
    <div class="issue-item">📅 Date YYYY-MM-DD 解析</div>
    <div class="issue-item">🔇 Audio autoplay 策略</div>
    <div class="issue-item">� fetch 缓存行为差异</div>
    <div class="issue-item">🖼️ WebP 支持较晚</div>
    <div class="issue-item">📱 安全区域 env(safe-area-inset-*)</div>
  </div>
</div>`,
      },
      {
        title: '100vh 地址栏兼容问题',
        desc: 'iOS Safari 上 100vh 包含地址栏高度，导致滚动时地址栏收起/展开，页面布局反复跳动。必须用 JS 动态计算替代纯 CSS 方案。',
        code: `// ===== 问题现象 =====
// iOS Safari 上 height: 100vh 包含地址栏区域
// 滚动时地址栏收起 → 视口高度变化 → 布局跳动
// Android Chrome 行为不同，100dvh 可解决（但旧版不支持）

// ===== 方案1: JS 动态设置（最通用）=====
function setRealViewportHeight() {
  // 获取实际视口高度（不含地址栏）
  const vh = window.innerHeight
  // 设置为 CSS 自定义属性
  document.documentElement.style
    .setProperty('--real-vh', vh + 'px')
}

// 初始设置
setRealViewportHeight()

// 监听 resize（含地址栏变化）
window.addEventListener('resize', () => {
  setRealViewportHeight()
})

// 监听 orientationchange（横竖屏切换）
window.addEventListener('orientationchange', () => {
  // 延迟等待旋转完成
  setTimeout(setRealViewportHeight, 100)
})

// CSS 中使用:
// .fullscreen {
//   height: 100vh;           /* 兜底 */
//   height: var(--real-vh);  /* 精确值 */
// }

// ===== 方案2: 使用 dvh 单位（CSS 2022）=====
// 100dvh = dynamic viewport height
// 自动跟随地址栏变化
// .fullscreen { height: 100dvh; }
//
// 兼容性: iOS Safari 15.4+ ✅
//          Chrome 108+ ✅
//          Safari 15.2- ❌ 需 JS 降级

// ===== 方案3: 两层 fallback =====
// .fullscreen {
//   height: 100vh;           /* 最旧浏览器兜底 */
//   height: 100dvh;          /* dvh 支持时使用 */
// }
// @supports (height: 100dvh) {
//   .fullscreen { height: 100dvh; }
// }`,
        detect: () => {
          const ua = navigator.userAgent
          const isIOS = /iPhone|iPad|iPod/.test(ua)
          const supportsDvh = CSS.supports('height', '100dvh')
          const hasResizeObserver = typeof ResizeObserver !== 'undefined'
          return {
            supported: !isIOS || supportsDvh,
            detail: [
              `平台检测: ${isIOS ? '📱 iOS Safari' : '💻 非 iOS'}`,
              `100dvh 支持: ${supportsDvh ? '✅' : '❌'}`,
              `ResizeObserver: ${hasResizeObserver ? '✅' : '❌'}`,
              ``,
              isIOS && !supportsDvh
                ? '⚠️ iOS Safari + 不支持 dvh → 必须用 JS 方案'
                : isIOS && supportsDvh
                  ? '✅ iOS Safari 支持 dvh，CSS 即可解决'
                  : '✅ 非 iOS 设备，100vh 行为正常',
              ``,
              `推荐方案:`,
              supportsDvh
                ? '  height: 100dvh  （纯 CSS，无 JS 成本）'
                : '  var(--real-vh)  （JS 动态设置，兼容性最好）',
              ``,
              `📄 独立测试页: /100vh-test.html`,
              `   在 iOS Safari 中打开可实际测试地址栏行为`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="vh-demo">
  <div class="vh-visual">
    <div class="vh-browser-frame">
      <div class="vh-address-bar">
        <span class="vh-url">🌐 safari.example.com</span>
        <span class="vh-toggle">▼ 地址栏</span>
      </div>
      <div class="vh-content">
        <div class="vh-inner">
          <div class="vh-label">100vh (含地址栏)</div>
          <div class="vh-bar vh-wrong"><span>❌ 内容被截断</span></div>
        </div>
        <div class="vh-inner">
          <div class="vh-label">--real-vh / 100dvh (实际)</div>
          <div class="vh-bar vh-correct"><span>✅ 刚好填满</span></div>
        </div>
      </div>
    </div>
  </div>
  <div class="vh-strategy">
    <div class="vh-strategy-item">
      <span class="vh-strategy-icon">📐</span>
      <div>
        <strong>JS 动态方案</strong>
        <code>--real-vh = window.innerHeight</code>
        <span class="vh-compat">兼容所有浏览器</span>
      </div>
    </div>
    <div class="vh-strategy-item">
      <span class="vh-strategy-icon">🎯</span>
      <div>
        <strong>CSS dvh 方案</strong>
        <code>height: 100dvh</code>
        <span class="vh-compat">iOS 15.4+ / Chrome 108+</span>
      </div>
    </div>
  </div>
  <div class="vh-result">
    当前视口: <strong>${window.innerHeight}px</strong> × ${window.innerWidth}px
    ${CSS.supports('height', '100dvh')
      ? ' | 100dvh: ✅ 可用'
      : ' | 100dvh: ❌ 不可用，需 JS 降级'}
  </div>
  <div class="vh-test-link">
    🧪 <a :href="import.meta.env.BASE_URL + '100vh-test.html'">打开独立测试页 ↗</a>
    — 在 iOS Safari 中滚动观察地址栏收起/展开效果
  </div>
</div>`,
      },
      {
        title: '移动端键盘 & IME 输入法兼容',
        desc: '移动端键盘弹出时 position:fixed 错位、visualViewport 不一致、iOS focus 滚动等问题。独立测试页支持键盘模拟切换，桌面也能观察效果。',
        code: `// ===== 场景1: fixed 底部栏被键盘遮挡 =====
// iOS Safari 键盘弹出时 position:fixed bottom:0
// 的元素不会自动上移
// ❌ 底部聊天输入框被键盘挡住

// 解决: 监听 visualViewport resize
if (window.visualViewport) {
  visualViewport.addEventListener('resize', () => {
    const keyboardHeight =
      window.innerHeight - visualViewport.height
    bottomBar.style.bottom = keyboardHeight + 'px'
  })
}

// ===== 场景2: visualViewport 的差异 =====
// 键盘弹出时:
//   window.innerHeight             → 变化 ✅
//   100vh / clientHeight           → 不变 ❌
//   window.visualViewport.height   → 变化 ✅
//
// 所以 100vh 不能反映键盘弹出后的
// 真实可视区域

// ===== 场景3: resize 事件平台差异 =====
//   iOS Safari: 键盘弹出不触发 resize
//   Android:    键盘弹出触发 resize
//
// 通用方案: 始终使用 visualViewport
function onKeyboardChange(cb: (h: number) => void) {
  if (window.visualViewport) {
    // iOS + Android 通用
    visualViewport.addEventListener('resize', () => {
      cb(window.innerHeight - visualViewport.height)
    })
  } else {
    // 降级: 仅 Android
    window.addEventListener('resize', () => {
      const el = document.activeElement as HTMLElement
      if (el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA') {
        cb(300) // 估算 ~300px
      }
    })
  }
}

// ===== 场景6: iOS focus + 滚动 =====
// iOS Safari 中:
//   1. focus() 必须在用户手势中触发
//   2. 键盘弹出后页面整体上推
//   3. 不能只滚动目标元素
//
// 修复: 主动 scrollIntoView
input.addEventListener('focus', () => {
  // iOS 需要延迟等待键盘就绪
  setTimeout(() => {
    input.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, 300)
})

// ===== 场景7: safe-area-inset-bottom =====
// env(safe-area-inset-bottom) 只反映
// Home Indicator 区域，不包含键盘高度
// 键盘兼容仍需 visualViewport 方案
const safeBottom = getComputedStyle(document.documentElement)
  .getPropertyValue('--safe-area-inset-bottom')
// → '0px' 或 '34px'（iPhone X+）
// 键盘弹出时此值不变`,
        detect: () => {
          const hasVisualViewport = 'visualViewport' in window
          const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
          const hasResizeObserver = typeof ResizeObserver !== 'undefined'
          return {
            supported: hasVisualViewport,
            detail: [
              `visualViewport API: ${hasVisualViewport ? '✅ 可用' : '❌ 不可用'}`,
              `平台: ${isIOS ? '📱 iOS' : '💻 非 iOS'}`,
              `ResizeObserver: ${hasResizeObserver ? '✅' : '❌'}`,
              ``,
              `检测结果:`,
              hasVisualViewport
                ? `✅ visualViewport 可用，可准确获取键盘高度`
                : `❌ visualViewport 不可用，需降级方案`,
              isIOS
                ? `⚠️ iOS: focus() 需用户手势触发`
                : `✅ 非 iOS: focus() 行为正常`,
              ``,
              `推荐方案:`,
              `  window.visualViewport.addEventListener('resize', handler)`,
              ``,
              `📄 独立测试页: /keyboard-test.html`,
              `   在 iOS/Android 真机上交互测试`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="keyboard-demo">
  <div class="kbd-platforms">
    <div class="kbd-platform ios">
      <span class="kbd-icon">🍎</span>
      <div class="kbd-name">iOS Safari</div>
      <ul class="kbd-issues">
        <li class="bad">fixed 底部被挡</li>
        <li class="bad">resize 不触发</li>
        <li class="bad">focus 需手势</li>
        <li class="good">visualViewport ✅</li>
      </ul>
    </div>
    <div class="kbd-platform android">
      <span class="kbd-icon">🤖</span>
      <div class="kbd-name">Android Chrome</div>
      <ul class="kbd-issues">
        <li class="bad">fixed 底部被挡</li>
        <li class="good">resize 触发 ✅</li>
        <li class="good">focus 正常 ✅</li>
        <li class="good">visualViewport ✅</li>
      </ul>
    </div>
  </div>
  <div class="kbd-solution">
    <div class="kbd-sol-item">
      <span class="kbd-sol-icon">📐</span>
      <span>visualViewport.resize → 动态 bottom</span>
    </div>
    <div class="kbd-sol-item">
      <span class="kbd-sol-icon">🔍</span>
      <span>focus → scrollIntoView({ behavior: 'smooth', block: 'center' })</span>
    </div>
    <div class="kbd-sol-item">
      <span class="kbd-sol-icon">⚠️</span>
      <span>safe-area-inset-bottom 不含键盘高度</span>
    </div>
  </div>
  <div class="kbd-status">
    visualViewport: ${'visualViewport' in window ? '✅ 可用' : '❌ 不可用'}
    ${/iPhone|iPad|iPod/.test(navigator.userAgent) ? '| ⚠️ iOS focus 需用户手势触发' : '| ✅ 非 iOS'}
  </div>
  <div class="vh-test-link">
    🧪 <a :href="import.meta.env.BASE_URL + 'keyboard-test.html'">打开独立测试页 ↗ (支持键盘模拟)</a>
    — 在 iOS/Android 真机上交互测试 5 大键盘兼容场景
  </div>
</div>`,
      },
    ],
  },

  // ========== 🖱 事件兼容性 ==========
  {
    name: '事件兼容性',
    icon: '🖱',
    scenarios: [
      {
        title: 'Pointer → Touch → Mouse 事件链',
        desc: 'Pointer Events API 统一了鼠标、触控和笔输入。不可用时回退到 Touch 或 Mouse 事件。',
        code: `// 统一事件处理（优先 Pointer Events）
class UnifiedPointer {
  private handlers = new Map<string, Function>()

  constructor(el: HTMLElement) {
    if (typeof PointerEvent !== 'undefined') {
      // 方案A: Pointer Events（推荐）
      el.addEventListener('pointerdown',
        (e) => this.handle('down', e))
      el.addEventListener('pointermove',
        (e) => this.handle('move', e))
      el.addEventListener('pointerup',
        (e) => this.handle('up', e))
      el.addEventListener('pointercancel',
        (e) => this.handle('cancel', e))
    } else if ('ontouchstart' in window) {
      // 方案B: Touch Events
      el.addEventListener('touchstart',
        (e) => this.handle('down', e))
      el.addEventListener('touchmove',
        (e) => this.handle('move', e))
      el.addEventListener('touchend',
        (e) => this.handle('up', e))
    } else {
      // 方案C: Mouse Events（最终降级）
      el.addEventListener('mousedown',
        (e) => this.handle('down', e))
      el.addEventListener('mousemove',
        (e) => this.handle('move', e))
      el.addEventListener('mouseup',
        (e) => this.handle('up', e))
    }
  }

  on(event: string, handler: Function) {
    this.handlers.set(event, handler)
  }

  private handle(type: string, e: Event) {
    // 统一提取坐标
    let x = 0, y = 0
    if (e instanceof PointerEvent) {
      x = e.clientX; y = e.clientY
    } else if (e instanceof TouchEvent) {
      x = e.touches[0]?.clientX ?? 0
      y = e.touches[0]?.clientY ?? 0
    } else if (e instanceof MouseEvent) {
      x = e.clientX; y = e.clientY
    }
    this.handlers.get(type)?.(x, y)
  }
}

// 使用
const pointer = new UnifiedPointer(el)
pointer.on('down', (x, y) =>
  console.log(\`点击: \${x}, \${y}\`))`,
        detect: () => {
          const result = testPointerEvents()
          return result
        },
        demoHTML: `<div class="event-demo">
  <div class="event-chain">
    <div class="evt-step ${typeof PointerEvent !== 'undefined' ? 'active' : ''}">🖱️ Pointer Events</div>
    <div class="evt-arrow">→</div>
    <div class="evt-step ${'ontouchstart' in window ? 'active' : ''}">👆 Touch Events</div>
    <div class="evt-arrow">→</div>
    <div class="evt-step active">🖱️ Mouse Events (最终)</div>
  </div>
  <div class="event-status">
    当前事件层: ${typeof PointerEvent !== 'undefined' ? '🖱️ Pointer Events' : 'ontouchstart' in window ? '👆 Touch Events' : '🖱️ Mouse Events'}
  </div>
</div>`,
      },
      {
        title: 'Touch 设备检测',
        desc: '检测设备是否支持触摸输入，决定是否启用触控优化交互（点击区域放大、手势支持等）。',
        code: `// Touch 设备检测多种方法
function isTouchDevice(): {
  isTouch: boolean
  method: string
  details: Record<string, any>
} {
  const details: Record<string, any> = {}

  // 方法1: maxTouchPoints
  details.maxTouchPoints = navigator.maxTouchPoints

  // 方法2: ontouchstart
  details.ontouchstart =
    'ontouchstart' in window

  // 方法3: matchMedia（精确）
  // 注意: 部分设备支持 Touch 但无显示器
  // 相关 matchMedia 查询
  details.coarsePointer =
    window.matchMedia?.(
      '(pointer: coarse)'
    )?.matches ?? false

  // 方法4: 触控事件支持
  details.touchEvent =
    typeof TouchEvent !== 'undefined'

  // 综合判断
  const isTouch = details.maxTouchPoints > 0
    || details.ontouchstart
    || details.coarsePointer

  const method = isTouch
    ? 'maxTouchPoints' in details
      ? 'maxTouchPoints'
      : 'ontouchstart'
    : 'fallback to mouse'

  return { isTouch, method, details }
}

// 使用
const { isTouch } = isTouchDevice()
document.body.classList.toggle(
  'touch-mode', isTouch
)`,
        detect: () => {
          const touchResult = testTouchSupport()
          const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false
          return {
            supported: touchResult.supported || coarse,
            detail: [
              `maxTouchPoints: ${navigator.maxTouchPoints}`,
              `ontouchstart: ${'ontouchstart' in window}`,
              `pointer: coarse: ${coarse}`,
              `结论: ${touchResult.supported || coarse ? '✅ 触摸设备' : '❌ 非触摸设备'}`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="touch-demo">
  <div class="touch-methods">
    <div class="touch-method">
      <span class="m-label">navigator.maxTouchPoints</span>
      <span class="m-val">${navigator.maxTouchPoints}</span>
    </div>
    <div class="touch-method">
      <span class="m-label">'ontouchstart' in window</span>
      <span class="m-val">${'ontouchstart' in window ? '✅' : '❌'}</span>
    </div>
    <div class="touch-method">
      <span class="m-label">matchMedia(pointer:coarse)</span>
      <span class="m-val">${window.matchMedia?.('(pointer: coarse)')?.matches ? '✅' : '❌'}</span>
    </div>
  </div>
</div>`,
      },
    ],
  },

  // ========== 🌐 网络兼容性 ==========
  {
    name: '网络兼容性',
    icon: '🌐',
    scenarios: [
      {
        title: '在线/离线检测',
        desc: '检测网络连接状态，在离线时提供降级 UI，避免无意义的网络请求和错误提示。',
        code: `// 网络状态管理器
class NetworkStatus {
  private online: boolean
  private listeners = new Set<
    (online: boolean) => void
  >()

  constructor() {
    // 初始状态
    this.online = navigator.onLine

    // 监听变化
    window.addEventListener('online',
      () => this.setOnline(true))
    window.addEventListener('offline',
      () => this.setOnline(false))
  }

  private setOnline(v: boolean) {
    if (this.online !== v) {
      this.online = v
      this.listeners.forEach(fn => fn(v))
    }
  }

  isOnline() { return this.online }

  onChange(fn: (online: boolean) => void) {
    this.listeners.add(fn)
  }

  // 降级方案: 离线时使用缓存
  async fetchWithFallback(
    url: string, cacheKey: string
  ): Promise<any> {
    if (!this.online) {
      // 从缓存读取
      return this.readCache(cacheKey)
    }
    try {
      const res = await fetch(url)
      const data = await res.json()
      // 写入缓存
      this.writeCache(cacheKey, data)
      return data
    } catch {
      // 网络失败，读缓存
      return this.readCache(cacheKey)
    }
  }
}`,
        detect: () => {
          const online = testOnline()
          return {
            supported: online,
            detail: `navigator.onLine = ${online}\n${online ? '✅ 当前在线' : '❌ 当前离线'}\n💡 离线时应展示缓存数据 + 离线提示`
          }
        },
        demoHTML: `<div class="network-demo">
  <div class="net-status ${testOnline() ? 'online' : 'offline'}">
    <span class="net-dot"></span>
    ${testOnline() ? '🟢 在线' : '🔴 离线'}
  </div>
  <div class="net-strategy">
    <div class="strategy-item">在线 → 正常请求 🌐</div>
    <div class="strategy-arrow">↓</div>
    <div class="strategy-item">离线 → 读取缓存 💾</div>
    <div class="strategy-arrow">↓</div>
    <div class="strategy-item">恢复 → 同步数据 🔄</div>
  </div>
</div>`,
      },
      {
        title: '连接类型检测 (Network Information API)',
        desc: '检测网络连接类型（4G/3G/2G/slow-2g），根据带宽调整资源加载策略。',
        code: `// 网络连接信息 API
interface ConnectionInfo {
  type: string        // bluetooth, cellular,
                      // ethernet, wifi, wimax,
                      // other, unknown
  effectiveType: string // slow-2g, 2g, 3g, 4g
  downlink: number    // Mbps（带宽估算）
  rtt: number         // 往返时延 (ms)
  saveData: boolean   // 数据节省模式
}

function getConnectionInfo():
  ConnectionInfo | null {
  const conn = (navigator as any).connection
  if (!conn) return null
  return {
    type: conn.type,
    effectiveType: conn.effectiveType,
    downlink: conn.downlink,
    rtt: conn.rtt,
    saveData: conn.saveData,
  }
}

// 根据网络质量调整策略
function adaptToNetwork() {
  const info = getConnectionInfo()
  if (!info) return // 不支持，默认高清

  if (info.saveData) {
    // 数据节省模式 → 不加载图片
    return 'no-images'
  }

  switch (info.effectiveType) {
    case 'slow-2g':
    case '2g':
      return 'text-only'    // 仅文字
    case '3g':
      return 'low-res'      // 低分辨率
    case '4g':
      return 'high-res'     // 高分辨率
    default:
      return 'high-res'
  }
}`,
        detect: () => {
          const conn = (navigator as any).connection
          const supported = !!conn
          return {
            supported,
            detail: supported
              ? [
                  `类型: ${conn.type || '未知'}`,
                  `有效带宽: ${conn.effectiveType || '未知'}`,
                  `下行速度: ${conn.downlink} Mbps`,
                  `延迟: ${conn.rtt} ms`,
                  `节省模式: ${conn.saveData ? '✅ 开启' : '❌ 关闭'}`,
                ].join('\n')
              : '❌ Network Information API 不支持\n无法获取网络质量信息'
          }
        },
        demoHTML: `<div class="network-demo">
  ${(navigator as any).connection ? `
  <div class="net-info-grid">
    <div class="net-info-item"><span>类型</span><strong>${(navigator as any).connection.effectiveType || '未知'}</strong></div>
    <div class="net-info-item"><span>带宽</span><strong>${(navigator as any).connection.downlink} Mbps</strong></div>
    <div class="net-info-item"><span>延迟</span><strong>${(navigator as any).connection.rtt} ms</strong></div>
  </div>
  ` : `
  <div class="net-unsupported">❌ 当前浏览器不支持 Network Information API</div>
  `}
  <div class="net-adapt">
    <div class="adapt-item slow-2g">slow-2g → 仅文字</div>
    <div class="adapt-item g2">2g → 仅文字</div>
    <div class="adapt-item g3">3g → 低分辨率</div>
    <div class="adapt-item g4">4g → 高分辨率</div>
  </div>
</div>`,
      },
    ],
  },

  // ========== 💾 存储兼容性 ==========
  {
    name: '存储兼容性',
    icon: '💾',
    scenarios: [
      {
        title: 'localStorage → Cookie 降级',
        desc: '隐私模式下 localStorage 会抛出异常，此时降级到 Cookie 或内存存储确保持续性。',
        code: `// 统一存储接口（自动降级）
class SafeStorage {
  private store: Storage | null = null
  private fallback: Map<string, string>
  private name: string

  constructor() {
    this.fallback = new Map()
    this.store = this.tryLocalStorage()
    this.name = this.store
      ? 'localStorage'
      : this.tryCookie()
        ? 'Cookie'
        : 'memory'
  }

  // 尝试 localStorage
  private tryLocalStorage(): Storage | null {
    try {
      const k = '__safe_test__'
      localStorage.setItem(k, '1')
      localStorage.removeItem(k)
      return localStorage
    } catch { return null }
  }

  // 尝试 Cookie
  private tryCookie(): boolean {
    try {
      document.cookie =
        '__safe_test__=1; path=/; max-age=5'
      return document.cookie
        .includes('__safe_test__=1')
    } catch { return false }
  }

  getItem(key: string): string | null {
    if (this.store)
      return this.store.getItem(key)
    // Cookie 降级
    if (this.name === 'Cookie') {
      const match = document.cookie
        .match(new RegExp(
          \`(?:^| )\${key}=([^;]*)\`
        ))
      return match ? decodeURIComponent(
        match[1]) : null
    }
    // 内存降级
    return this.fallback.get(key) ?? null
  }

  setItem(key: string, value: string) {
    if (this.store) {
      this.store.setItem(key, value)
      return
    }
    if (this.name === 'Cookie') {
      document.cookie = \`\${key}=\${value};
        path=/; max-age=86400\`
      return
    }
    this.fallback.set(key, value)
  }
}

const storage = new SafeStorage()
console.log(storage.name) // 当前存储方案`,
        detect: () => {
          const ls = testLocalStorage()
          const ck = testCookie()
          const strategy = ls.supported ? 'localStorage' : ck.supported ? 'Cookie (降级)' : '内存存储 (页面级)'
          return {
            supported: ls.supported,
            detail: [
              `localStorage: ${ls.supported ? '✅' : '❌'}`,
              `Cookie fallback: ${ck.supported ? '✅' : '❌'}`,
              `当前降级方案: ${strategy}`,
            ].join('\n')
          }
        },
        demoHTML: `<div class="storage-demo">
  <div class="storage-flow">
    <div class="st-step ${testLocalStorage().supported ? 'active' : ''}">📦 localStorage</div>
    <div class="st-arrow ${!testLocalStorage().supported ? 'active' : ''}">⬇ 降级</div>
    <div class="st-step ${testCookie().supported && !testLocalStorage().supported ? 'active' : ''}">🍪 Cookie (4KB)</div>
    <div class="st-arrow ${!testLocalStorage().supported && !testCookie().supported ? 'active' : ''}">⬇ 降级</div>
    <div class="st-step memory">🧠 内存存储</div>
  </div>
  <div class="st-current">
    当前方案: <strong>${testLocalStorage().supported ? '📦 localStorage' : testCookie().supported ? '🍪 Cookie' : '🧠 内存存储'}</strong>
  </div>
</div>`,
      },
      {
        title: '存储配额检测',
        desc: '使用 StorageManager API 检测可用存储空间，避免存储溢出导致写入失败。',
        code: `// 检测存储配额和用量
async function getStorageQuota() {
  // StorageManager API
  if (!navigator.storage?.estimate) {
    return {
      supported: false,
      quota: '未知',
      usage: '未知',
      usagePercent: 0,
    }
  }

  const estimate =
    await navigator.storage.estimate()

  const quota = estimate.quota ?? 0
  const usage = estimate.usage ?? 0

  return {
    supported: true,
    quota: formatBytes(quota),
    usage: formatBytes(usage),
    usagePercent: quota > 0
      ? Math.round(usage / quota * 100)
      : 0,
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(
    Math.log(bytes) / Math.log(1024)
  )
  return (bytes / Math.pow(1024, i))
    .toFixed(1) + ' ' + units[i]
}

// 存储前检查
async function safeSet(key: string, value: string) {
  const size = new Blob([value]).size
  const { quota, usage, usagePercent }
    = await getStorageQuota()

  if (usagePercent > 80) {
    console.warn(\`存储使用率 \${usagePercent}%,
      建议清理旧数据\`)
  }

  if (size > (quotaBytes - usageBytes)) {
    throw new Error('存储空间不足')
  }

  localStorage.setItem(key, value)
}`,
        detect: () => {
          const hasAPI = typeof navigator.storage?.estimate === 'function'
          return {
            supported: hasAPI,
            detail: hasAPI
              ? '✅ StorageManager API 可用\n可精确检测存储配额'
              : '❌ StorageManager API 不可用\n无法获取存储配额，需 catch 异常处理'
          }
        },
        demoHTML: `<div class="quota-demo">
  <div class="quota-bar">
    <div class="quota-fill" style="width:${typeof navigator.storage?.estimate === 'function' ? '30' : '0'}%"></div>
  </div>
  <div class="quota-info">
    <span>已用空间: ${typeof navigator.storage?.estimate === 'function' ? '~30% (估算)' : '未知'}</span>
    <span>API 支持: ${typeof navigator.storage?.estimate === 'function' ? '✅' : '❌'}</span>
  </div>
</div>`,
      },
    ],
  },
]

// ===================== 状态 =====================
const activeTab = ref(0)
const activeScenarios = computed(() => categories[activeTab.value]?.scenarios ?? [])

// ===================== 语法高亮（复用 es6-features 方案）=====================
const KEYWORDS = 'const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|this|class|extends|super|import|export|from|default|async|await|yield|typeof|instanceof|of|in|try|catch|finally|throw|delete|void|true|false|null|undefined|static|get|set'

function highlightCode(code: string): string {
  const html = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

  const re = new RegExp(
    `(\\/\\/[^\\n]*)|(\\/\\*[\\s\\S]*?\\*\\/)|(\`(?:[^\`\\\\$]|\\\\.|\\\$\\{[^}]*\\})*\`)|('(?:[^'\\\\]|\\\\.)*')|("(?:[^"\\\\]|\\\\.)*")|(\\b\\d+(?:\\.\\d+)?n?\\b)|(\\b(?:${KEYWORDS})\\b)|(\\b[A-Za-z_\\$][\\w\\$]*(?=\\s*\\())`,
    'g'
  )
  return html.replace(re, (_match: string, comment: string, blockComment: string, templateStr: string, singleStr: string, doubleStr: string, number: string, keyword: string, funcCall: string) => {
    if (comment) return `<span class="hl-c">${comment}</span>`
    if (blockComment) return `<span class="hl-c">${blockComment}</span>`
    if (templateStr) return `<span class="hl-s">${templateStr}</span>`
    if (singleStr) return `<span class="hl-s">${singleStr}</span>`
    if (doubleStr) return `<span class="hl-s">${doubleStr}</span>`
    if (number) return `<span class="hl-n">${number}</span>`
    if (keyword) return `<span class="hl-k">${keyword}</span>`
    if (funcCall) return `<span class="hl-f">${funcCall}</span>`
    return _match
  })
}

// ===================== 检测结果展开 =====================
const expandedResults = ref<Record<string, boolean>>({})

function toggleResult(scenarioIdx: number) {
  const key = `${activeTab.value}-${scenarioIdx}`
  expandedResults.value[key] = !expandedResults.value[key]
}

function isResultExpanded(scenarioIdx: number): boolean {
  return !!expandedResults.value[`${activeTab.value}-${scenarioIdx}`]
}
</script>

<template>
  <div class="demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>兼容性处理实战</h1>
    </header>

    <p class="subtitle">精选前端兼容性场景，交互式模拟降级与垫片方案 · 展示当前浏览器实际检测结果</p>

    <!-- ===== Tab 导航 ===== -->
    <nav class="tabs">
      <button
        v-for="(cat, idx) in categories"
        :key="idx"
        class="tab"
        :class="{ active: activeTab === idx }"
        @click="activeTab = idx"
      >
        <span class="tab-icon">{{ cat.icon }}</span>
        <span class="tab-label">{{ cat.name }}</span>
        <span class="tab-count">{{ cat.scenarios.length }}</span>
      </button>
    </nav>

    <!-- ===== 场景列表 ===== -->
    <section class="scenarios">
      <article
        v-for="(sc, scIdx) in activeScenarios"
        :key="scIdx"
        class="scenario-card"
      >
        <!-- 标题区 -->
        <div class="card-header">
          <h2 class="card-title">{{ sc.title }}</h2>
          <p class="card-desc">{{ sc.desc }}</p>
        </div>

        <!-- 模拟 + 代码区 -->
        <div class="card-body">
          <!-- 模拟演示区 -->
          <div class="demo-panel">
            <div class="panel-header">
              <span class="panel-label">🎮 模拟演示</span>
            </div>
            <div class="demo-area" v-html="sc.demoHTML"></div>
          </div>

          <!-- 代码区 -->
          <div class="code-panel">
            <div class="panel-header">
              <span class="panel-label">📄 核心代码</span>
              <span class="lang-badge">TypeScript</span>
            </div>
            <pre class="code-block"><code v-html="highlightCode(sc.code)"></code></pre>
          </div>
        </div>

        <!-- 检测结果 -->
        <div class="detect-bar" @click="toggleResult(scIdx)">
          <span class="detect-summary">
            <template v-if="sc.detect().supported">
              <span class="detect-dot ok"></span>
              ✅ 当前浏览器支持
            </template>
            <template v-else>
              <span class="detect-dot fail"></span>
              ⚠️ 当前浏览器不支持
            </template>
          </span>
          <span class="detect-toggle">{{ isResultExpanded(scIdx) ? '收起详情 ▲' : '查看详情 ▼' }}</span>
        </div>
        <div v-show="isResultExpanded(scIdx)" class="detect-detail">
          <pre class="detect-pre">{{ sc.detect().detail }}</pre>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.demo {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 20px 60px;
}

.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.demo-header h1 {
  font-size: 26px;
  font-weight: 700;
}

.back {
  color: var(--primary);
  text-decoration: none;
  font-size: 15px;
  white-space: nowrap;
}

.back:hover {
  text-decoration: underline;
}

.subtitle {
  color: var(--text-muted);
  font-size: 14px;
  margin-bottom: 24px;
  padding-left: 2px;
}

/* ===== Tab 导航 ===== */
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 28px;
  flex-wrap: wrap;
}

.tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.tab:hover {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 8%, var(--surface));
}

.tab.active {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 15%, var(--surface));
  color: var(--primary);
  font-weight: 600;
}

.tab-icon {
  font-size: 16px;
}

.tab-count {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 10px;
  background: var(--border);
  color: var(--text-muted);
}

.tab.active .tab-count {
  background: color-mix(in srgb, var(--primary) 20%, transparent);
  color: var(--primary);
}

/* ===== 场景卡片 ===== */
.scenarios {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.scenario-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  transition: border-color 0.2s;
}

.scenario-card:hover {
  border-color: color-mix(in srgb, var(--primary) 40%, var(--border));
}

.card-header {
  padding: 16px 20px 0;
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.card-desc {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.6;
}

.card-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
  padding: 12px 20px 20px;
}

@media (max-width: 800px) {
  .card-body {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

/* ===== 面板通用 ===== */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.panel-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.lang-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--primary) 15%, transparent);
  color: var(--primary);
}

/* ===== 模拟演示区 ===== */
.demo-panel {
  min-width: 0;
  padding-right: 16px;
}

@media (max-width: 800px) {
  .demo-panel {
    padding-right: 0;
  }
}

.demo-area {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 14px 16px;
  min-height: 100px;
  font-size: 13px;
  line-height: 1.6;
}

/* --- 图片格式演示 --- */
.demo-img-compare {
  display: flex;
  gap: 12px;
}

.img-card {
  flex: 1;
  text-align: center;
}

.img-label {
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.img-placeholder {
  padding: 20px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  text-align: center;
}

.demo-webp {
  background: linear-gradient(135deg, #4a90d9, #357abd);
  color: #fff;
}

.demo-jpeg {
  background: linear-gradient(135deg, #e8a838, #d4922f);
  color: #fff;
  opacity: 0.8;
}

/* --- API 网格 --- */
.api-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.api-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}

.api-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.api-dot.gl { background: #e74c3c; }
.api-dot.gpu { background: #9b59b6; }
.api-dot.wasm { background: #654ff0; }
.api-dot.bl { background: #3498db; }
.api-dot.usb { background: #1abc9c; }
.api-dot.midi { background: #f39c12; }

/* --- CSS supports 网格 --- */
.supports-grid,
.storage-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.sup-item,
.storage-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  font-size: 12px;
  font-family: 'JetBrains Mono', monospace;
}

.sup-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--primary);
}

.s-icon {
  font-size: 16px;
}

/* --- Polyfill 演示 --- */
.polyfill-demo {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.poly-row {
  padding: 6px 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 13px;
}

.poly-row .note {
  color: var(--text-muted);
  font-size: 12px;
  font-style: italic;
}

.dot-anim, .dot-fallback {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
}

.dot-anim { background: #2ecc71; }
.dot-fallback { background: #f39c12; }

.core-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 3px;
  margin-right: 6px;
  letter-spacing: 0.3px;
}

.core-auto { background: #4a90d9; color: #fff; }
.core-manual { background: #7c5cfc; color: #fff; }
.core-global { background: #2ecc71; color: #fff; }

.core-size {
  font-size: 12px;
  color: var(--text-muted);
}

.core-note {
  font-size: 12px;
  padding: 4px 8px;
  background: color-mix(in srgb, #f39c12 15%, transparent);
  border-radius: 4px;
  color: #e67e22;
  font-weight: 500;
}

.vite-badge {
  display: inline-block;
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 3px;
  margin-right: 4px;
  letter-spacing: 0.3px;
}

.vite-badge.dev { background: #2ecc71; color: #fff; }
.vite-badge.babel { background: #5b8def; color: #fff; }
.vite-badge.build { background: #e67e22; color: #fff; }

.vite-arrow {
  color: var(--text-muted);
  margin: 0 4px;
  font-size: 13px;
}

.vite-tip {
  font-size: 12px;
  color: var(--text-muted);
  font-style: italic;
}

/* --- 降级演示 --- */
.degrade-demo, .supports-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.degrade-flow {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.flow-step {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  background: var(--surface);
  border: 1px solid var(--border);
}

.flow-step.active { border-color: var(--primary); color: var(--primary); }
.flow-step.fallback { border-color: #f39c12; color: #f39c12; }

.flow-arrow {
  color: var(--text-muted);
  font-size: 16px;
}

.degrade-status {
  padding: 8px 12px;
  background: color-mix(in srgb, var(--primary) 10%, var(--surface));
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
}

/* --- 布局链 --- */
.layout-chain {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.chain-bar {
  padding: 6px 12px;
  border-radius: 6px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.chain-arrow {
  color: var(--text-muted);
  font-size: 14px;
}

/* --- 懒加载对比 --- */
.lazy-compare {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: center;
}

.lazy-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  text-align: center;
}

.lazy-icon { font-size: 24px; }
.lazy-label { font-size: 12px; font-weight: 600; }
.lazy-arrow { font-size: 20px; color: var(--text-muted); }

.lazy-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #e8f5e9;
  color: #2e7d32;
}

.lazy-badge.on { background: #e8f5e9; color: #2e7d32; }
.lazy-badge.fallback { background: #fff3e0; color: #e65100; }

/* --- supports 示例 --- */
.supports-example {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.supports-block {
  padding: 8px 14px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  background: var(--surface);
  border: 1px solid var(--border);
}

.supports-block.grid { border-color: #4a90d9; color: #4a90d9; }
.supports-block.flex { border-color: #5b8def; color: #5b8def; }
.supports-block.container { border-color: #7c5cfc; color: #7c5cfc; }

.supports-code-sample {
  padding: 8px 12px;
  background: #1a1b26;
  color: #a9b1d6;
  border-radius: 6px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  line-height: 1.6;
}

/* --- CSS 变量 --- */
.cssvars-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cssvar-note {
  font-size: 12px;
  color: var(--text-muted);
  text-align: center;
}

/* --- backdrop-filter --- */
.backdrop-demo {
  overflow: hidden;
  border-radius: 6px;
}

.backdrop-bg {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  padding: 24px;
  text-align: center;
  min-height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.backdrop-glass {
  padding: 12px 20px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.3);
  /* 如果支持 backdrop-filter */
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
}

.glass-text {
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0,0,0,0.2);
}

.glass-status {
  font-size: 11px;
  color: rgba(255,255,255,0.8);
}

/* --- UA 检测 --- */
.ua-demo {
  padding: 4px 0;
}

.ua-display {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ua-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 13px;
}

.ua-label { color: var(--text-muted); }
.ua-val { font-weight: 600; }

/* --- 平台检测 --- */
.platform-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.plat-cards {
  display: flex;
  gap: 8px;
}

.plat-card {
  flex: 1;
  text-align: center;
  padding: 10px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  opacity: 0.5;
  transition: opacity 0.2s;
}

.plat-card.ios { background: linear-gradient(135deg, #f5f5f5, #e0e0e0); color: #333; }
.plat-card.android { background: linear-gradient(135deg, #a4c639, #8bc34a); color: #fff; }
.plat-card.desktop { background: linear-gradient(135deg, #4a90d9, #357abd); color: #fff; }

.plat-current {
  text-align: center;
  font-size: 13px;
  padding: 6px;
  background: color-mix(in srgb, var(--primary) 10%, var(--surface));
  border-radius: 6px;
}

/* --- PostCSS 兼容方案 --- */
.postcss-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pc-flow {
  display: flex;
  align-items: center;
  gap: 6px;
  justify-content: center;
  flex-wrap: wrap;
}

.pc-step {
  text-align: center;
  padding: 10px 16px;
  border-radius: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  min-width: 90px;
}

.pc-step.primary {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 12%, var(--surface));
  color: var(--primary);
}

.pc-icon { font-size: 20px; display: block; margin-bottom: 4px; }
.pc-sub { font-size: 10px; font-weight: 400; color: var(--text-muted); display: block; margin-top: 2px; }
.pc-step.primary .pc-sub { color: color-mix(in srgb, var(--primary) 60%, transparent); }

.pc-arrow { font-size: 18px; color: var(--text-muted); }

.pc-compare {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

@media (max-width: 600px) {
  .pc-compare { grid-template-columns: 1fr; }
}

.pc-compare-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.pc-code {
  background: #1a1b26;
  color: #a9b1d6;
  padding: 12px 14px;
  border-radius: 6px;
  font-size: 11px;
  line-height: 1.6;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  white-space: pre;
  overflow-x: auto;
  margin: 0;
}

.pc-output {
  border-left: 3px solid var(--primary);
}

.pc-tip {
  padding: 8px 12px;
  background: color-mix(in srgb, #2ecc71 10%, var(--surface));
  border: 1px solid rgba(46,204,113,0.2);
  border-radius: 6px;
  font-size: 12px;
  color: #2ecc71;
  text-align: center;
  font-weight: 500;
}

/* --- Safari 兼容 --- */
.safari-issues {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
}

.issue-item {
  padding: 8px 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}

/* --- 100vh 地址栏问题 --- */
.vh-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vh-visual {
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
}

.vh-browser-frame {
  display: flex;
  flex-direction: column;
}

.vh-address-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background: #f0f0f0;
  border-bottom: 1px solid #ddd;
  font-size: 11px;
  color: #666;
}

.vh-toggle {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 3px;
  background: #ddd;
}

.vh-content {
  display: flex;
  gap: 0;
  padding: 0;
}

.vh-inner {
  flex: 1;
  padding: 10px;
}

.vh-label {
  font-size: 10px;
  color: var(--text-muted);
  margin-bottom: 6px;
  text-align: center;
}

.vh-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  border-radius: 4px;
  min-height: 40px;
}

.vh-wrong {
  background: repeating-linear-gradient(
    -45deg,
    #fce4ec,
    #fce4ec 4px,
    #f8bbd0 4px,
    #f8bbd0 8px
  );
  color: #c62828;
  height: 56px;
}

.vh-correct {
  background: linear-gradient(135deg, #e8f5e9, #c8e6c9);
  color: #2e7d32;
  height: 40px;
}

.vh-strategy {
  display: flex;
  gap: 8px;
}

.vh-strategy-item {
  flex: 1;
  display: flex;
  gap: 8px;
  padding: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
}

.vh-strategy-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.vh-strategy-item strong {
  display: block;
  margin-bottom: 2px;
}

.vh-strategy-item code {
  display: block;
  font-size: 11px;
  color: var(--primary);
  margin-bottom: 2px;
}

.vh-compat {
  font-size: 10px;
  color: var(--text-muted);
}

.vh-result {
  padding: 8px 12px;
  background: color-mix(in srgb, var(--primary) 10%, var(--surface));
  border-radius: 6px;
  font-size: 12px;
  text-align: center;
}

.vh-test-link {
  font-size: 11px;
  color: var(--text-muted);
  text-align: center;
}

.vh-test-link a {
  color: var(--primary);
  text-decoration: underline;
}

/* --- 移动端键盘兼容 --- */
.keyboard-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.kbd-platforms {
  display: flex;
  gap: 8px;
}

.kbd-platform {
  flex: 1;
  padding: 12px;
  border-radius: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
}

.kbd-icon {
  font-size: 24px;
  display: block;
  text-align: center;
  margin-bottom: 4px;
}

.kbd-name {
  text-align: center;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 8px;
}

.kbd-issues {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kbd-issues li {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.kbd-issues li.bad {
  background: rgba(198,40,40,0.1);
  color: #ef9a9a;
}

.kbd-issues li.good {
  background: rgba(45,106,79,0.1);
  color: #a5d6a7;
}

.kbd-solution {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kbd-sol-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
}

.kbd-sol-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.kbd-status {
  padding: 8px 12px;
  background: color-mix(in srgb, var(--primary) 10%, var(--surface));
  border-radius: 6px;
  font-size: 12px;
  text-align: center;
}

/* --- 事件兼容 --- */
.event-demo, .touch-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.event-chain {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}

.evt-step {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  background: var(--surface);
  border: 1px solid var(--border);
  opacity: 0.6;
}

.evt-step.active { opacity: 1; border-color: var(--primary); color: var(--primary); }

.evt-arrow { color: var(--text-muted); font-size: 14px; }

.event-status {
  text-align: center;
  font-size: 13px;
  font-weight: 500;
  padding: 6px;
  background: color-mix(in srgb, var(--primary) 10%, var(--surface));
  border-radius: 6px;
}

/* --- Touch 检测 --- */
.touch-methods {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.touch-method {
  display: flex;
  justify-content: space-between;
  padding: 6px 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 4px;
  font-size: 13px;
  font-family: 'JetBrains Mono', monospace;
}

.m-label { color: var(--text-muted); }
.m-val { font-weight: 600; }

/* --- 网络 --- */
.network-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.net-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
}

.net-status.online { background: #e8f5e9; color: #2e7d32; }
.net-status.offline { background: #fce4ec; color: #c62828; }

.net-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.net-status.online .net-dot { background: #4caf50; }
.net-status.offline .net-dot { background: #f44336; }

.net-strategy {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}

.strategy-item {
  padding: 6px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
}

.strategy-arrow { color: var(--text-muted); font-size: 14px; }

.net-info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.net-info-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 12px;
}

.net-info-item span { color: var(--text-muted); }

.net-unsupported {
  padding: 12px;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

.net-adapt {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.adapt-item {
  flex: 1;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  text-align: center;
  color: #fff;
  min-width: 80px;
}

.adapt-item.slow-2g { background: #e74c3c; }
.adapt-item.g2 { background: #e67e22; }
.adapt-item.g3 { background: #f1c40f; color: #333; }
.adapt-item.g4 { background: #2ecc71; }

/* --- 存储 --- */
.storage-demo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.storage-flow {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}

.st-step {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  background: var(--surface);
  border: 1px solid var(--border);
  opacity: 0.5;
}

.st-step.active { opacity: 1; border-color: var(--primary); color: var(--primary); }
.st-step.memory { opacity: 0.5; }

.st-arrow { color: var(--text-muted); font-size: 12px; opacity: 0.5; }
.st-arrow.active { opacity: 1; color: #f39c12; }

.st-current {
  text-align: center;
  font-size: 13px;
  padding: 6px;
  background: color-mix(in srgb, var(--primary) 10%, var(--surface));
  border-radius: 6px;
}

/* --- 配额 --- */
.quota-bar {
  height: 12px;
  background: var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.quota-fill {
  height: 100%;
  background: linear-gradient(90deg, #2ecc71, #f1c40f);
  border-radius: 6px;
  transition: width 0.3s;
}

.quota-info {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-muted);
}

/* ===== 代码区 ===== */
.code-panel {
  min-width: 0;
}

.code-block {
  background: #1a1b26;
  color: #a9b1d6;
  padding: 14px 16px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre;
  margin: 0;
  max-height: 400px;
  overflow-y: auto;
}

.code-block code {
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
}

/* ===== 语法高亮 ===== */
.code-block :deep(.hl-c) { color: #5c6370; font-style: italic; }
.code-block :deep(.hl-s) { color: #98c379; }
.code-block :deep(.hl-n) { color: #d19a66; }
.code-block :deep(.hl-k) { color: #c678dd; }
.code-block :deep(.hl-f) { color: #61afef; }

/* ===== 检测结果栏 ===== */
.detect-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 20px 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--bg);
  border: 1px solid var(--border);
  cursor: pointer;
  transition: border-color 0.2s;
  user-select: none;
}

.detect-bar:hover {
  border-color: var(--primary);
}

.detect-summary {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
}

.detect-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.detect-dot.ok { background: #2ecc71; }
.detect-dot.fail { background: #e74c3c; }

.detect-toggle {
  font-size: 11px;
  color: var(--text-muted);
}

.detect-detail {
  margin: 0 20px 16px;
  padding: 10px 14px;
  background: #1a1b26;
  border-radius: 6px;
}

.detect-pre {
  margin: 0;
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  line-height: 1.6;
  color: #9ece6a;
  white-space: pre-wrap;
}
</style>
