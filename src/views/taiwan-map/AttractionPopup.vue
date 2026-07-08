<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import type { Attraction, Region } from './types'
import { CATEGORIES } from './constants'

defineProps<{
  attraction: Attraction | null
  region: Region | null
}>()

const emit = defineEmits<{
  close: []
}>()

function getCategoryLabel(category: string): string {
  const cat = CATEGORIES.find((c) => c.id === category)
  return cat?.label || category
}

function getCategoryIcon(category: string): string {
  const cat = CATEGORIES.find((c) => c.id === category)
  return cat?.icon || '📍'
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="popup">
      <div
        v-if="attraction"
        class="popup-overlay"
        @click.self="emit('close')"
      >
        <div class="popup-card">
          <!-- 关闭按钮 -->
          <button class="popup-close" @click="emit('close')">✕</button>

          <!-- 图标区域 -->
          <div class="popup-icon-area">
            <span class="popup-icon">{{ attraction.icon }}</span>
          </div>

          <!-- 内容区域 -->
          <div class="popup-body">
            <h2 class="popup-title">{{ attraction.name }}</h2>

            <div class="popup-meta">
              <span class="popup-category">
                {{ getCategoryIcon(attraction.category) }}
                {{ getCategoryLabel(attraction.category) }}
              </span>
              <span class="popup-region">
                📍 {{ region?.name || '未知区域' }}
              </span>
            </div>

            <p class="popup-desc">{{ attraction.description }}</p>

            <button class="popup-btn" @click="emit('close')">
              知道了
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.popup-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.popup-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  width: 380px;
  max-width: 90vw;
  max-height: 80vh;
  overflow-y: auto;
  position: relative;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(0, 180, 216, 0.1);
}

.popup-close {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text-muted);
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  z-index: 1;
}

.popup-close:hover {
  border-color: var(--primary);
  color: var(--primary);
}

/* ===== Icon Area ===== */
.popup-icon-area {
  background: linear-gradient(135deg, var(--primary-dark, #0077B6), var(--primary));
  padding: 32px 0 24px;
  text-align: center;
  border-radius: 16px 16px 0 0;
}

.popup-icon {
  font-size: 64px;
  display: inline-block;
  animation: popup-icon-bounce 0.5s ease-out;
}

@keyframes popup-icon-bounce {
  0% { transform: scale(0.3); opacity: 0; }
  50% { transform: scale(1.15); }
  100% { transform: scale(1); opacity: 1; }
}

/* ===== Body ===== */
.popup-body {
  padding: 20px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.popup-title {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
  text-align: center;
  margin: 0;
}

.popup-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.popup-category {
  padding: 4px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 20px;
  font-size: 13px;
  color: var(--text);
}

.popup-region {
  font-size: 13px;
  color: var(--primary);
}

.popup-desc {
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-muted);
  text-align: center;
  margin: 0;
}

.popup-btn {
  margin-top: 8px;
  padding: 10px 24px;
  background: var(--primary);
  color: var(--bg);
  border: none;
  border-radius: var(--radius);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s;
  align-self: center;
}

.popup-btn:hover {
  opacity: 0.85;
}

/* ===== Transition ===== */
.popup-enter-active {
  transition: all 0.3s ease-out;
}

.popup-leave-active {
  transition: all 0.2s ease-in;
}

.popup-enter-from {
  opacity: 0;
}

.popup-enter-from .popup-card {
  transform: scale(0.85) translateY(20px);
}

.popup-leave-to {
  opacity: 0;
}

.popup-leave-to .popup-card {
  transform: scale(0.9);
}
</style>
