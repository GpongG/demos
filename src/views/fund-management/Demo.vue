<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { usePermissions } from '../../composables/usePermissions'
import { useExcelExport } from '../../composables/useExcelExport'
import AccountManagement from './AccountManagement.vue'
import TransactionsView from './Transactions.vue'
import Approval from './Approval.vue'
import RiskCenter from './RiskCenter.vue'
import DashboardView from './Dashboard.vue'
import ExportModal from './ExportModal.vue'

// ============================================================
// 导航 Tab 配置
// ============================================================

const tabs = [
  { id: 'accounts', label: '账户管理', icon: '🏦', perm: 'fund:account:view' as const },
  { id: 'transactions', label: '交易流水', icon: '💳', perm: 'fund:transaction:view' as const },
  { id: 'approval', label: '付款审批', icon: '📋', perm: 'fund:approval:view' as const },
  { id: 'risk', label: '风控中心', icon: '🛡️', perm: 'fund:alert:view' as const },
  { id: 'dashboard', label: '数据驾驶舱', icon: '📊', perm: 'fund:dashboard:view' as const },
]

const activeTab = ref('accounts')
const { isLoggedIn, user, login, logout, loading: authLoading } = useAuth()
const { can } = usePermissions()
const { showModal: showExport, openModal: openExport, closeModal: closeExport } = useExcelExport()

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
  if (e.ctrlKey && e.key >= '1' && e.key <= '5') {
    const idx = parseInt(e.key) - 1
    if (idx < tabs.length) activeTab.value = tabs[idx].id
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  // 自动登录
  if (!isLoggedIn.value) {
    login(loginForm.value.username, loginForm.value.password)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="fund-layout">
    <!-- ======== 登录遮罩 ======== -->
    <div v-if="!isLoggedIn" class="login-overlay">
      <div class="login-box">
        <div class="login-icon">🏦</div>
        <h2>企业资金管理平台</h2>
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
          <div class="logo">🏦</div>
          <h2>资金管理</h2>
        </div>

        <nav class="nav-list">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            :class="['nav-item', { active: activeTab === tab.id }]"
            @click="activeTab = tab.id"
            v-permission="tab.perm"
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
            <span class="tab-hint">Ctrl+1~5 快速切换</span>
          </div>
          <div class="topbar-right">
            <button v-permission="'fund:transaction:export'" class="btn btn-ghost" @click="openExport">
              📥 导出
            </button>
          </div>
        </header>

        <!-- 页面内容 -->
        <div class="content-area">
          <AccountManagement v-if="activeTab === 'accounts'" />
          <TransactionsView v-else-if="activeTab === 'transactions'" />
          <Approval v-else-if="activeTab === 'approval'" />
          <RiskCenter v-else-if="activeTab === 'risk'" />
          <DashboardView v-else-if="activeTab === 'dashboard'" />
        </div>
      </main>

      <!-- 导出弹窗 -->
      <ExportModal />
    </template>
  </div>
</template>

<style scoped>
/* ============ Layout ============ */
.fund-layout {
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
  box-sizing: border-box;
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
  padding: 10px;
  background: var(--primary);
  color: #000;
  border: none;
  border-radius: var(--radius);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s;
}

.btn-login:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-login:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.login-hint {
  margin-top: 20px;
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.8;
}

/* ============ Sidebar ============ */
.sidebar {
  width: 220px;
  min-width: 220px;
  background: var(--surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 16px;
  border-bottom: 1px solid var(--border);
}

.logo {
  font-size: 28px;
}

.sidebar-header h2 {
  font-size: 16px;
  font-weight: 700;
}

/* Navigation */
.nav-list {
  flex: 1;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.15s;
  width: 100%;
  text-align: left;
}

.nav-item:hover {
  background: rgba(66, 184, 131, 0.1);
  color: var(--text);
}

.nav-item.active {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
  font-weight: 600;
}

.nav-icon {
  font-size: 18px;
  width: 24px;
  text-align: center;
}

/* Sidebar Footer */
.sidebar-footer {
  padding: 12px;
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
  background: var(--primary);
  color: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
}

.user-detail {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-size: 13px;
  font-weight: 600;
}

.user-role {
  font-size: 11px;
  color: var(--text-muted);
}

.btn-logout {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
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
  min-width: 0;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
  flex-shrink: 0;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.topbar-left h1 {
  font-size: 20px;
  font-weight: 700;
}

.tab-hint {
  font-size: 11px;
  color: var(--text-muted);
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 4px;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn {
  padding: 6px 16px;
  font-size: 13px;
  border-radius: var(--radius);
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--border);
  transition: background 0.2s, border-color 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.btn:hover {
  border-color: var(--primary);
}

.btn-ghost {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-muted);
  transition: color 0.2s, background 0.2s;
}

.btn-ghost:hover {
  color: var(--text);
  background: rgba(128, 128, 128, 0.1);
  border-color: transparent;
}

.content-area {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

/* ============ Animations ============ */
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
