<script setup lang="ts">
/**
 * CustomVirtualScroll — 自实现虚拟滚动组件
 *
 * 支持不定高列表项（通过 ResizeObserver 测量实际高度）
 *
 * 核心算法：
 * 1. 维护 positions 数组记录每个 item 的 top/height/bottom
 * 2. 初始默认高度 defaultHeight，实测后更新
 * 3. 滚动时二分查找定位可见范围
 * 4. translateY 定位可见元素
 */

import { ref, computed, watch, onBeforeUnmount } from 'vue'
import type { VirtualListItem } from '../../composables/useVirtualListData'
import VirtualListItemRenderer from './VirtualListItemRenderer.vue'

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

const emit = defineEmits<{
  (e: 'scroll-info', info: { visibleStart: number; visibleEnd: number; total: number }): void
}>()

// ======== 位置管理 ========

interface Position {
  top: number
  height: number
  bottom: number
}

const positions = ref<Position[]>([])
const totalHeight = ref(0)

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

// 监听 items 变化重建位置
watch(() => props.items.length, () => {
  initPositions()
}, { immediate: true })

// ======== 实测高度管理 ========

/** 记录已实测的 item 高度，避免重复重建 */
const measuredHeights = new Map<number, number>()
/** ResizeObserver 实例缓存，用于清理 */
const observerMap = new Map<number, ResizeObserver>()
/** 标记是否需要重建 positions */
let dirty = false
/** 调度一次重建 */
function scheduleRebuild() {
  if (dirty) return
  dirty = true
  requestAnimationFrame(() => {
    rebuildPositions()
    dirty = false
  })
}

function rebuildPositions() {
  const count = props.items.length
  const arr: Position[] = []
  let top = 0
  for (let i = 0; i < count; i++) {
    const h = measuredHeights.get(i) ?? props.defaultHeight
    arr.push({ top, height: h, bottom: top + h })
    top += h
  }
  positions.value = arr
  totalHeight.value = top
}

// ======== 测量回调 ========

function onItemMounted(el: Element, index: number) {
  if (observerMap.has(index)) return

  const observer = new ResizeObserver((entries) => {
    const entry = entries[0]
    if (!entry) return
    const actualHeight = entry.contentRect.height
    if (actualHeight <= 0) return
    const prev = measuredHeights.get(index)
    if (prev === actualHeight) return
    measuredHeights.set(index, actualHeight)
    scheduleRebuild()
  })

  observer.observe(el)
  observerMap.set(index, observer)
}

function onItemUnmounted(index: number) {
  const obs = observerMap.get(index)
  if (obs) {
    obs.disconnect()
    observerMap.delete(index)
  }
}

function handleItemRef(el: Element | null, index: number) {
  if (el) {
    onItemMounted(el, index)
  } else {
    onItemUnmounted(index)
  }
}

onBeforeUnmount(() => {
  for (const obs of observerMap.values()) {
    obs.disconnect()
  }
  observerMap.clear()
})

// ======== 二分查找 ========

function findStartIndex(scrollTop: number): number {
  const arr = positions.value
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (arr[mid].bottom <= scrollTop) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }
  return lo
}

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

// ======== 滚动管理 ========

const scrollTop = ref(0)
const containerRef = ref<HTMLElement | null>(null)
const visibleStartIndex = ref(0)
const visibleEndIndex = ref(-1)
const visibleCount = ref(0)

function onScroll() {
  if (!containerRef.value) return
  scrollTop.value = containerRef.value.scrollTop
}

const visibleItems = computed(() => {
  const arr = positions.value
  if (!arr.length) return []

  const st = scrollTop.value
  const ch = props.containerHeight
  const sb = st + ch
  const totalLen = props.items.length

  const startRaw = findStartIndex(st)
  const endRaw = Math.min(totalLen - 1, findEndIndex(sb))

  const start = Math.max(0, startRaw - props.buffer)
  const end = Math.min(totalLen - 1, endRaw + props.buffer)

  visibleStartIndex.value = start
  visibleEndIndex.value = end
  visibleCount.value = end - start + 1

  const result: Array<{ item: VirtualListItem; index: number }> = []
  for (let i = start; i <= end; i++) {
    result.push({ item: props.items[i], index: i })
  }
  return result
})

const offsetY = computed(() => {
  if (!visibleItems.value.length) return 0
  const firstIndex = visibleItems.value[0].index
  return positions.value[firstIndex]?.top ?? 0
})

function scrollToTop() {
  if (containerRef.value) {
    containerRef.value.scrollTop = 0
  }
}

// 滚动信息变化时通知父组件
watch([visibleStartIndex, visibleEndIndex], ([start, end]) => {
  emit('scroll-info', {
    visibleStart: start,
    visibleEnd: end,
    total: props.items.length,
  })
})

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
