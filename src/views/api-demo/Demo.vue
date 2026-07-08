<script setup lang="ts">
import { ref } from 'vue'
import { useAuth } from '../../composables/useAuth'
import { get, post, del } from '../../utils/http'

const { user, isLoggedIn, loading, login, logout, hasPermission } = useAuth()

// ---- 登录表单 ----
const username = ref('')
const password = ref('')
const loginError = ref('')

const quickUsers = [
  { username: 'admin', name: '管理员', role: 'admin' },
  { username: 'editor', name: '编辑员', role: 'editor' },
  { username: 'viewer', name: '观察者', role: 'viewer' },
]

async function handleLogin(u?: string, p?: string) {
  loginError.value = ''
  const user = u || username.value
  const pass = p || password.value
  if (!user || !pass) {
    loginError.value = '请输入用户名和密码'
    return
  }
  const result = await login(user, pass)
  if (!result.success) {
    loginError.value = result.message
  }
}

// ---- API 操作 ----
const apiResult = ref<string>('')
const apiLoading = ref(false)

async function callApi(apiCall: () => Promise<any>) {
  apiResult.value = ''
  apiLoading.value = true
  try {
    const res: any = await apiCall()
    console.log(res)
    apiResult.value = JSON.stringify(res, null, 2)
  } catch (err: any) {
    apiResult.value = `❌ ${err.message}`
  } finally {
    apiLoading.value = false
  }
}

// ---- 各 API 操作 ----
const apiActions = [
  {
    label: '查看用户列表',
    perm: 'user:read',
    action: 'GET /api/users',
    call: () => callApi(() => get('/users')),
  },
  {
    label: '创建用户 (test)',
    perm: 'user:create',
    action: 'POST /api/users',
    call: () =>
      callApi(() =>
        post('/users', { username: `test_${Date.now()}`, password: '123456', name: '测试用户', role: 'viewer' })
      ),
  },
  {
    label: '删除用户 #2',
    perm: 'user:delete',
    action: 'DELETE /api/users/2',
    call: () => callApi(() => del('/users/2')),
  },
]
</script>

<template>
  <div class="api-demo">
    <h1>RESTful API 统一请求模块演示</h1>
    <p class="subtitle">axios 封装 · Token 刷新 · 统一异常处理 · RBAC 权限控制</p>

    <div class="demo-layout">
      <!-- ===== 左侧：用户面板 ===== -->
      <aside class="panel user-panel">
        <h2>用户面板</h2>

        <!-- 未登录：登录表单 -->
        <template v-if="!isLoggedIn">
          <form class="login-form" @submit.prevent="handleLogin()">
            <label>
              <span>用户名</span>
              <input v-model="username" type="text" placeholder="admin / editor / viewer" />
            </label>
            <label>
              <span>密码</span>
              <input v-model="password" type="password" placeholder="统一 123456" />
            </label>
            <button type="submit" class="btn btn-primary" :disabled="loading">
              {{ loading ? '登录中...' : '登录' }}
            </button>
          </form>

          <p v-if="loginError" class="error">{{ loginError }}</p>

          <div class="quick-login">
            <p class="label">快速登录：</p>
            <div class="quick-btns">
              <button
                v-for="u in quickUsers"
                :key="u.username"
                class="btn btn-quick"
                :class="'role-' + u.role"
                :disabled="loading"
                @click="handleLogin(u.username, '123456')"
              >
                {{ u.name }}<small>{{ u.role }}</small>
              </button>
            </div>
          </div>
        </template>

        <!-- 已登录：用户信息 -->
        <template v-else>
          <div class="user-info">
            <div class="avatar">{{ user.name?.charAt(0) }}</div>
            <div class="info">
              <p class="name">{{ user.name }}</p>
              <p class="username">@{{ user.username }}</p>
              <p class="role-badge" :class="'role-' + user.role">
                {{ user.role === 'admin' ? '管理员' : user.role === 'editor' ? '编辑员' : '观察者' }}
              </p>
            </div>
          </div>

          <div class="permission-list">
            <p class="label">权限列表：</p>
            <div class="tags">
              <span
                v-for="p in user.permissions"
                :key="p"
                class="tag"
              >{{ p }}</span>
            </div>
          </div>

          <button class="btn btn-logout" @click="logout">退出登录</button>
        </template>
      </aside>

      <!-- ===== 右侧：API 操作面板 ===== -->
      <main class="panel api-panel">
        <h2>API 操作面板</h2>

        <template v-if="!isLoggedIn">
          <p class="hint">请先登录以测试 API 调用</p>
        </template>

        <template v-else>
          <div class="action-list">
            <div v-for="act in apiActions" :key="act.label" class="action-item">
              <div class="action-info">
                <span class="action-label">{{ act.label }}</span>
                <code class="action-path">{{ act.action }}</code>
                <span v-if="!hasPermission(act.perm)" class="perm-tag denied">权限不足</span>
                <span v-else class="perm-tag ok">有权限</span>
              </div>
              <button
                class="btn btn-api"
                :class="{ denied: !hasPermission(act.perm) }"
                :disabled="apiLoading"
                @click="act.call"
              >
                {{ apiLoading ? '请求中...' : '发送请求' }}
              </button>
            </div>
          </div>

          <!-- 请求结果 -->
          <div v-if="apiResult" class="api-result">
            <p class="label">请求结果：</p>
            <pre :class="apiResult.startsWith('❌') ? 'error' : 'success'">{{ apiResult }}</pre>
          </div>
        </template>
      </main>
    </div>

    <!-- ===== 特性说明 ===== -->
    <section class="features">
      <div class="feature">
        <h3>🔐 Token 自动刷新</h3>
        <p>accessToken 有效期 5 分钟，过期后自动用 refreshToken 刷新，请求队列保证不丢失</p>
      </div>
      <div class="feature">
        <h3>⚙️ 统一异常处理</h3>
        <p>401→刷新/跳登录、403→提示权限不足、网络异常→友好提示，逐级归约</p>
      </div>
      <div class="feature">
        <h3>🛡️ RBAC 权限控制</h3>
        <p>admin/editor/viewer 三种角色，后端中间件校验 + 前端 hasPermission 联动</p>
      </div>
      <div class="feature">
        <h3>📦 axios 封装</h3>
        <p>请求/响应拦截器、统一 baseURL、类型化导出 get/post/put/del</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.api-demo {
  max-width: 960px;
  margin: 0 auto;
  padding: 32px 16px 64px;
}

h1 {
  font-size: 24px;
  font-weight: 700;
  text-align: center;
}

.subtitle {
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
  margin-top: 4px;
}

/* ---- 布局 ---- */
.demo-layout {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 20px;
  margin-top: 24px;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.panel h2 {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 16px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border);
}

/* ---- 登录表单 ---- */
.login-form label {
  display: block;
  margin-bottom: 12px;
}

.login-form label span {
  display: block;
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.login-form input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg);
  color: var(--text);
  font-size: 14px;
  box-sizing: border-box;
}

.login-form input:focus {
  outline: none;
  border-color: var(--primary);
}

.error {
  color: #e74c3c;
  font-size: 13px;
  margin-top: 8px;
}

/* ---- 按钮 ---- */
.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: opacity 0.15s;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  width: 100%;
  background: var(--primary);
  color: #fff;
  margin-top: 4px;
}

.btn-logout {
  width: 100%;
  background: var(--border);
  color: var(--text);
  margin-top: 16px;
}

/* ---- 快速登录 ---- */
.quick-login {
  margin-top: 16px;
}

.label {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.quick-btns {
  display: flex;
  gap: 8px;
}

.btn-quick {
  flex: 1;
  font-size: 12px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: #fff;
}

.btn-quick small {
  font-size: 10px;
  opacity: 0.8;
}

.role-admin { background: #e74c3c; }
.role-editor { background: #f39c12; }
.role-viewer { background: #27ae60; }

/* ---- 用户信息 ---- */
.user-info {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  flex-shrink: 0;
}

.info .name {
  font-size: 16px;
  font-weight: 600;
}

.info .username {
  font-size: 13px;
  color: var(--text-muted);
}

.role-badge {
  display: inline-block;
  margin-top: 4px;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
}

.role-badge.role-admin { background: #e74c3c; }
.role-badge.role-editor { background: #f39c12; }
.role-badge.role-viewer { background: #27ae60; }

/* ---- 权限标签 ---- */
.permission-list {
  margin-top: 12px;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  background: var(--primary-dim);
  color: var(--primary);
}

/* ---- API 操作 ---- */
.hint {
  color: var(--text-muted);
  font-size: 14px;
}

.action-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.action-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  background: var(--bg);
  border-radius: 8px;
}

.action-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.action-label {
  font-size: 14px;
  font-weight: 500;
}

.action-path {
  font-size: 12px;
  color: var(--text-muted);
  background: var(--surface);
  padding: 2px 6px;
  border-radius: 4px;
}

.perm-tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 8px;
  width: fit-content;
}

.perm-tag.ok {
  background: #27ae60;
  color: #fff;
}

.perm-tag.denied {
  background: var(--border);
  color: var(--text-muted);
}

.btn-api {
  background: var(--primary);
  color: #fff;
  white-space: nowrap;
  flex-shrink: 0;
}

.btn-api.denied {
  background: var(--border);
  color: var(--text-muted);
}

/* ---- 请求结果 ---- */
.api-result {
  margin-top: 16px;
}

.api-result pre {
  padding: 12px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.6;
  overflow-x: auto;
  max-height: 300px;
  overflow-y: auto;
}

.api-result pre.success {
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
}

.api-result pre.error {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

/* ---- 特性说明 ---- */
.features {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin-top: 32px;
}

.feature {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.feature h3 {
  font-size: 15px;
  margin-bottom: 6px;
}

.feature p {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.5;
}

/* ---- 暗色主题适配 ---- */
.dark .api-result pre.success {
  background: #052e16;
  color: #86efac;
  border-color: #166534;
}

.dark .api-result pre.error {
  background: #450a0a;
  color: #fca5a5;
  border-color: #991b1b;
}
</style>
