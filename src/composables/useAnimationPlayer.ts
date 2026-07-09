/**
 * useAnimationPlayer — SVGA & VAP 动效播放器封装
 *
 * 提供两个播放器工厂函数：
 *   createSVGAPlayer(canvas, opts?)  →  SVGA 动效播放
 *   createVAPPlayer(container, opts?) → VAP 动效播放
 *
 * 每个播放器均返回统一控制接口和响应式状态。
 */

import { ref, type Ref } from 'vue'

// ============================================================================
// 类型定义
// ============================================================================

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'stopped' | 'ended' | 'error'

export interface AnimationPlayerControls {
  /** 响应式状态 */
  status: Ref<PlayerStatus>
  /** 播放进度 0-1 */
  progress: Ref<number>
  /** 错误信息 */
  error: Ref<string>
  /** 事件日志 */
  events: Ref<{ type: string; time: Date }[]>

  /** 加载动效文件 */
  load: (url: string, extra?: string) => Promise<void>
  /** 开始/继续播放 */
  start: () => void
  /** 暂停播放 */
  pause: () => void
  /** 停止播放（回到起始帧） */
  stop: () => void
  /** 销毁播放器 */
  destroy: () => void
  /** 清空事件日志 */
  clearEvents: () => void
}

export interface SVGAPlayerOptions {
  loop?: number | boolean
  fillMode?: string
  playMode?: string
  cacheFrames?: boolean
}

export interface VAPPlayerOptions {
  width?: number
  height?: number
  fps?: number
  mute?: boolean
  loop?: boolean
  config?: string | Record<string, any>
}

// ============================================================================
// SVGA 播放器
// ============================================================================

/**
 * 创建 SVGA 动效播放器
 * @param canvas  HTMLCanvasElement 或其选择器
 * @param opts    播放选项
 */
export function createSVGAPlayer(
  canvas: string | HTMLCanvasElement,
  opts: SVGAPlayerOptions = {},
): AnimationPlayerControls {
  const status = ref<PlayerStatus>('idle')
  const progress = ref(0)
  const error = ref('')
  const events = ref<{ type: string; time: Date }[]>([])

  let player: any = null
  let downloader: any = null
  let parser: any = null

  const fillMode = opts.fillMode || 'forwards'
  const playMode = opts.playMode || 'forwards'
  const { loop = 1, cacheFrames = false } = opts

  function addEvent(type: string) {
    events.value.unshift({ type, time: new Date() })
    if (events.value.length > 50) events.value.pop()
  }

  /** 绑定播放器事件 */
  function bindEvents(p: any) {
    p.$on('start', () => {
      status.value = 'playing'
      addEvent('start')
    })
    p.$on('pause', () => {
      status.value = 'paused'
      addEvent('pause')
    })
    p.$on('resume', () => {
      status.value = 'playing'
      addEvent('resume')
    })
    p.$on('stop', () => {
      status.value = 'stopped'
      progress.value = 0
      addEvent('stop')
    })
    p.$on('end', () => {
      status.value = 'ended'
      progress.value = 1
      addEvent('end')
    })
    p.$on('clear', () => {
      status.value = 'idle'
      progress.value = 0
      addEvent('clear')
    })
    p.$on('process', () => {
      progress.value = p.progress ?? 0
    })
  }

  async function load(url: string) {
    // 清理之前的播放器
    destroy()

    status.value = 'loading'
    error.value = ''

    const SVGA = await import('svga.lite')
    const SVGAExports: any = SVGA.default || SVGA
    const { Downloader, Parser, Player } = SVGAExports

    downloader = new Downloader()
    parser = new Parser({ disableWorker: true } as any)
    player = new Player(canvas as HTMLCanvasElement)

    bindEvents(player)

    try {
      const fileData = await downloader.get(url)
      const svgaData = await parser.do(fileData)

      player.set({ loop, fillMode, playMode, cacheFrames, intersectionObserverRender: false })

      await player.mount(svgaData)
      status.value = 'idle'
      addEvent('loaded')
    } catch (err: any) {
      status.value = 'error'
      error.value = err.message || '加载失败'
      addEvent('error')
      throw err
    }
  }

  function start() {
    if (!player) return
    if (status.value === 'paused') {
      player.resume()
    } else {
      player.start()
    }
  }

  function pause() {
    player?.pause()
  }

  function stop() {
    player?.stop()
    progress.value = 0
  }

  function destroy() {
    try { player?.destroy() } catch { /* ignore */ }
    try { downloader?.destroy() } catch { /* ignore */ }
    try { parser?.destroy() } catch { /* ignore */ }
    player = null
    downloader = null
    parser = null
    status.value = 'idle'
    progress.value = 0
  }

  function clearEvents() {
    events.value = []
  }

  return {
    status,
    progress,
    error,
    events,
    load,
    start,
    pause,
    stop,
    destroy,
    clearEvents,
  }
}

// ============================================================================
// VAP 播放器
// ============================================================================

/**
 * 创建 VAP 动效播放器
 * @param container  DOM 容器元素
 * @param opts       播放选项
 */
export function createVAPPlayer(
  container: HTMLElement,
  opts: VAPPlayerOptions = {},
): AnimationPlayerControls {
  const status = ref<PlayerStatus>('idle')
  const progress = ref(0)
  const error = ref('')
  const events = ref<{ type: string; time: Date }[]>([])

  let vapInstance: any = null
  let currentVapUrl = ''
  let currentVapConfig: any = null

  const { width = 375, height = 375, fps = 20, mute = false, loop = false } = opts

  function addEvent(type: string) {
    events.value.unshift({ type, time: new Date() })
    if (events.value.length > 50) events.value.pop()
  }

  async function load(url: string, configUrl?: string) {
    destroy()

    status.value = 'loading'
    error.value = ''
    currentVapUrl = url
    currentVapConfig = null

    try {
      // 加载并缓存 config JSON
      if (configUrl) {
        const resp = await fetch(configUrl)
        currentVapConfig = await resp.json()
      }

      const configObj = currentVapConfig

      const createVap = (await import('video-animation-player')).default
      vapInstance = (createVap as any)({
        container,
        src: url,
        config: configObj,
        width,
        height,
        fps,
        mute,
        loop,
        type: Date.now(), // 唯一值避免缓存冲突
      })

      if (vapInstance.on) {
        vapInstance.on('playering', () => {
          status.value = 'playing'
        })
        vapInstance.on('pause', () => {
          status.value = 'paused'
        })
        vapInstance.on('ended', () => {
          status.value = 'ended'
          progress.value = 1
          addEvent('ended')
        })
        vapInstance.on('error', (e: any) => {
          status.value = 'error'
          error.value = e?.message || '播放出错'
          addEvent('error')
        })
      }

      status.value = 'idle'
      addEvent('loaded')
    } catch (err: any) {
      status.value = 'error'
      error.value = err.message || '加载失败'
      addEvent('error')
      throw err
    }
  }

  async function start() {
    if (!vapInstance) return
    try {
      vapInstance.play({
        container,
        src: currentVapUrl,
        config: currentVapConfig,
        width,
        height,
        fps,
        mute,
        loop,
        type: Date.now(),
      })
    } catch {
      // ignore
    }
  }

  function pause() {
    vapInstance?.pause()
  }

  function stop() {
    destroy()
  }

  function destroy() {
    try { vapInstance?.destroy() } catch { /* ignore */ }
    vapInstance = null
    status.value = 'idle'
    progress.value = 0
    currentVapUrl = ''
    currentVapConfig = null
  }

  function clearEvents() {
    events.value = []
  }

  return {
    status,
    progress,
    error,
    events,
    load,
    start,
    pause,
    stop,
    destroy,
    clearEvents,
  }
}
