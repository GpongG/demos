<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useAuth } from '../../composables/useAuth'
import Overview from './Overview.vue'
import StreamerList from './StreamerList.vue'
import SettlementRecords from './SettlementRecords.vue'
import WithdrawalManagement from './WithdrawalManagement.vue'

// ============================================================
// 导航 Tab 配置
// ============================================================

const tabs = [
  { id: 'overview', label: '数据概览', icon: '📊' },
  { id: 'streamers', label: '主播收益', icon: '🎤' },
  { id: 'settlements', label: '结算记录', icon: '💰' },
  { id: 'withdrawals', label: '提现管理', icon: '💳' },
]

const activeTab = ref('overview')
const { isLoggedIn, user, login, logout, loading: authLoading } = useAuth()

// ============================================================
// 登录表单
// ============================================================

const loginForm = ref({ username: 'admin', password: '123456' })
const loginError = ref('')

async function handleLogin() {
  loginError.value = ''
  const result = await login(loginForm.value.username, loginForm.value.password)
  if (!result.success) {
    loginError.value = result.message || '登录失败'
  }
}

// ============================================================
// 键盘快捷键
// ============================================================

function onKeydown(e: KeyboardEvent) {
  if (e.ctrlKey && e.key >= '1' && e.key <= '4') {
    const idx = parseInt(e.key) - 1
    if (idx < tabs.length) activeTab.value = tabs[idx].id
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (!isLoggedIn.value) {
    login(loginForm.value.username, loginForm.value.password)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="revenue-layout">
    <!-- ======== 登录遮罩 ======== -->
    <div v-if="!isLoggedIn" class="login-overlay">
      <div class="login-box">
        <div class="login-icon">🎬</div>
        <h2>直播收益结算平台</h2>
        <p class="login-subtitle">请登录以继续</p>
        <form @submit.prevent="handleLogin" class="login-form">
          <div class="form-group">
            <label>用户名</label>
            <input v-model="loginForm.username" placeholder="用户名" autocomplete="username" />
          </div>
          <div class="form-group">
            <label>密码</label>
            <input v-model="loginForm.password" type="password" placeholder="密码" autocomplete="current-password" />
          </div>
          <p v-if="loginError" class="login-error">{{ loginError }}</p>
          <button type="submit" class="btn-login" :disabled="authLoading">
            {{ authLoading ? '登录中...' : '登 录' }}
          </button>
        </form>
        <div class="login-hint">
          <p>演示账号：admin / admin / viewer</p>
          <p>密码均为 123456</p>
        </div>
      </div>
    </div>

    <!-- ======== 主布局 ======== -->
    <template v-else>
      <!-- 左侧导航 -->
      <aside class="sidebar">
        <div class="sidebar-header">
          <div class="logo">🎬</div>
          <h2>收益结算</h2>
        </div>

        <nav class="nav-list">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            :class="['nav-item', { active: activeTab === tab.id }]"
            @click="activeTab = tab.id"
          >
            <span class="nav-icon">{{ tab.icon }}</span>
            <span class="nav-label">{{ tab.label }}</span>
          </button>
        </nav>

        <div class="sidebar-footer">
          <div class="user-info">
            <div class="user-avatar">{{ user.name.charAt(0) }}</div>
            <div class="user-detail">
              <span class="user-name">{{ user.name }}</span>
              <span class="user-role">{{ user.role }}</span>
            </div>
          </div>
          <button class="btn-logout" @click="logout" title="退出登录">⏻</button>
        </div>
      </aside>

      <!-- 右侧内容区 -->
      <main class="main-content">
        <!-- 顶部栏 -->
        <header class="topbar">
          <div class="topbar-left">
            <h1>{{ tabs.find((t) => t.id === activeTab)?.label }}</h1>
            <span class="tab-hint">Ctrl+1~4 快速切换</span>
          </div>
        </header>

        <!-- 页面内容 -->
        <div class="content-area">
          <Overview v-if="activeTab === 'overview'" />
          <StreamerList v-else-if="activeTab === 'streamers'" />
          <SettlementRecords v-else-if="activeTab === 'settlements'" />
          <WithdrawalManagement v-else-if="activeTab === 'withdrawals'" />
        </div>
      </main>
    </template>
  </div>
</template>

<style scoped>
/* ============ Layout ============ */
.revenue-layout {
  display: flex;
  height: 100vh;
  background: var(--bg);
  color: var(--text);
  overflow: hidden;
}

/* ============ Login Overlay ============ */
.login-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: var(--bg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 40px;
  width: 380px;
  text-align: center;
  animation: fadeIn 0.3s ease;
}

.login-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.login-box h2 {
  font-size: 22px;
  margin-bottom: 4px;
}

.login-subtitle {
  color: var(--text-muted);
  font-size: 14px;
  margin-bottom: 24px;
}

.login-form {
  text-align: left;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.form-group input {
  width: 100%;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s;
}

.form-group input:focus {
  border-color: var(--primary);
}

.login-error {
  color: var(--danger);
  font-size: 13px;
  margin-bottom: 12px;
}

.btn-login {
  width: 100%;
  padding: 12px;
  background: var(--primary);
  color: #fff;
  border: none;
  border-radius: var(--radius);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s;
}

.btn-login:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-login:hover:not(:disabled) {
  opacity: 0.9;
}

.login-hint {
  margin-top: 16px;
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.8;
}

/* ============ Sidebar ============ */
.sidebar {
  width: 220px;
  flex-shrink: 0;
  background: var(--surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 20px 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid var(--border);
}

.sidebar-header .logo {
  font-size: 28px;
}

.sidebar-header h2 {
  font-size: 16px;
  font-weight: 600;
}

.nav-list {
  flex: 1;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: transparent;
  border: none;
  border-radius: var(--radius);
  color: var(--text);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.15s;
  text-align: left;
  width: 100%;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.05);
}

.nav-item.active {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
}

.nav-icon {
  font-size: 18px;
  width: 24px;
  text-align: center;
}

.nav-label {
  font-weight: 500;
}

/* ============ Sidebar Footer ============ */
.sidebar-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--primary-dim);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
}

.user-detail {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 13px;
  font-weight: 500;
}

.user-role {
  font-size: 11px;
  color: var(--text-muted);
}

.btn-logout {
  background: transparent;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 6px 10px;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 16px;
  transition: border-color 0.15s, color 0.15s;
}

.btn-logout:hover {
  border-color: var(--danger);
  color: var(--danger);
}

/* ============ Main Content ============ */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.topbar {
  padding: 16px 24px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.topbar-left h1 {
  font-size: 18px;
  font-weight: 600;
}

.tab-hint {
  font-size: 12px;
  color: var(--text-muted);
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 4px;
}

.content-area {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

/* ============ Animations ============ */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
