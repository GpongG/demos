import { ref, readonly } from 'vue'
import { post } from '../utils/http'

export interface LotteryRecord {
  id: number
  prize: string
  time: Date
}

const PRIZES = ['🎁 一等奖', '🎉 二等奖', '🌟 三等奖', '🎈 四等奖', '💫 五等奖', '🍀 幸运奖', '👑 特等奖', '💎 钻石奖']
const COLORS = ['#e06c75', '#e5c07b', '#42b883', '#61afef', '#c678dd', '#56b6c2', '#f97583', '#79b8ff']
const SEGMENTS = PRIZES.length
const ARC = (2 * Math.PI) / SEGMENTS

export function useWheel2D() {
  // ── Reactive state ──
  const spinning = ref(false)
  const waitingForServer = ref(false)
  const result = ref<string | null>(null)
  const prizeIndex = ref(-1)
  const history = ref<LotteryRecord[]>([])
  const playCount = ref(0)
  const serverDelay = ref(2000) // ms, configurable via slider

  // ── Internal state ──
  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let animId: number | null = null
  let currentAngle = 0          // current rotation angle (radians)
  let phase: 'idle' | 'spinning' | 'stopping' | 'stopped' = 'idle'

  // Spinning phase state
  let spinStartTime = 0
  let spinAccelDuration = 400     // ms to reach max speed
  let maxSpinSpeed = 10           // rad/s
  let lastTimestamp = 0

  // Stopping phase state
  let stopStartAngle = 0
  let stopTargetAngle = 0
  let stopStartTime = 0
  let stopDuration = 0

  // ── Canvas drawing ──
  function getSize() {
    if (!canvas) return 0
    // Use the scene panel's width (CSS grid 1fr) to determine square canvas size
    const wrapper = canvas.parentElement
    const panel = wrapper?.parentElement
    const panelWidth = panel?.clientWidth ?? wrapper?.clientWidth ?? 400
    const size = Math.min(panelWidth, 600)
    return Math.max(size, 300)
  }

  function resizeCanvas() {
    if (!canvas) return
    const size = getSize()
    const dpr = Math.min(window.devicePixelRatio, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    canvas.style.width = `${size}px`
    canvas.style.height = `${size}px`
    ctx = canvas.getContext('2d')!
    ctx.scale(dpr, dpr)
  }

  function drawWheel(angle: number) {
    if (!ctx || !canvas) return
    const size = getSize()
    const cx = size / 2
    const cy = size / 2
    const radius = size * 0.4
    const ctx2d = ctx

    ctx2d.clearRect(0, 0, size, size)

    // ── Draw segments ──
    for (let i = 0; i < SEGMENTS; i++) {
      const startA = i * ARC + angle
      const endA = (i + 1) * ARC + angle

      ctx2d.beginPath()
      ctx2d.moveTo(cx, cy)
      ctx2d.arc(cx, cy, radius, startA, endA)
      ctx2d.closePath()
      ctx2d.fillStyle = COLORS[i]
      ctx2d.fill()

      // Segment border
      ctx2d.strokeStyle = 'rgba(0,0,0,0.15)'
      ctx2d.lineWidth = 1
      ctx2d.stroke()
    }

    // ── Divider lines ──
    for (let i = 0; i < SEGMENTS; i++) {
      const a = i * ARC + angle
      ctx2d.beginPath()
      ctx2d.moveTo(cx, cy)
      ctx2d.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius)
      ctx2d.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx2d.lineWidth = 2
      ctx2d.stroke()
    }

    // ── Text labels ──
    ctx2d.save()
    for (let i = 0; i < SEGMENTS; i++) {
      const midA = (i + 0.5) * ARC + angle
      const labelR = radius * 0.62
      const lx = cx + Math.cos(midA) * labelR
      const ly = cy + Math.sin(midA) * labelR

      ctx2d.save()
      ctx2d.translate(lx, ly)
      ctx2d.rotate(midA + Math.PI / 2)
      ctx2d.shadowColor = 'rgba(0,0,0,0.5)'
      ctx2d.shadowBlur = 3
      ctx2d.fillStyle = '#ffffff'
      ctx2d.font = `bold ${Math.round(radius * 0.11)}px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif`
      ctx2d.textAlign = 'center'
      ctx2d.textBaseline = 'middle'
      ctx2d.fillText(PRIZES[i], 0, 0)
      ctx2d.restore()
    }
    ctx2d.restore()

    // ── Outer ring ──
    ctx2d.beginPath()
    ctx2d.arc(cx, cy, radius + 4, 0, 2 * Math.PI)
    ctx2d.strokeStyle = '#ffffff'
    ctx2d.lineWidth = 4
    ctx2d.stroke()

    // ── Decorative dots on outer ring ──
    const dotCount = SEGMENTS * 3
    for (let i = 0; i < dotCount; i++) {
      const a = (i / dotCount) * 2 * Math.PI
      const dx = cx + Math.cos(a) * (radius + 4)
      const dy = cy + Math.sin(a) * (radius + 4)
      ctx2d.beginPath()
      ctx2d.arc(dx, dy, 2.5, 0, 2 * Math.PI)
      ctx2d.fillStyle = i % 2 === 0 ? '#ffffff' : COLORS[i % COLORS.length]
      ctx2d.fill()
    }

    // ── Inner ring ──
    ctx2d.beginPath()
    ctx2d.arc(cx, cy, radius * 0.15, 0, 2 * Math.PI)
    ctx2d.fillStyle = '#ffffff'
    ctx2d.fill()
    ctx2d.strokeStyle = 'rgba(0,0,0,0.1)'
    ctx2d.lineWidth = 2
    ctx2d.stroke()
  }

  function drawPointer(size: number) {
    if (!ctx || !canvas) return
    const cx = size / 2
    const topY = 0
    const ctx2d = ctx

    // Pointer triangle pointing down toward center
    ctx2d.save()
    ctx2d.shadowColor = 'rgba(0,0,0,0.4)'
    ctx2d.shadowBlur = 6
    ctx2d.beginPath()
    ctx2d.moveTo(cx, topY + 8)
    ctx2d.lineTo(cx - 14, topY + 36)
    ctx2d.lineTo(cx + 14, topY + 36)
    ctx2d.closePath()
    ctx2d.fillStyle = '#e06c75'
    ctx2d.fill()

    // White accent dot at tip
    ctx2d.shadowBlur = 0
    ctx2d.beginPath()
    ctx2d.arc(cx, topY + 12, 4, 0, 2 * Math.PI)
    ctx2d.fillStyle = '#ffffff'
    ctx2d.fill()
    ctx2d.restore()
  }

  function drawWaitIndicator(size: number) {
    if (!ctx || !canvas) return
    const cx = size / 2
    const cy = size / 2
    const ctx2d = ctx

    // Pulsing ring while waiting for server
    const pulse = Math.sin(Date.now() / 300) * 0.3 + 0.7
    ctx2d.save()
    ctx2d.beginPath()
    ctx2d.arc(cx, cy, size * 0.42, 0, 2 * Math.PI)
    ctx2d.strokeStyle = `rgba(66, 184, 131, ${pulse * 0.3})`
    ctx2d.lineWidth = 6
    ctx2d.stroke()
    ctx2d.restore()
  }

  function render(timestamp: number) {
    if (!lastTimestamp) lastTimestamp = timestamp
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05) // cap dt
    lastTimestamp = timestamp
    const size = getSize()
    if (size <= 0) { animId = requestAnimationFrame(render); return }

    if (phase === 'spinning') {
      const elapsed = Date.now() - spinStartTime

      if (elapsed < spinAccelDuration) {
        // Acceleration phase: smooth ease-out from 0 to maxSpeed
        const t = elapsed / spinAccelDuration
        const eased = 1 - Math.pow(1 - t, 3)
        const speed = maxSpinSpeed * eased
        currentAngle += speed * dt
      } else {
        // Constant speed while waiting for server
        currentAngle += maxSpinSpeed * dt
      }

      // Normalize angle to prevent floating point drift
      currentAngle %= 2 * Math.PI
    }

    if (phase === 'stopping') {
      const elapsed = Date.now() - stopStartTime
      const progress = Math.min(elapsed / stopDuration, 1)
      const eased = 1 - Math.pow(1 - progress, 3) // cubic ease-out

      currentAngle = stopStartAngle + (stopTargetAngle - stopStartAngle) * eased

      if (progress >= 1) {
        currentAngle = stopTargetAngle
        phase = 'stopped'
        spinning.value = false
        waitingForServer.value = false
        playCount.value++
        history.value.unshift({
          id: Date.now(),
          prize: PRIZES[prizeIndex.value],
          time: new Date(),
        })
      }
    }

    // ── Draw ──
    drawWheel(currentAngle)
    drawPointer(size)

    if (waitingForServer.value) {
      drawWaitIndicator(size)
    }

    animId = requestAnimationFrame(render)
  }

  // ── Public API ──

  function init(el: HTMLCanvasElement) {
    canvas = el
    resizeCanvas()
    phase = 'idle'
    currentAngle = 0
    lastTimestamp = 0
    render(0)

    const onResize = () => {
      resizeCanvas()
      lastTimestamp = 0
    }
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
    }
  }

  async function spin() {
    if (phase === 'spinning' || phase === 'stopping') return

    // Start spinning immediately
    phase = 'spinning'
    spinning.value = true
    waitingForServer.value = true
    prizeIndex.value = -1
    result.value = null
    spinStartTime = Date.now()
    lastTimestamp = 0

    try {
      // Call server API
      interface SpinResponse {
        code: number
        message: string
        data: { prizeIndex: number }
      }
      const res = await post<SpinResponse>('/lottery/spin', {
        delay: serverDelay.value,
      })

      const winner = res.data.prizeIndex
      prizeIndex.value = winner
      result.value = PRIZES[winner]
      waitingForServer.value = false

      // Calculate target angle
      const randOffset = (Math.random() - 0.5) * ARC * 0.8 // random position within segment (80% width)
      const targetLocalAngle = (winner + 0.5) * ARC + randOffset

      // θ_target such that pointer (at -π/2) aligns with targetLocalAngle on the wheel
      // pointer at -π/2, segment center at targetLocalAngle + θ_target
      // Need: targetLocalAngle + θ_target ≡ -π/2 (mod 2π)
      // So: θ_target ≡ -π/2 - targetLocalAngle (mod 2π)
      const rawTarget = -Math.PI / 2 - targetLocalAngle
      let normalizedTarget = ((rawTarget % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)

      // We need total rotation to be forward (positive) from currentAngle
      const extraSpins = (5 + Math.floor(Math.random() * 4)) * 2 * Math.PI
      let totalTarget = normalizedTarget + extraSpins

      // Ensure totalTarget > currentAngle (must spin forward)
      // Account for the current angle's modulo position
      const currentMod = ((currentAngle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
      let delta = normalizedTarget - currentMod
      if (delta <= 0) delta += 2 * Math.PI
      // Add a tiny extra to avoid landing exactly at boundary
      delta += 0.01
      delta += extraSpins

      stopStartAngle = currentAngle
      stopTargetAngle = currentAngle + delta
      stopDuration = 2500 + Math.random() * 1500 // 2.5-4 seconds
      stopStartTime = Date.now()
      phase = 'stopping'

    } catch {
      // Server error — fallback to local random
      waitingForServer.value = false
      const winner = Math.floor(Math.random() * SEGMENTS)
      prizeIndex.value = winner
      result.value = PRIZES[winner]

      const randOffset = (Math.random() - 0.5) * ARC * 0.8
      const targetLocalAngle = (winner + 0.5) * ARC + randOffset
      const rawTarget = -Math.PI / 2 - targetLocalAngle
      let normalizedTarget = ((rawTarget % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
      const extraSpins = (5 + Math.floor(Math.random() * 4)) * 2 * Math.PI
      const currentMod = ((currentAngle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
      let delta = normalizedTarget - currentMod
      if (delta <= 0) delta += 2 * Math.PI
      delta += 0.01
      delta += extraSpins

      stopStartAngle = currentAngle
      stopTargetAngle = currentAngle + delta
      stopDuration = 2500 + Math.random() * 1500
      stopStartTime = Date.now()
      phase = 'stopping'
    }
  }

  function reset() {
    result.value = null
    prizeIndex.value = -1
    phase = 'idle'
  }

  function dispose() {
    if (animId !== null) {
      cancelAnimationFrame(animId)
      animId = null
    }
    canvas = null
    ctx = null
  }

  return {
    spinning: readonly(spinning),
    waitingForServer: readonly(waitingForServer),
    result: readonly(result),
    prizeIndex: readonly(prizeIndex),
    history: readonly(history),
    playCount: readonly(playCount),
    serverDelay,
    init,
    spin,
    reset,
    dispose,
  }
}
