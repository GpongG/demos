/**
 * useLqip — 低清占位图（LQIP）composable
 *
 * 核心流程：
 *   1. 组件挂载后立即加载缩略图（thumbSrc），快速展示模糊占位
 *   2. 缩略图加载完成后，通过 requestIdleCallback 调度加载高清原图（fullSrc）
 *   3. 原图加载完成后，通过 CSS crossfade 从缩略图切换为高清图
 *
 * 状态机：
 *   loading-thumb ──→ thumb-ready ──→ loading-full ──→ full-ready
 *        │                                  │
 *        └──→ error ←───────────────────────┘
 *
 * 使用示例：
 *   ```vue
 *   <script setup>
 *   const { phase, thumbLoaded, fullLoaded } = useLqip({
 *     thumbSrc: 'https://picsum.photos/seed/foo/20/15',
 *     fullSrc:  'https://picsum.photos/seed/foo/800/600',
 *   })
 *   </script>
 *
 *   <template>
 *     <div class="image-wrapper" :data-phase="phase">
 *       <img v-show="thumbLoaded" :src="thumbSrc" class="thumb" />
 *       <img v-show="fullLoaded"  :src="fullSrc"  class="full" />
 *     </div>
 *   </template>
 *   ```
 */

import { ref, onUnmounted } from 'vue'

// ============================================================
// 类型定义
// ============================================================

/** LQIP 加载阶段 */
export type LqipPhase = 'loading-thumb' | 'thumb-ready' | 'loading-full' | 'full-ready' | 'error'

/** useLqip 输入参数 */
export interface LqipOptions {
  /** 低清缩略图 URL（小尺寸，快速加载） */
  thumbSrc: string
  /** 高清原图 URL（大尺寸，空闲时加载） */
  fullSrc: string
}

/** useLqip 返回值 */
export interface LqipReturn {
  /** 当前加载阶段 */
  phase: Ref<LqipPhase>
  /** 缩略图是否已加载完成 */
  thumbLoaded: Ref<boolean>
  /** 高清图是否已加载完成 */
  fullLoaded: Ref<boolean>
  /** 错误信息（phase 为 error 时非空） */
  error: Ref<string | null>
  /** 重新加载（重置状态后从头开始） */
  retry: () => void
  /** 缩略图 URL */
  thumbSrc: string
  /** 高清图 URL */
  fullSrc: string
}

// ============================================================
// 工具函数
// ============================================================

/**
 * 创建 Image 对象并加载，返回 Promise
 * 支持 AbortSignal 取消
 */
function loadImage(src: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }

    const img = new Image()
    img.onload = () => resolve()
    img.onerror = () => reject(new Error(`图片加载失败: ${src}`))

    // 监听取消信号
    const onAbort = () => {
      img.onload = null
      img.onerror = null
      img.src = '' // 中止请求
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })

    img.src = src
  })
}

/**
 * requestIdleCallback 的 Promise 封装
 * 不支持 rIC 的环境 fallback 到 setTimeout
 */
function idleCallback(timeout = 2000): Promise<IdleDeadline> {
  const ric = (window as any).requestIdleCallback ?? ((cb: Function) => setTimeout(cb, timeout))
  return new Promise((resolve) => ric(resolve))
}

// ============================================================
// Composable
// ============================================================

export function useLqip(options: LqipOptions): LqipReturn {
  const phase = ref<LqipPhase>('loading-thumb')
  const thumbLoaded = ref(false)
  const fullLoaded = ref(false)
  const error = ref<string | null>(null)
  const thumbSrc = options.thumbSrc
  const fullSrc = options.fullSrc

  // 用于取消的 AbortController
  let abortController = new AbortController()

  /** 重置状态并重新开始加载 */
  function retry() {
    // 取消上次所有进行中的请求
    abortController.abort()
    abortController = new AbortController()
    const signal = abortController.signal

    phase.value = 'loading-thumb'
    thumbLoaded.value = false
    fullLoaded.value = false
    error.value = null

    startLoading(signal)
  }

  /** 开始加载流程 */
  function startLoading(signal: AbortSignal) {
    // Step 1: 加载缩略图（立即执行）
    loadImage(thumbSrc, signal)
      .then(() => {
        if (signal.aborted) return
        thumbLoaded.value = true
        phase.value = 'thumb-ready'

        // Step 2: 缩略图就绪，通过 requestIdleCallback 调度原图加载
        return scheduleFullLoad(signal)
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        error.value = err.message || '缩略图加载失败'
        phase.value = 'error'
      })
  }

  /** 通过 requestIdleCallback 调度高清图加载 */
  async function scheduleFullLoad(signal: AbortSignal) {
    try {
      // 等待浏览器空闲（最多 2s fallback）
      await idleCallback(2000)

      if (signal.aborted) return
      phase.value = 'loading-full'

      await loadImage(fullSrc, signal)

      if (signal.aborted) return
      fullLoaded.value = true
      phase.value = 'full-ready'
    } catch (err: any) {
      if (err.name === 'AbortError') return
      error.value = err.message || '高清图加载失败'
      phase.value = 'error'
    }
  }

  // 组件挂载后立即开始
  startLoading(abortController.signal)

  // 组件卸载时取消
  onUnmounted(() => {
    abortController.abort()
  })

  return {
    phase,
    thumbLoaded,
    fullLoaded,
    error,
    retry,
    thumbSrc,
    fullSrc,
  }
}
