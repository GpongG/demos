/**
 * Token 管理器
 *
 * 职责：
 *  - localStorage + 内存双缓存存储 accessToken / refreshToken / user
 *  - 提供 setAuth / clearAuth 统一接口
 *  - 页面刷新后自动从 localStorage 恢复登录态
 */

const TOKEN_KEY = 'demo_access_token'
const REFRESH_KEY = 'demo_refresh_token'
const USER_KEY = 'demo_user'

export interface UserInfo {
  id: number
  username: string
  name: string
  role: string
  permissions: string[]
}

class TokenManager {
  private accessToken: string | null = null
  private refreshToken: string | null = null
  private user: UserInfo | null = null

  constructor() {
    this.accessToken = localStorage.getItem(TOKEN_KEY)
    this.refreshToken = localStorage.getItem(REFRESH_KEY)
    const userStr = localStorage.getItem(USER_KEY)
    if (userStr) {
      try {
        this.user = JSON.parse(userStr)
      } catch {
        this.user = null
      }
    }
  }

  getToken(): string | null {
    return this.accessToken
  }

  setToken(token: string) {
    this.accessToken = token
    localStorage.setItem(TOKEN_KEY, token)
  }

  getRefreshToken(): string | null {
    return this.refreshToken
  }

  setRefreshToken(token: string) {
    this.refreshToken = token
    localStorage.setItem(REFRESH_KEY, token)
  }

  getUser(): UserInfo | null {
    return this.user
  }

  setUser(user: UserInfo) {
    this.user = user
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  }

  isAuthenticated(): boolean {
    return !!this.accessToken && !!this.user
  }

  setAuth(accessToken: string, refreshToken: string, user: UserInfo) {
    this.setToken(accessToken)
    this.setRefreshToken(refreshToken)
    this.setUser(user)
  }

  clearAuth() {
    this.accessToken = null
    this.refreshToken = null
    this.user = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
  }
}

export const tokenManager = new TokenManager()
