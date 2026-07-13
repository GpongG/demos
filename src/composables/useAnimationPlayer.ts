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
  /** 更新运行时选项（下次 load 生效） */
  updateOptions: (opts: Record<string, any>) => void
}

export interface SVGAPlayerOptions {
  loop?: number | boolean
  fillMode?: string
  playMode?: string
  cacheFrames?: boolean
  /** 跳帧渲染: 1=全帧, 2=隔一帧渲染一帧, 3=隔两帧渲染一帧 */
  frameSkip?: number
  /** 启用 WebWorker 解析素材（默认关闭以兼容低端浏览器） */
  useWorker?: boolean
  /** 启用 IntersectionObserver，离开视口自动暂停渲染 */
  useObserver?: boolean
  /** 分片播放: 将长动画切为多段依次播放，降低单次内存占用 */
  segments?: string[]
  /** 自动分段: 解析后按帧数自动切分，无需预切素材 */
  autoSplit?: boolean
  /** 每段最大帧数（autoSplit=true 时生效） */
  maxFramesPerSegment?: number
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
  let frameSkipTimer: ReturnType<typeof setInterval> | null = null
  let totalFrames = 0
  let svgaFPS = 20
  let segmentQueue: (string | any)[] = []
  let segmentIndex = 0
  /** 当前是否处于自动分段模式（用于播完后从头重播） */
  let isAutoSplitMode = false

  // 运行时选项，可被 updateOptions 更新
  let currentOpts: Required<SVGAPlayerOptions> = {
    loop: 1,
    fillMode: 'forwards',
    playMode: 'forwards',
    cacheFrames: false,
    frameSkip: 1,
    useWorker: false,
    useObserver: false,
    segments: [],
    autoSplit: false,
    maxFramesPerSegment: 50,
  }

  function mergeOpts(partial: SVGAPlayerOptions) {
    currentOpts = { ...currentOpts, ...partial }
  }
  mergeOpts(opts)

  const fillMode = currentOpts.fillMode
  const playMode = currentOpts.playMode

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
      // 分片/自动分段模式：播下一段
      if (segmentQueue.length > 0 && segmentIndex < segmentQueue.length - 1) {
        segmentIndex++
        addEvent('segment')
        loadSegment(segmentQueue[segmentIndex])
      }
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

  /** 应用 Canvas 降采样（svga.lite 以 SVGA 文件坐标系绘图，缩小 canvas 不能降采样）
   *  保留此函数仅用于恢复 canvas 尺寸，实际降采样依赖 frameSkip/cacheFrames */
  function resetCanvasSize() {
    const el = typeof canvas === 'string' ? document.querySelector(canvas) : canvas
    if (!el) return
    const htmlEl = el as HTMLCanvasElement
    const origW = parseInt(htmlEl.getAttribute('width') || '375', 10)
    const origH = parseInt(htmlEl.getAttribute('height') || '375', 10)
    htmlEl.setAttribute('width', String(origW))
    htmlEl.setAttribute('height', String(origH))
    htmlEl.style.width = ''
    htmlEl.style.height = ''
  }

  /** 清理跳帧定时器 */
  function clearFrameSkipTimer() {
    if (frameSkipTimer !== null) {
      clearInterval(frameSkipTimer)
      frameSkipTimer = null
    }
  }

  /** 将完整 VideoEntity 按帧数切分为多段 */
  function splitVideoEntity(full: any, maxFrames: number): any[] {
    const total = full.frames ?? 0
    if (total <= maxFrames) return [full]
    const segments: any[] = []
    for (let start = 0; start < total; start += maxFrames) {
      const end = Math.min(start + maxFrames, total)
      const segSprites = (full.sprites || []).map((sprite: any) => ({
        ...sprite,
        frames: (sprite.frames || []).slice(start, end),
      }))
      segments.push({
        ...full,
        frames: end - start,
        sprites: segSprites,
      })
    }
    return segments
  }

  /** 加载单个片段（支持 URL 字符串或已解析的 VideoEntity） */
  async function loadSegment(item: string | any) {
    // 清理上一个片段
    try { player?.destroy() } catch { /* ignore */ }
    player = null
    downloader = null
    parser = null

    status.value = 'loading'
    error.value = ''

    const SVGA = await import('svga.lite')
    const SVGAExports: any = SVGA.default || SVGA
    const { Downloader, Parser, Player } = SVGAExports

    downloader = new Downloader()
    parser = currentOpts.useWorker
      ? new Parser()
      : new Parser({ disableWorker: true } as any)
    player = new Player(canvas as HTMLCanvasElement)

    bindEvents(player)

    try {
      let svgaData: any
      if (typeof item === 'string') {
        // URL → 下载并解析
        const fileData = await downloader.get(item)
        svgaData = await parser.do(fileData)
      } else {
        // 已解析的 VideoEntity（自动分段产生的）
        svgaData = item
      }

      totalFrames = svgaData.frames ?? 0
      svgaFPS = svgaData.FPS ?? 20

      player.set({
        loop: 1,
        fillMode,
        playMode,
        cacheFrames: currentOpts.cacheFrames,
        intersectionObserverRender: currentOpts.useObserver,
      })

      await player.mount(svgaData)
      resetCanvasSize()
      status.value = 'idle'
      addEvent('loaded')
    } catch (err: any) {
      status.value = 'error'
      error.value = err.message || '加载失败'
      addEvent('error')
      throw err
    }
  }

  async function load(url: string) {
    destroy()

    // 检查是否启用分片模式
    if (currentOpts.segments && currentOpts.segments.length > 1) {
      segmentQueue = [...currentOpts.segments]
      segmentIndex = 0
      addEvent('segments-start')
      await loadSegment(segmentQueue[0])
      return
    }

    status.value = 'loading'
    error.value = ''

    const SVGA = await import('svga.lite')
    const SVGAExports: any = SVGA.default || SVGA
    const { Downloader, Parser, Player } = SVGAExports

    downloader = new Downloader()
    parser = currentOpts.useWorker
      ? new Parser()
      : new Parser({ disableWorker: true } as any)
    player = new Player(canvas as HTMLCanvasElement)

    bindEvents(player)

    try {
      const fileData = await downloader.get(url)
      const fullData = await parser.do(fileData)

      totalFrames = (fullData as any).frames ?? 0
      svgaFPS = (fullData as any).FPS ?? 20

      // 自动分段：长动画按帧数切分，降低单次内存占用
      if (currentOpts.autoSplit && totalFrames > currentOpts.maxFramesPerSegment) {
        const segments = splitVideoEntity(fullData, currentOpts.maxFramesPerSegment)
        segmentQueue = segments
        segmentIndex = 0
        isAutoSplitMode = true
        await player.destroy()
        addEvent('auto-split')
        await loadSegment(segments[0])
        return
      }

      player.set({
        loop: currentOpts.loop,
        fillMode,
        playMode,
        cacheFrames: currentOpts.cacheFrames,
        intersectionObserverRender: currentOpts.useObserver,
      })

      await player.mount(fullData)
      resetCanvasSize()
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
    if (!player) return

    // 暂停→继续走 resume
    if (status.value === 'paused') {
      if (currentOpts.frameSkip > 1) {
        // 跳帧模式下暂停后恢复：重新走跳帧循环
        player.set({ startFrame: player.currentFrame ?? 0, endFrame: totalFrames - 1 })
        scheduleFrameSkip(player.currentFrame ?? 0)
      } else {
        player.resume()
      }
      return
    }

    // 自动分段模式：播完后从头重播
    if (isAutoSplitMode && segmentIndex >= segmentQueue.length - 1) {
      segmentIndex = 0
      await loadSegment(segmentQueue[0])
      // 加载完成后立即开始播放
      if (currentOpts.frameSkip > 1) {
        scheduleFrameSkip(0)
      } else {
        player?.start()
      }
      return
    }

    // 跳帧渲染模式
    if (currentOpts.frameSkip > 1) {
      scheduleFrameSkip(0)
    } else {
      player.start()
    }
  }

  /** 跳帧渲染循环 */
  function scheduleFrameSkip(fromFrame: number) {
    clearFrameSkipTimer()
    if (!player) return

    status.value = 'playing'
    addEvent('start')

    const step = currentOpts.frameSkip
    // 计算等效帧间隔（毫秒）
    const intervalMs = (1000 / svgaFPS) * step
    let currentFrame = fromFrame
    const maxLoop = typeof currentOpts.loop === 'number' ? currentOpts.loop : 1
    let loopCount = 0

    frameSkipTimer = setInterval(() => {
      if (!player || status.value === 'stopped' || status.value === 'idle') {
        clearFrameSkipTimer()
        return
      }

      if (status.value === 'paused') return // 暂停时不推进

      // 播完一轮
      if (currentFrame >= totalFrames) {
        loopCount++
        if (maxLoop > 0 && loopCount >= maxLoop) {
          clearFrameSkipTimer()
          status.value = 'ended'
          progress.value = 1
          addEvent('end')
          return
        }
        currentFrame = 0
        // 新一轮循环
        player.set({ startFrame: 0, endFrame: 0 })
      }

      const endFrame = Math.min(currentFrame + step, totalFrames) - 1
      player.set({ startFrame: currentFrame, endFrame })
      player.start()

      currentFrame += step
      progress.value = Math.min(currentFrame / totalFrames, 1)
    }, intervalMs)
  }

  function pause() {
    if (currentOpts.frameSkip > 1) {
      // 跳帧模式：让定时器跳过渲染
      status.value = 'paused'
      addEvent('pause')
    } else {
      player?.pause()
    }
  }

  function stop() {
    clearFrameSkipTimer()
    player?.stop()
    progress.value = 0
  }

  function destroy() {
    clearFrameSkipTimer()
    try { player?.destroy() } catch { /* ignore */ }
    try { downloader?.destroy() } catch { /* ignore */ }
    try { parser?.destroy() } catch { /* ignore */ }
    player = null
    downloader = null
    parser = null
    segmentQueue = []
    segmentIndex = 0
    isAutoSplitMode = false
    status.value = 'idle'
    progress.value = 0
  }

  function clearEvents() {
    events.value = []
  }

  function updateOptions(partial: Record<string, any>) {
    mergeOpts(partial as SVGAPlayerOptions)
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
    updateOptions,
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

  function updateOptions() {
    // VAP 暂不支持运行时更新选项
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
    updateOptions,
  }
}
