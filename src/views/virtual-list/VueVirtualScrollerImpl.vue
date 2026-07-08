<script setup lang="ts">
/**
 * VueVirtualScrollerImpl — 基于 vue-virtual-scroller 的虚拟滚动实现
 *
 * 使用 RecycleScroller + sizeField 预估高度 + 大 buffer，
 * 避免快速滚动空白。预估高度由数据生成时计算（estimatedHeight），
 * 无需 ResizeObserver 异步测量，实现无缝滚动。
 */

import { ref } from 'vue'
import { RecycleScroller } from 'vue-virtual-scroller'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import type { VirtualListItem } from '../../composables/useVirtualListData'
import VirtualListItemRenderer from './VirtualListItemRenderer.vue'

withDefaults(defineProps<{
  items: VirtualListItem[]
  containerHeight?: number
}>(), {
  containerHeight: 600,
})

const scrollerRef = ref<any>(null)

function scrollToTop() {
  if (scrollerRef.value) {
    scrollerRef.value.scrollToPosition(0)
  }
}

defineExpose({ scrollToTop })
</script>

<template>
  <div class="vue-virtual-scroller-wrapper" :style="{ height: containerHeight + 'px' }">
    <RecycleScroller
      ref="scrollerRef"
      :items="items"
      size-field="estimatedHeight"
      :buffer="10"
      key-field="id"
      class="vs-scroller"
    >
      <template #default="{ item }">
        <div class="vs-item">
          <VirtualListItemRenderer :item="item" />
        </div>
      </template>

      <template #empty>
        <div class="vs-empty">暂无数据</div>
      </template>
    </RecycleScroller>
  </div>
</template>

<style scoped>
.vue-virtual-scroller-wrapper {
  width: 100%;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}

.vs-scroller {
  height: 100%;
}

.vs-item {
  border-bottom: 1px solid var(--border);
}

.vs-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: var(--text-muted);
  font-size: 14px;
}
</style>
