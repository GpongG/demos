<script setup lang="ts">
import { computed } from 'vue'
import type { Region, Attraction } from './types'
import { TAIWAN_OVERVIEW } from './data'
import { CATEGORIES, CATEGORY_ICONS } from './constants'

const props = defineProps<{
  regions: Region[]
  attractions: Attraction[]
  selectedRegion: Region | null
  selectedAttraction: Attraction | null
}>()

const emit = defineEmits<{
  selectAttraction: [attraction: Attraction]
  clearSelection: []
}>()

/** 当前显示内容 */
const displayContent = computed(() => {
  if (props.selectedAttraction) {
    return { type: 'attraction' as const, data: props.selectedAttraction }
  }
  if (props.selectedRegion) {
    return { type: 'region' as const, data: props.selectedRegion }
  }
  return { type: 'overview' as const, data: null }
})

/** 选中区域的景点列表 */
const regionAttractions = computed(() => {
  if (!props.selectedRegion) return []
  return props.attractions.filter((a) => a.regionId === props.selectedRegion!.id)
})

/** 获取区域对象 */
function findRegion(id: string): Region | undefined {
  return props.regions.find((r) => r.id === id)
}

/** 获取分类图标 */
function getCategoryIcon(category: string): string {
  return CATEGORY_ICONS[category] || '📍'
}

/** 获取分类标签 */
function getCategoryLabel(category: string): string {
  const cat = CATEGORIES.find((c) => c.id === category)
  return cat?.label || category
}
</script>

<template>
  <div class="info-panel">
    <!-- ============ 台湾概况 ============ -->
    <template v-if="displayContent.type === 'overview'">
      <div class="panel-header">
        <div class="header-icon">🗺️</div>
        <h2 class="header-title">{{ TAIWAN_OVERVIEW.name }}</h2>
      </div>

      <p class="panel-desc">{{ TAIWAN_OVERVIEW.shortDesc }}</p>

      <div class="stats-grid">
        <div
          v-for="stat in TAIWAN_OVERVIEW.stats"
          :key="stat.label"
          class="stat-item"
        >
          <span class="stat-label">{{ stat.label }}</span>
          <span class="stat-value">{{ stat.value }}</span>
        </div>
      </div>

      <div class="section-title">✨ 精彩亮点</div>
      <div class="highlights-grid">
        <div
          v-for="h in TAIWAN_OVERVIEW.highlights"
          :key="h"
          class="highlight-chip"
        >
          {{ h }}
        </div>
      </div>

      <div class="panel-hint">
        <span class="hint-icon">👆</span>
        <span class="hint-text">点击地图上的区域或景点标记查看详情</span>
      </div>
    </template>

    <!-- ============ 区域详情 ============ -->
    <template v-else-if="displayContent.type === 'region'">
      <div class="panel-header">
        <button class="back-btn" @click="emit('clearSelection')">
          ← 返回
        </button>
        <div
          class="region-color-dot"
          :style="{ background: displayContent.data.color }"
        />
        <h2 class="header-title">{{ displayContent.data.name }}</h2>
      </div>

      <p class="panel-desc">{{ displayContent.data.description }}</p>

      <div class="section-title">📍 热门景点</div>
      <div class="attraction-list">
        <div
          v-for="att in regionAttractions"
          :key="att.id"
          class="attraction-item"
          @click="emit('selectAttraction', att)"
        >
          <span class="attraction-icon">{{ getCategoryIcon(att.category) }}</span>
          <div class="attraction-info">
            <span class="attraction-name">{{ att.name }}</span>
            <span class="attraction-cat">{{ getCategoryLabel(att.category) }}</span>
          </div>
        </div>
      </div>

      <!-- 如果没有景点数据（通过其他方式展示） -->
      <div class="section-title">🗺️ 位置示意</div>
      <div class="region-coords">
        地图上的 {{ displayContent.data.shortName }} 区域已高亮显示
      </div>
    </template>

    <!-- ============ 景点详情 ============ -->
    <template v-else-if="displayContent.type === 'attraction'">
      <div class="panel-header">
        <button class="back-btn" @click="emit('clearSelection')">
          ← 返回
        </button>
        <span class="attraction-icon-large">{{ displayContent.data.icon }}</span>
        <h2 class="header-title">{{ displayContent.data.name }}</h2>
      </div>

      <div class="category-badge">
        {{ getCategoryIcon(displayContent.data.category) }}
        {{ getCategoryLabel(displayContent.data.category) }}
      </div>

      <p class="panel-desc">{{ displayContent.data.description }}</p>

      <div class="location-row">
        <span class="location-icon">📍</span>
        <span class="location-text">
          {{ findRegion(displayContent.data.regionId)?.name || '未知区域' }}
        </span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.info-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-y: auto;
  padding-right: 4px;
}

.info-panel::-webkit-scrollbar {
  width: 4px;
}

.info-panel::-webkit-scrollbar-track {
  background: transparent;
}

.info-panel::-webkit-scrollbar-thumb {
  background: var(--border);
  border-radius: 2px;
}

/* ===== Header ===== */
.panel-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.header-icon {
  font-size: 28px;
}

.header-title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.back-btn {
  background: none;
  border: 1px solid var(--border);
  color: var(--text-muted);
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.back-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.region-color-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

/* ===== Description ===== */
.panel-desc {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1.7;
  margin: 0;
}

/* ===== Stats ===== */
.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.stat-label {
  font-size: 11px;
  color: var(--text-muted);
}

.stat-value {
  font-size: 13px;
  color: var(--text);
  font-weight: 500;
}

/* ===== Section ===== */
.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin-top: 4px;
}

/* ===== Highlights ===== */
.highlights-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.highlight-chip {
  padding: 6px 10px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 13px;
  color: var(--text);
  text-align: center;
}

/* ===== Hint ===== */
.panel-hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-top: auto;
}

.hint-icon {
  font-size: 18px;
}

.hint-text {
  font-size: 13px;
  color: var(--text-muted);
}

/* ===== Attraction List ===== */
.attraction-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attraction-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  cursor: pointer;
  transition: all 0.2s;
}

.attraction-item:hover {
  border-color: var(--primary);
  background: var(--surface-light, var(--surface));
}

.attraction-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.attraction-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.attraction-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text);
}

.attraction-cat {
  font-size: 11px;
  color: var(--text-muted);
}

/* ===== Region Coords ===== */
.region-coords {
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-size: 13px;
  color: var(--text-muted);
  text-align: center;
}

/* ===== Attraction Detail ===== */
.attraction-icon-large {
  font-size: 32px;
}

.category-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  font-size: 13px;
  color: var(--text);
  width: fit-content;
}

.location-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.location-icon {
  font-size: 16px;
}

.location-text {
  font-size: 14px;
  color: var(--primary);
  font-weight: 500;
}
</style>
