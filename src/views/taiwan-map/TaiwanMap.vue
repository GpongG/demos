<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Region, Attraction } from './types'
import { TAIWAN_ISLAND_PATH, OFFSHORE_ISLANDS } from './data'
import { THEME } from './constants'

const props = defineProps<{
  regions: Region[]
  attractions: Attraction[]
  selectedRegionId: string | null
  hoveredRegionId: string | null
  activeCategory: string
}>()

const emit = defineEmits<{
  selectRegion: [id: string]
  hoverRegion: [id: string | null]
  selectAttraction: [attraction: Attraction]
}>()

// ============================================================
// 缩放 & 平移状态
// ============================================================

const scale = ref(1)
const panX = ref(0)
const panY = ref(0)

const MIN_SCALE = 0.5
const MAX_SCALE = 4
const ZOOM_STEP = 0.15

const isDragging = ref(false)
const dragStart = ref({ x: 0, y: 0 })
const dragPanStart = ref({ x: 0, y: 0 })
const mapContainer = ref<HTMLElement | null>(null)

/** 地图变换（保持居中缩放） */
const mapTransform = computed(() => {
  // 以 SVG 中心 (250, 300) 为缩放原点
  const cx = 250
  const cy = 300
  const s = scale.value
  const tx = panX.value + cx * (1 - s)
  const ty = panY.value + cy * (1 - s)
  return `translate(${tx}, ${ty}) scale(${s})`
})

// ============================================================
// 缩放控制
// ============================================================

function zoomIn() {
  const newScale = Math.min(scale.value + ZOOM_STEP, MAX_SCALE)
  setScale(newScale)
}

function zoomOut() {
  const newScale = Math.max(scale.value - ZOOM_STEP, MIN_SCALE)
  setScale(newScale)
}

function zoomReset() {
  scale.value = 1
  panX.value = 0
  panY.value = 0
}

function setScale(newScale: number) {
  scale.value = Math.max(MIN_SCALE, Math.min(MAX_SCALE, newScale))
}

// ============================================================
// 鼠标滚轮缩放
// ============================================================

function onWheel(e: WheelEvent) {
  e.preventDefault()
  const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP
  const oldScale = scale.value
  const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, oldScale + delta))
  if (newScale === oldScale) return

  const rect = mapContainer.value?.getBoundingClientRect()
  if (rect) {
    const cx = 250, cy = 300
    const ratio = newScale / oldScale

    // 当前实际平移量(translate + 居中偏移)
    const oldTx = panX.value + cx * (1 - oldScale)
    const oldTy = panY.value + cy * (1 - oldScale)

    // 鼠标位置 → SVG viewBox 坐标
    const W = rect.width
    const H = rect.height
    const mxSvg = (e.clientX - rect.left) / W * 500
    const mySvg = (e.clientY - rect.top) / H * 600

    // 缩放后新的平移量，保持鼠标下方 SVG 坐标不动
    const newTx = oldTx * ratio + mxSvg * (1 - ratio)
    const newTy = oldTy * ratio + mySvg * (1 - ratio)

    // 反推出 panX/panY
    panX.value = newTx - cx * (1 - newScale)
    panY.value = newTy - cy * (1 - newScale)
  }

  scale.value = newScale
}

// ============================================================
// 鼠标拖拽平移
// ============================================================

function onMouseDown(e: MouseEvent) {
  // 只响应左键，且不响应点击标记/区域事件
  if (e.button !== 0) return
  isDragging.value = true
  dragStart.value = { x: e.clientX, y: e.clientY }
  dragPanStart.value = { x: panX.value, y: panY.value }
}

function onMouseMove(e: MouseEvent) {
  if (!isDragging.value) return
  const dx = e.clientX - dragStart.value.x
  const dy = e.clientY - dragStart.value.y
  panX.value = dragPanStart.value.x + dx
  panY.value = dragPanStart.value.y + dy
}

function onMouseUp() {
  isDragging.value = false
}

// ============================================================
// 已有函数
// ============================================================

const hoveredMarker = ref<string | null>(null)

const visibleAttractions = computed(() => {
  if (props.activeCategory === 'all') return props.attractions
  return props.attractions.filter((a) => a.category === props.activeCategory)
})

function getRegionColor(region: Region): string {
  if (props.hoveredRegionId === region.id) return region.color
  if (props.selectedRegionId === region.id) return region.color
  return region.color + '55'
}

function getRegionStroke(region: Region): string {
  if (props.selectedRegionId === region.id) return region.color
  if (props.hoveredRegionId === region.id) return region.color
  return region.color + '88'
}

function getRegionOpacity(region: Region): number {
  if (props.hoveredRegionId === region.id) return 0.35
  if (props.selectedRegionId === region.id) return 0.3
  return 0.15
}

defineExpose({ zoomIn, zoomOut, zoomReset })
</script>

<template>
  <div
    ref="mapContainer"
    class="map-container"
    :class="{ dragging: isDragging }"
    @wheel.prevent="onWheel"
    @mousedown="onMouseDown"
    @mousemove="onMouseMove"
    @mouseup="onMouseUp"
    @mouseleave="onMouseUp"
  >
    <svg
      :viewBox="'0 0 500 600'"
      class="map-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- ===== 缩放/平移容器 ===== -->
      <g :transform="mapTransform">
        <!-- 背景海洋 -->
        <rect x="0" y="0" width="500" height="600" fill="transparent" />

        <!-- 离岛连线（视觉辅助线） -->
        <line
          x1="92" y1="100" x2="245" y2="40"
          :stroke="THEME.primaryLight + '30'"
          stroke-width="1"
          stroke-dasharray="4,4"
        />
        <line
          x1="82" y1="382" x2="200" y2="400"
          :stroke="THEME.primaryLight + '30'"
          stroke-width="1"
          stroke-dasharray="4,4"
        />
        <line
          x1="140" y1="416" x2="200" y2="410"
          :stroke="THEME.primaryLight + '30'"
          stroke-width="1"
          stroke-dasharray="4,4"
        />

        <!-- ===== 离岛 ===== -->
        <g
          v-for="island in OFFSHORE_ISLANDS"
          :key="island.id"
          class="offshore-group"
        >
          <path
            v-for="(p, i) in island.paths"
            :key="i"
            :d="p"
            :fill="THEME.primaryLight + '55'"
            :stroke="THEME.primaryLight"
            stroke-width="1.5"
            class="offshore-path"
          />
          <text
            :x="island.labelPos.x"
            :y="island.labelPos.y + 14"
            text-anchor="middle"
            :fill="THEME.textMuted"
            font-size="9"
            class="island-label"
          >
            {{ island.name }}
          </text>
        </g>

        <!-- ===== 台湾本岛轮廓（发光底） ===== -->
        <path
          :d="TAIWAN_ISLAND_PATH"
          fill="none"
          :stroke="THEME.primaryLight + '40'"
          stroke-width="6"
          class="island-glow"
          filter="url(#glow)"
        />

        <!-- ===== 县市区划 ===== -->
        <g v-for="region in regions" :key="region.id">
          <path
            :d="region.path"
            :fill="getRegionColor(region)"
            :stroke="getRegionStroke(region)"
            :stroke-width="selectedRegionId === region.id ? 2 : 1.5"
            :opacity="getRegionOpacity(region)"
            class="region-path"
            :class="{
              hovered: hoveredRegionId === region.id,
              selected: selectedRegionId === region.id,
            }"
            @mouseenter="emit('hoverRegion', region.id)"
            @mouseleave="emit('hoverRegion', null)"
            @click="emit('selectRegion', region.id)"
          />
          <!-- 区域名称 -->
          <text
            :x="region.labelPos.x"
            :y="region.labelPos.y"
            text-anchor="middle"
            :fill="selectedRegionId === region.id || hoveredRegionId === region.id
              ? THEME.text : THEME.textMuted"
            font-size="10"
            font-weight="500"
            class="region-label"
            :class="{
              visible: hoveredRegionId === region.id || selectedRegionId === region.id
            }"
          >
            {{ region.shortName }}
          </text>
        </g>

        <!-- ===== 景点标记 ===== -->
        <g
          v-for="att in visibleAttractions"
          :key="att.id"
          :class="['marker-group', { 'marker-hovered': hoveredMarker === att.id }]"
          @mouseenter="hoveredMarker = att.id"
          @mouseleave="hoveredMarker = null"
          @click="emit('selectAttraction', att)"
        >
          <!-- 透明点击区域（扩大命中区域） -->
          <circle
            :cx="att.x"
            :cy="att.y"
            r="20"
            fill="transparent"
            class="marker-hitarea"
          />
          <!-- 标记背景光晕 -->
          <circle
            :cx="att.x"
            :cy="att.y"
            r="14"
            :fill="THEME.glow"
            class="marker-glow"
          />
          <!-- 标记外圈 -->
          <circle
            :cx="att.x"
            :cy="att.y"
            r="12"
            :fill="THEME.surfaceLight"
            :stroke="THEME.primaryLight"
            stroke-width="2"
            class="marker-ring"
          />
          <!-- 标记图标 -->
          <text
            :x="att.x"
            :y="att.y + 5"
            text-anchor="middle"
            font-size="14"
            class="marker-icon"
          >
            {{ att.icon }}
          </text>
          <!-- 标记名称 -->
          <text
            :x="att.x"
            :y="att.y + 24"
            text-anchor="middle"
            :fill="THEME.textMuted"
            font-size="8"
            class="marker-label"
          >
            {{ att.name }}
          </text>
        </g>
      </g>

      <!-- 滤镜定义 -->
      <defs>
        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>
    </svg>
  </div>
</template>

<style scoped>
.map-container {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  cursor: grab;
  user-select: none;
}

.map-container.dragging {
  cursor: grabbing;
}

.map-svg {
  width: 100%;
  height: 100%;
}

/* ===== 区域路径交互 ===== */
.region-path {
  cursor: pointer;
  transition: opacity 0.25s, stroke-width 0.2s;
}

.region-path.hovered {
  opacity: 0.45 !important;
  stroke-width: 2.5;
}

.region-path.selected {
  opacity: 0.35 !important;
}

/* ===== 区域标签 ===== */
.region-label {
  pointer-events: none;
  transition: fill 0.25s, opacity 0.25s;
  opacity: 0.6;
}

.region-label.visible {
  opacity: 1;
}

/* ===== 离岛 ===== */
.offshore-path {
  transition: opacity 0.2s;
}

.island-label {
  pointer-events: none;
}

/* ===== 景点标记 ===== */
.marker-group {
  cursor: pointer;
  transition: transform 0.2s;
}

.marker-hitarea {
  pointer-events: all;
  cursor: pointer;
}

.marker-ring,
.marker-glow,
.marker-icon,
.marker-label {
  pointer-events: none;
}

.marker-group:hover {
  transform-origin: center;
}

.marker-glow {
  transition: r 0.25s, opacity 0.25s;
  opacity: 0;
}

.marker-hovered .marker-glow,
.marker-group:hover .marker-glow {
  opacity: 1;
  r: 18;
}

.marker-ring {
  transition: r 0.25s, stroke-width 0.25s;
}

.marker-hovered .marker-ring,
.marker-group:hover .marker-ring {
  r: 14;
  stroke-width: 2.5;
}

.marker-icon {
  transition: font-size 0.25s;
  pointer-events: none;
}

.marker-hovered .marker-icon,
.marker-group:hover .marker-icon {
  font-size: 16;
}

.marker-label {
  pointer-events: none;
  transition: fill 0.25s;
}

.marker-hovered .marker-label,
.marker-group:hover .marker-label {
  fill: v-bind('THEME.text');
}

/* ===== 轮廓发光 ===== */
.island-glow {
  animation: pulse-glow 3s ease-in-out infinite;
}

@keyframes pulse-glow {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.6; }
}
</style>
