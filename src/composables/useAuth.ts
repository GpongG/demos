/**
 * useAuth — 登录态管理组合式函数
 *
 * 职责：
 *  - 封装 login / logout 逻辑
 *  - 响应式暴露 user、isLoggedIn 状态
 *  - 提供 hasPermission / hasRole 便捷方法
 *  - 页面刷新时自动从 TokenManager 恢复登录态
 */

import { reactive, ref, computed } from 'vue'
import { tokenManager } from '../utils/auth'
import { post } from '../utils/http'

// -----------------------------------------------------------
// 全局响应式状态（所有组件共享同一份登录态）
// -----------------------------------------------------------

const userState = reactive<{
  id: number | null
  username: string
  name: string
  role: string
  permissions: string[]
}>({
  id: null,
  username: '',
  name: '',
  role: '',
  permissions: [],
})

const isLoggedIn = ref(false)
const loading = ref(false)

// 初始化时从 localStorage 恢复
function restoreSession() {
  const u = tokenManager.getUser()
  if (u && tokenManager.getToken()) {
    userState.id = u.id
    userState.username = u.username
    userState.name = u.name
    userState.role = u.role
    userState.permissions = u.permissions
    isLoggedIn.value = true
  }
}
restoreSession()

// -----------------------------------------------------------
// 导出组合式函数
// -----------------------------------------------------------

export function useAuth() {
  async function login(username: string, password: string) {
    loading.value = true
    try {
      const res: any = await post('/auth/login', { username, password })
      const { accessToken, refreshToken, user: userData } = res.data

      // 持久化存储
      tokenManager.setAuth(accessToken, refreshToken, userData)

      // 更新响应式状态
      userState.id = userData.id
      userState.username = userData.username
      userState.name = userData.name
      userState.role = userData.role
      userState.permissions = userData.permissions
      isLoggedIn.value = true

      return { success: true as const }
    } catch (err: any) {
      return { success: false as const, message: err.message || '登录失败' }
    } finally {
      loading.value = false
    }
  }

  function logout() {
    tokenManager.clearAuth()
    userState.id = null
    userState.username = ''
    userState.name = ''
    userState.role = ''
    userState.permissions = []
    isLoggedIn.value = false
  }

  function hasPermission(perm: string): boolean {
    return userState.permissions.includes(perm)
  }

  function hasRole(role: string): boolean {
    return userState.role === role
  }

  const permissions = computed(() => userState.permissions)

  return {
    /** 当前登录用户信息 */
    user: userState,
    /** 是否已登录 */
    isLoggedIn,
    /** 登录请求中 */
    loading,
    /** 登录 */
    login,
    /** 退出登录 */
    logout,
    /** 检查是否拥有指定权限 */
    hasPermission,
    /** 检查是否为指定角色 */
    hasRole,
    /** 当前用户权限列表（computed） */
    permissions,
  }
}
