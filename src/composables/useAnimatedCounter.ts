import { ref, type Ref } from 'vue'

/**
 * RAF 驱动的数字滚动动画
 * @param target  目标数值（可为响应式 ref）
 * @param duration 动画时长（ms），默认 1500ms
 * @returns { value, isAnimating, start, reset }
 *
 * 使用示例:
 *   const counter = useAnimatedCounter(1000, 2000)
 *   counter.start() // 数字从 0 滚动到 1000
 */
export function useAnimatedCounter(target: number | Ref<number>, duration = 1500) {
  const value = ref(0)
  const isAnimating = ref(false)

  let rafId: number | null = null
  let startTime = 0
  let startValue = 0

  function getTarget(): number {
    return typeof target === 'number' ? target : target.value
  }

  function animate(timestamp: number) {
    if (!startTime) startTime = timestamp

    const elapsed = timestamp - startTime
    const progress = Math.min(1, elapsed / duration)
    // cubic ease-out: 1 - (1 - t)³
    const eased = 1 - Math.pow(1 - progress, 3)
    const currentTarget = getTarget()

    value.value = Math.round(startValue + (currentTarget - startValue) * eased)

    if (progress < 1) {
      rafId = requestAnimationFrame(animate)
    } else {
      value.value = currentTarget
      isAnimating.value = false
    }
  }

  function start() {
    if (isAnimating.value) return
    isAnimating.value = true
    startValue = value.value
    startTime = 0
    rafId = requestAnimationFrame(animate)
  }

  function reset() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
    value.value = 0
    isAnimating.value = false
  }

  return { value, isAnimating, start, reset }
}
