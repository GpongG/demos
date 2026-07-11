<script setup lang="ts">
/**
 * CustomVirtualScroll — 自实现虚拟滚动组件
 *
 * ## 设计思路
 *
 * 虚拟滚动的核心思想：数据总量（如 10000 条）的 DOM 不可能全部渲染，
 * 只渲染用户可见区域附近的少量 DOM，通过模拟滚动条高度来欺骗浏览器。
 *
 * ## 核心算法（三步走）
 *
 * 1. 位置缓存（positions[]）：
 *    为每条数据记录 { top, height, bottom }，组成一个有序数组。
 *    初始所有 item 采用默认高度（100px），实际渲染后用 ResizeObserver 测量替换。
 *
 * 2. 二分查找（O(log n)）：
 *    每次滚动时，在 positions 数组中二分查找 scrollTop 对应的起始/结束索引，
 *    确定"哪些 item 在当前可见区域内"。
 *
 * 3. 渲染控制：
 *    只渲染 [start - buffer, end + buffer] 范围内的 item，
 *    用 translateY 将它们定位到正确位置，用幽灵元素撑开滚动条总高度。
 *
 * ## 不定高处理
 *
 * 不定高是不定高虚拟滚动的最大难点，因为不知道每个 item 多高就没法计算 scrollTop
 * 对应的位置。解决方案：
 *   - 先用默认高度估算初始 positions
 *   - item 挂载后用 ResizeObserver 测量实际 DOM 高度
 *   - 测量后重建 positions，后续滚动基于真实高度
 *   - requestAnimationFrame 批量重建，避免同一帧多次触发
 */

import { ref, computed, watch, onBeforeUnmount } from 'vue'
import type { VirtualListItem } from '../../composables/useVirtualListData'
import VirtualListItemRenderer from './VirtualListItemRenderer.vue'

// ---- Props 定义 ----
// items: 全量数据（可能 10000+ 条）
// containerHeight: 可见视口高度
// buffer: 可见区域上下额外渲染多少条，防止快速滚动白屏
// defaultHeight: 初始预估高度，实际渲染后会被 ResizeObserver 更新覆盖
const props = withDefaults(defineProps<{
  items: VirtualListItem[]
  containerHeight?: number
  buffer?: number
  defaultHeight?: number
}>(), {
  containerHeight: 600,
  buffer: 5,
  defaultHeight: 100,
})

// 向父组件（Demo.vue）上报当前可见范围，用于状态栏展示和滚动日志
const emit = defineEmits<{
  (e: 'scroll-info', info: { visibleStart: number; visibleEnd: number; total: number }): void
}>()

// ================================================================
//  第一步：位置管理（positions 数组）
//  这是整个虚拟滚动的"坐标系"——知道每个 item 在滚动条上的起止位置
// ================================================================

/** 单个 item 在滚动条上的位置信息 */
interface Position {
  top: number      // item 顶部距滚动条顶部的距离
  height: number   // item 的实际高度（初始为默认值，实测后更新）
  bottom: number   // item 底部距滚动条顶部的距离 = top + height
}

/** positions 数组：按 index 顺序存储，下标即 item 的 index */
const positions = ref<Position[]>([])

/** 所有 item 的总高度，即幽灵元素的高度 = 滚动条的总滚动范围 */
const totalHeight = ref(0)

/**
 * 初始化 positions 数组
 * 此时还不知道每个 item 的实际高度，全部设为 defaultHeight（100px）
 * 后续 ResizeObserver 测量后会逐条替换为真实高度
 */
function initPositions() {
  const count = props.items.length
  const arr: Position[] = []
  let top = 0
  for (let i = 0; i < count; i++) {
    const h = props.defaultHeight
    arr.push({ top, height: h, bottom: top + h })
    top += h
  }
  positions.value = arr
  totalHeight.value = top
}

// items 数量变化时（如切换数据量级 1K/5K/10K），重新初始化 positions
watch(() => props.items.length, () => {
  initPositions()
}, { immediate: true })

// ================================================================
//  第二步：实测高度管理（ResizeObserver）
//  每个 item 渲染后，通过 ResizeObserver 获取其真实 DOM 高度，
//  替换 positions 中的默认值，并级联更新后面所有 item 的位置
// ================================================================

/** 实测高度缓存：key = item index, value = 实际 DOM 高度（px） */
const measuredHeights = new Map<number, number>()

/** ResizeObserver 实例缓存：用于在 item 卸载或组件销毁时 disconnect 清理 */
const observerMap = new Map<number, ResizeObserver>()

/** dirty 标志：是否已有待执行的重建任务，防止同一帧内重复调度 */
let dirty = false

/**
 * 调度一次位置重建（防抖）
 * 由于 ResizeObserver 回调是异步的，同一帧内可能有多个 item 同时触发，
 * 用 dirty 标志 + requestAnimationFrame 保证只重建一次。
 * 对比：不用防抖的话，初始 10 个 item 挂载会触发 10 次 rebuildPositions()，
 * 每次遍历 10000 条数据重建 positions，浪费性能。
 */
function scheduleRebuild() {
  if (dirty) return
  dirty = true
  requestAnimationFrame(() => {
    rebuildPositions()
    dirty = false
  })
}

/**
 * 重建 positions 数组
 * 遍历所有 item，用实测高度（如有）替换默认高度，重新计算 top/bottom。
 * 时间复杂度 O(n)，n = items.length（如 10000 条）。
 * 实测：10000 条数据的简单遍历耗时 < 1ms，可以接受。
 */
function rebuildPositions() {
  const count = props.items.length
  const arr: Position[] = []
  let top = 0
  for (let i = 0; i < count; i++) {
    // 优先用实测高度，没有则用默认值
    const h = measuredHeights.get(i) ?? props.defaultHeight
    arr.push({ top, height: h, bottom: top + h })
    top += h
  }
  positions.value = arr
  totalHeight.value = top
}

// ================================================================
//  第三步：测量回调（item 挂载/卸载时的生命周期管理）
//  通过 Vue 的函数 ref 在 item 挂载时 attach ResizeObserver，
//  在 item 卸载或滚动范围变化时 disconnect 清理
// ================================================================

/**
 * item 挂载时的处理
 * 创建一个 ResizeObserver 监听该 item 的 DOM 尺寸变化，
 * 一旦检测到高度变化，更新 measuredHeights 并调度 positions 重建。
 */
function onItemMounted(el: Element, index: number) {
  // 如果该 index 已有 observer，说明已挂载过，跳过
  if (observerMap.has(index)) return

  const observer = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry) return

    const actualHeight = entry.contentRect.height
    // height 为 0 说明元素尚未布局完成，忽略
    if (actualHeight <= 0) return

    // 高度未变化则跳过，避免无效重建
    const prev = measuredHeights.get(index)
    if (prev === actualHeight) return

    // 更新缓存并调度重建
    measuredHeights.set(index, actualHeight)
    scheduleRebuild()
  })

  observer.observe(el)
  observerMap.set(index, observer)
}

/**
 * item 卸载时的清理
 * 当 item 移出可见范围时，Vue 会销毁该 DOM 并调用函数 ref（el=null），
 * 此时需要 disconnect 对应的 ResizeObserver 防止内存泄漏。
 */
function onItemUnmounted(index: number) {
  const obs = observerMap.get(index)
  if (obs) {
    obs.disconnect()
    observerMap.delete(index)
  }
}

/**
 * Vue 函数 ref 的统一入口
 * ref 回调在挂载时传入 DOM 元素，卸载时传入 null。
 * 这是 Vue 3 中监听元素生命周期的最佳实践（替代 vue2 的 $refs + nextTick）。
 *
 * 注意：:ref 的类型是 (el: Element | ComponentPublicInstance | null) => void，
 * 这里使用 (el: any) 绕过类型限制，在函数内部再转为 Element | null。
 */
function handleItemRef(el: Element | null, index: number) {
  if (el) {
    onItemMounted(el, index)
  } else {
    onItemUnmounted(index)
  }
}

/**
 * 组件销毁时的全局清理
 * 确保所有 ResizeObserver 被 disconnect，防止跨组件的内存泄漏。
 */
onBeforeUnmount(() => {
  for (const obs of observerMap.values()) {
    obs.disconnect()
  }
  observerMap.clear()
})

// ================================================================
//  第四步：二分查找（快速定位可见范围）
//  在 positions 有序数组中，用二分查找 O(log n) 找到 scrollTop
//  对应的 start/end 索引，比线性查找 O(n) 快得多
// ================================================================

/**
 * 二分查找第一个可见 item 的 index
 * 条件：positions[mid].bottom > scrollTop
 * 即：item 的底部还没有滚出视口顶部
 *
 * 标准二分查找模板（左闭右开），返回第一个满足条件的索引。
 * 如果所有 item 都在 scrollTop 之上，返回 positions.length（表示没有可见 item）。
 *
 * 举例：scrollTop = 500，positions = [{top:0, bottom:100}, {top:100, bottom:250}, ...]
 * 第 5 个 item（index=4）的 top=480, bottom=580 → bottom(580) > 500 → 命中
 */
function findStartIndex(scrollTop: number): number {
  const arr = positions.value
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1  // 等价于 Math.floor((lo + hi) / 2)
    if (arr[mid].bottom <= scrollTop) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  return lo
}

/**
 * 二分查找最后一个可见 item 的 index
 * 条件：positions[mid].top < scrollBottom
 * 即：item 的顶部还没有超出视口底部
 *
 * 返回最后一个满足条件的索引。如果没有任何 item 在视口内，返回 -1。
 *
 * 举例：scrollBottom = 1100（scrollTop=500, containerHeight=600），
 * 第 11 个 item（index=10）的 top=1050, bottom=1180 → top(1050) < 1100 → 命中
 * 第 12 个 item（index=11）的 top=1180 → top(1180) >= 1100 → 未命中
 * → 返回 10
 */
function findEndIndex(scrollBottom: number): number {
  const arr = positions.value
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (arr[mid].top < scrollBottom) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  return lo - 1
}

// ================================================================
//  第五步：滚动管理与可见渲染
//  将前面所有逻辑串联起来：滚动 → 二分查找 → 渲染可见 item
// ================================================================

/** 当前滚动位置 */
const scrollTop = ref(0)

/** 滚动容器的 DOM 引用 */
const containerRef = ref<HTMLElement | null>(null)

/** 可见范围的起始/结束 index（含 buffer） */
const visibleStartIndex = ref(0)
const visibleEndIndex = ref(-1)

/** 当前渲染的 item 总数（含 buffer） */
const visibleCount = ref(0)

/** scroll 事件处理函数 */
function onScroll() {
  if (!containerRef.value) return
  scrollTop.value = containerRef.value.scrollTop
}

/**
 * 可见 item 的计算逻辑（核心渲染逻辑）
 *
 * 执行流程：
 * 1. 读取 scrollTop 和 containerHeight
 * 2. 二分查找原始可见范围 [startRaw, endRaw]
 * 3. 上下各扩展 buffer 条，得到最终范围 [start, end]
 * 4. 从 items 中取出对应数据，返回带 index 的数组供渲染
 *
 * 为什么需要 buffer？
 * 因为 scroll 事件是离散触发的，如果用户快速滚动，
 * 下一个事件触发前新区域的 item 可能还没渲染出来，
 * 造成白屏。buffer 多渲染几行，作为"缓冲垫"。
 */
const visibleItems = computed(() => {
  const arr = positions.value
  if (!arr.length) return []

  // 当前滚动底部位置
  const st = scrollTop.value
  const ch = props.containerHeight
  const sb = st + ch
  const totalLen = props.items.length

  // 二分查找裸的可见范围（不含 buffer）
  const startRaw = findStartIndex(st)
  const endRaw = Math.min(totalLen - 1, findEndIndex(sb))

  // 加上 buffer，防止快速滚动白屏
  const start = Math.max(0, startRaw - props.buffer)
  const end = Math.min(totalLen - 1, endRaw + props.buffer)

  // 更新暴露给父组件的可见范围信息
  visibleStartIndex.value = start
  visibleEndIndex.value = end
  visibleCount.value = end - start + 1

  // 构建渲染数据
  const result: Array<{ item: VirtualListItem; index: number }> = []
  for (let i = start; i <= end; i++) {
    result.push({ item: props.items[i], index: i })
  }
  return result
})

/**
 * translateY 偏移量
 * 第一个可见 item 的 top 值，即 positions[start].top。
 * 因为幽灵元素已经占满了总高度，可见内容必须向下偏移到正确位置，
 * 否则会贴在滚动容器顶部。
 *
 * 示意图：
 * ┌──────────────────┐  ← 滚动容器顶部 (scrollTop = 0)
 * │  幽灵区域（已滚出）  │
 * │  top = 0 ~ 479     │
 * ├──────────────────┤  ← translateY(480) 将可见内容推到此处
 * │  可见内容           │
 * │  start item top=480│
 * └──────────────────┘
 */
const offsetY = computed(() => {
  if (!visibleItems.value.length) return 0
  const firstIndex = visibleItems.value[0].index
  return positions.value[firstIndex]?.top ?? 0
})

/** 回到顶部 */
function scrollToTop() {
  if (containerRef.value) {
    containerRef.value.scrollTop = 0
  }
}

// 可见范围变化时通知父组件（用于 Demo.vue 的状态栏和滚动日志）
watch([visibleStartIndex, visibleEndIndex], ([start, end]) => {
  emit('scroll-info', {
    visibleStart: start,
    visibleEnd: end,
    total: props.items.length,
  })
})

// 暴露给父组件的方法
defineExpose({ scrollToTop })
</script>

<template>
  <div class="custom-virtual-scroll">
    <div
      ref="containerRef"
      class="vs-viewport"
      :style="{ height: containerHeight + 'px' }"
      @scroll="onScroll"
    >
      <!-- 幽灵元素撑开滚动条 -->
      <div class="vs-phantom" :style="{ height: totalHeight + 'px' }" />

      <!-- 可见内容 -->
      <div class="vs-content" :style="{ transform: 'translateY(' + offsetY + 'px)' }">
        <div
          v-for="({ item, index }) in visibleItems"
          :key="item.id"
          :ref="(el: any) => handleItemRef(el as Element | null, index)"
          class="vs-item"
        >
          <VirtualListItemRenderer :item="item" />
        </div>
      </div>

      <div v-if="!props.items.length" class="vs-empty">
        暂无数据
      </div>
    </div>
  </div>
</template>

<style scoped>
.custom-virtual-scroll {
  width: 100%;
}

.vs-viewport {
  overflow-y: auto;
  overflow-x: hidden;
  position: relative;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  will-change: scroll-position;
}

.vs-phantom {
  pointer-events: none;
}

.vs-content {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  will-change: transform;
}

.vs-item {
  /* 每个 item 自然高度由其内容决定 */;
}

.vs-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: var(--text-muted);
  font-size: 14px;
}

/* 滚动条样式 */
.vs-viewport::-webkit-scrollbar {
  width: 6px;
}

.vs-viewport::-webkit-scrollbar-track {
  background: transparent;
}

.vs-viewport::-webkit-scrollbar-thumb {
  background: var(--border);
  border-radius: 3px;
}

.vs-viewport::-webkit-scrollbar-thumb:hover {
  background: var(--text-muted);
}
</style>
