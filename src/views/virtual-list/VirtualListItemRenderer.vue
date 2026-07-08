<script setup lang="ts">
import { computed } from 'vue'
import type { VirtualListItem } from '../../composables/useVirtualListData'

const props = defineProps<{
  item: VirtualListItem
}>()

const cardData = computed(() => {
  if (props.item.type === 'image') {
    const parsed = JSON.parse(props.item.content)
    const [w, h] = parsed.aspectRatio.split(':').map(Number)
    return { ...parsed, paddingBottom: `${(h / w) * 100}%` }
  }
  if (props.item.type === 'card' || props.item.type === 'mixed') {
    return JSON.parse(props.item.content)
  }
  return null
})

function statusColor(status: string): string {
  const map: Record<string, string> = {
    '进行中': '#61afef',
    '待审核': '#e5c07b',
    '已完成': '#98c379',
    '已关闭': '#888',
  }
  return map[status] || '#888'
}
</script>

<template>
  <!-- 纯文本 -->
  <div v-if="item.type === 'text'" class="vl-item vl-text">
    <div class="vl-item-title">{{ item.title }}</div>
    <div class="vl-item-desc">{{ item.content }}</div>
  </div>

  <!-- 图片占位 -->
  <div v-if="item.type === 'image'" class="vl-item vl-image">
    <div class="vl-item-title">{{ item.title }}</div>
    <div
      class="img-placeholder"
      :style="{
        backgroundColor: cardData?.color || '#333',
        paddingBottom: cardData?.paddingBottom || '56.25%',
      }"
    >
      <span class="img-label">{{ cardData?.aspectRatio }}</span>
    </div>
    <div class="img-desc">{{ cardData?.text }}</div>
  </div>

  <!-- 卡片 -->
  <div v-if="item.type === 'card'" class="vl-item vl-card">
    <div class="vl-item-title">{{ item.title }}</div>
    <div class="card-desc">{{ cardData?.desc }}</div>
    <div class="card-meta">
      <span class="card-assignee">👤 {{ cardData?.assignee }}</span>
      <span class="card-date">📅 {{ cardData?.date }}</span>
      <span
        class="card-status"
        :style="{ color: statusColor(cardData?.status) }"
      >
        {{ cardData?.status }}
      </span>
    </div>
    <div v-if="cardData?.tags?.length" class="card-tags">
      <span
        v-for="tag in cardData.tags"
        :key="tag"
        class="tag"
      >{{ tag }}</span>
    </div>
  </div>

  <!-- 混合内容（周报风格） -->
  <div v-if="item.type === 'mixed'" class="vl-item vl-mixed">
    <div class="vl-item-title">{{ item.title }}</div>
    <div class="mixed-summary">{{ cardData?.summary }}</div>
    <div class="mixed-stats">
      <div class="progress-bar-bg">
        <div
          class="progress-bar-fill"
          :style="{ width: (cardData?.progress || 0) + '%' }"
        />
      </div>
      <span class="progress-text">{{ cardData?.progress }}% 完成</span>
    </div>
    <div class="mixed-footer">
      <span>📎 {{ cardData?.hasCharts ? '包含图表' : '无附件' }}</span>
      <span>📄 {{ cardData?.items }} 个条目</span>
    </div>
  </div>
</template>

<style scoped>
/* ======== 通用 ======== */
.vl-item {
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
}

.vl-item + .vl-item {
  /* 相邻 item 无额外间距，靠 padding+border 产生间隙 */;
}

.vl-item-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 6px;
  line-height: 1.4;
}

/* ======== 文本 ======== */
.vl-text .vl-item-desc {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.6;
  white-space: pre-wrap;
}

/* ======== 图片 ======== */
.img-placeholder {
  position: relative;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  margin: 4px 0;
}

.img-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  color: rgba(255, 255, 255, 0.5);
  letter-spacing: 2px;
}

.img-desc {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 4px;
}

/* ======== 卡片 ======== */
.card-desc {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.5;
  margin-bottom: 8px;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.card-status {
  font-weight: 600;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  background: var(--primary-dim);
  color: var(--primary);
}

/* ======== 混合（周报） ======== */
.mixed-summary {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.5;
  margin-bottom: 10px;
}

.mixed-stats {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.progress-bar-bg {
  flex: 1;
  height: 6px;
  background: var(--border);
  border-radius: 3px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: var(--primary);
  border-radius: 3px;
  transition: width 0.3s;
}

.progress-text {
  font-size: 12px;
  color: var(--primary);
  white-space: nowrap;
}

.mixed-footer {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-muted);
}
</style>
