<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

onMounted(() => {
  // 替换为直接访问 HTML 页面，保证 position:fixed / visualViewport 真实生效
  window.location.href = '/keyboard-test.html'
})
</script>

<template>
  <div class="redirecting">
    <p>正在跳转测试页…</p>
    <p class="tip">如果未自动跳转，<a href="/keyboard-test.html">点击这里</a></p>
    <button class="back-btn" @click="router.back()">← 返回</button>
  </div>
</template>

<style scoped>
.redirecting {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 60vh;
  gap: 16px;
  color: var(--text-muted);
  font-size: 14px;
}

.tip { font-size: 12px; }
.tip a { color: var(--primary); }

.back-btn {
  padding: 8px 20px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  font-size: 13px;
}
</style>
