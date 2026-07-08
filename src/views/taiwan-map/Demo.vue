<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Attraction } from './types'
import { regions, attractions } from './data'
import { CATEGORIES } from './constants'
import TaiwanMap from './TaiwanMap.vue'
import InfoPanel from './InfoPanel.vue'
import AttractionPopup from './AttractionPopup.vue'

const mapRef = ref<InstanceType<typeof TaiwanMap> | null>(null)

// ============================================================
// 状态管理
// ============================================================

const selectedRegionId = ref<string | null>(null)
const hoveredRegionId = ref<string | null>(null)
const activeCategory = ref('all')
const selectedAttraction = ref<Attraction | null>(null)
const showPopup = ref(false)

// ============================================================
// 计算属性
// ============================================================

const selectedRegion = computed(() => {
  if (!selectedRegionId.value) return null
  return regions.find((r) => r.id === selectedRegionId.value) || null
})

const regionForPopup = computed(() => {
  if (!selectedAttraction.value) return null
  return regions.find((r) => r.id === selectedAttraction.value!.regionId) || null
})

const filteredAttractions = computed(() => {
  if (activeCategory.value === 'all') return attractions
  return attractions.filter((a) => a.category === activeCategory.value)
})

// ============================================================
// 交互处理
// ============================================================

function handleSelectRegion(id: string) {
  if (selectedRegionId.value === id) {
    selectedRegionId.value = null
  } else {
    selectedRegionId.value = id
  }
  selectedAttraction.value = null
}

function handleHoverRegion(id: string | null) {
  hoveredRegionId.value = id
}

function handleSelectAttraction(att: Attraction) {
  selectedAttraction.value = att
  selectedRegionId.value = att.regionId
  showPopup.value = true
}

function handleClosePopup() {
  showPopup.value = false
}

function handleClearSelection() {
  selectedRegionId.value = null
  selectedAttraction.value = null
}

function handleInfoSelectAttraction(att: Attraction) {
  selectedAttraction.value = att
  selectedRegionId.value = att.regionId
  showPopup.value = true
}
</script>

<template>
  <div class="taiwan-demo">
    <!-- ===== Header ===== -->
    <header class="demo-header">
      <div class="header-left">
        <router-link to="/" class="back-btn">
          ← 返回
        </router-link>
        <h1 class="demo-title">🗺️ 台湾旅游导览</h1>
      </div>
      <div class="header-right">
        <span class="attraction-count">
          {{ filteredAttractions.length }} 个景点
        </span>
      </div>
    </header>

    <!-- ===== 分类筛选标签栏 ===== -->
    <div class="category-bar">
      <button
        v-for="cat in CATEGORIES"
        :key="cat.id"
        :class="['cat-btn', { active: activeCategory === cat.id }]"
        @click="activeCategory = cat.id"
      >
        <span class="cat-icon">{{ cat.icon }}</span>
        <span class="cat-label">{{ cat.label }}</span>
      </button>
    </div>

    <!-- ===== 主内容区：地图 + 信息面板 ===== -->
    <div class="main-content">
      <!-- 地图区域 -->
      <div class="map-section">
        <TaiwanMap
          ref="mapRef"
          :regions="regions"
          :attractions="attractions"
          :selected-region-id="selectedRegionId"
          :hovered-region-id="hoveredRegionId"
          :active-category="activeCategory"
          @select-region="handleSelectRegion"
          @hover-region="handleHoverRegion"
          @select-attraction="handleSelectAttraction"
        />
        <!-- 缩放控制 -->
        <div class="zoom-controls">
          <button
            class="zoom-btn"
            title="放大"
            @click="mapRef?.zoomIn()"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          <button
            class="zoom-btn"
            title="缩小"
            @click="mapRef?.zoomOut()"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          <button
            class="zoom-btn zoom-reset"
            title="重置缩放"
            @click="mapRef?.zoomReset()"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <path d="M1 4v6h6" />
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
            </svg>
          </button>
        </div>
      </div>

      <!-- 信息面板 -->
      <div class="info-section">
        <InfoPanel
          :regions="regions"
          :attractions="attractions"
          :selected-region="selectedRegion"
          :selected-attraction="selectedAttraction"
          @select-attraction="handleInfoSelectAttraction"
          @clear-selection="handleClearSelection"
        />
      </div>
    </div>

    <!-- ===== 景点弹窗 ===== -->
    <AttractionPopup
      :attraction="showPopup ? selectedAttraction : null"
      :region="regionForPopup"
      @close="handleClosePopup"
    />
  </div>
</template>

<style scoped>
.taiwan-demo {
  min-height: 100vh;
  background: linear-gradient(135deg, #0a1628 0%, #0f1f35 50%, #0a1628 100%);
  display: flex;
  flex-direction: column;
  padding: 16px 24px;
  gap: 12px;
}

/* ===== Header ===== */
.demo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.back-btn {
  color: var(--text-muted);
  font-size: 14px;
  text-decoration: none;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  transition: all 0.2s;
}

.back-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.demo-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.attraction-count {
  padding: 4px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  font-size: 13px;
  color: var(--text-muted);
}

/* ===== Category Bar ===== */
.category-bar {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 4px 0;
  -webkit-overflow-scrolling: touch;
}

.category-bar::-webkit-scrollbar {
  height: 0;
}

.cat-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 24px;
  color: var(--text-muted);
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
}

.cat-btn:hover {
  border-color: var(--primary);
  color: var(--text);
  background: var(--surface-light, var(--surface));
}

.cat-btn.active {
  border-color: var(--primary);
  background: rgba(0, 180, 216, 0.12);
  color: var(--primary);
}

.cat-icon {
  font-size: 16px;
}

.cat-label {
  font-weight: 500;
}

/* ===== Main Content ===== */
.main-content {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 320px;
  gap: 20px;
  min-height: 0;
}

/* ===== Map Section ===== */
.map-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 500px;
  box-shadow: 0 0 40px rgba(0, 180, 216, 0.06);
  position: relative;
  overflow: hidden;
}

/* ===== Info Section ===== */
.info-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 20px;
  max-height: calc(100vh - 140px);
  overflow-y: auto;
  box-shadow: 0 0 40px rgba(0, 180, 216, 0.06);
}

.info-section::-webkit-scrollbar {
  width: 4px;
}

.info-section::-webkit-scrollbar-track {
  background: transparent;
}

.info-section::-webkit-scrollbar-thumb {
  background: var(--border);
  border-radius: 2px;
}

/* ===== Zoom Controls ===== */
.zoom-controls {
  position: absolute;
  bottom: 16px;
  right: 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 10;
}

.zoom-btn {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.2s;
  padding: 0;
}

.zoom-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
  background: rgba(0, 180, 216, 0.08);
}

.zoom-btn:active {
  transform: scale(0.92);
}

.zoom-reset {
  margin-top: 4px;
  border-top: 1px solid var(--border);
}

/* ===== Responsive ===== */
@media (max-width: 768px) {
  .taiwan-demo {
    padding: 12px;
    gap: 8px;
  }

  .main-content {
    grid-template-columns: 1fr;
  }

  .map-section {
    min-height: 350px;
  }

  .info-section {
    max-height: none;
  }

  .demo-title {
    font-size: 18px;
  }

  .cat-btn {
    padding: 6px 12px;
    font-size: 12px;
  }
}
</style>
