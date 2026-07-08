/**
 * 统一 HTTP 请求模块
 *
 * 特性：
 *  - 基于 axios 封装，baseURL: /api
 *  - 请求拦截器：自动注入 Authorization header
 *  - 响应拦截器：
 *    - 统一响应格式处理（提取 data）
 *    - 401 → Token 刷新队列（防止并发刷新）
 *    - 403 → 权限不足提示
 *    - 网络错误 → 统一错误信息
 */

import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { tokenManager } from './auth'

// -----------------------------------------------------------
// Token 刷新队列 — [队列模式 / Queue Pattern]
//
// 多个请求同时遇到 401 时，只有第一个触发刷新，
// 其余入队等待（pendingQueue），刷新完成后批量重放
// -----------------------------------------------------------

interface QueueItem {
  resolve: (token: string | null) => void
  reject: (error: unknown) => void
}

let isRefreshing = false
let pendingQueue: QueueItem[] = []

function flushQueue(error: unknown, token: string | null = null) {
  pendingQueue.forEach((item) => {
    if (error) {
      item.reject(error)
    } else {
      item.resolve(token)
    }
  })
  pendingQueue = []
}

// -----------------------------------------------------------
// axios 实例
// [工厂模式 / Factory Pattern]  axios.create() 根据配置生产定制实例
// [单例模式 / Singleton Pattern] 整个应用共享唯一 http 实例
// -----------------------------------------------------------

const http = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

// -----------------------------------------------------------
// 请求拦截器 — 注入 Token
// [拦截器模式 / Interceptor Pattern]  pipeline 管道式处理，
// 每个拦截器职责单一，可插拔组合
// -----------------------------------------------------------

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenManager.getToken()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// -----------------------------------------------------------
// 响应拦截器 — 统一异常处理 + Token 刷新
// [拦截器模式 / Interceptor Pattern]
// -----------------------------------------------------------

http.interceptors.response.use(
  // 成功响应
  (response) => {
    const { data } = response
    // 业务层错误（code !== 0）
    if (data.code !== 0 && data.code !== undefined) {
      return Promise.reject(new Error(data.message || '请求失败'))
    }
    return data
  },

  // 失败响应
  async (error: AxiosError<{ message?: string; error?: string }>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    // ---- 401: Token 过期 → 刷新流程 ----
    if (error.response?.status === 401 && !originalRequest._retry) {
      // 正在刷新中，排队等待
      if (isRefreshing) {
        return new Promise<string | null>((resolve, reject) => {
          pendingQueue.push({ resolve, reject })
        }).then((newToken) => {
          if (originalRequest.headers && newToken) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`
          }
          return http(originalRequest)
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      const refreshToken = tokenManager.getRefreshToken()
      if (!refreshToken) {
        tokenManager.clearAuth()
        window.location.hash = '#/api-demo'
        return Promise.reject(new Error('登录已过期，请重新登录'))
      }

      try {
        const res = await axios.post('/api/auth/refresh', { refreshToken })
        const { accessToken, refreshToken: newRefreshToken } = res.data.data

        tokenManager.setToken(accessToken)
        tokenManager.setRefreshToken(newRefreshToken)

        // 重放排队中的请求
        flushQueue(null, accessToken)

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`
        }
        return http(originalRequest)
      } catch (refreshError) {
        flushQueue(refreshError, null)
        tokenManager.clearAuth()
        window.location.hash = '#/api-demo'
        return Promise.reject(new Error('登录已过期，请重新登录'))
      } finally {
        isRefreshing = false
      }
    }

    // ---- 403: 权限不足 ----
    if (error.response?.status === 403) {
      const msg = error.response?.data?.message || '权限不足'
      return Promise.reject(new Error(msg))
    }

    // ---- 网络错误 ----
    if (!error.response) {
      return Promise.reject(new Error('网络连接失败，请检查网络'))
    }

    // ---- 其他错误 ----
    return Promise.reject(
      new Error(error.response?.data?.message || `请求失败 (${error.response.status})`)
    )
  }
)

// -----------------------------------------------------------
// 导出便捷方法 — [外观模式 / Facade Pattern]
//
// 对外暴露简洁的 get/post/put/del 函数，
// 隐藏拦截器、响应解构、baseURL 等内部细节
// -----------------------------------------------------------

export function get<T = any>(url: string, params?: Record<string, unknown>) {
  return http.get<any, T>(url, { params })
}

export function post<T = any>(url: string, data?: Record<string, unknown>) {
  return http.post<any, T>(url, data)
}

export function put<T = any>(url: string, data?: Record<string, unknown>) {
  return http.put<any, T>(url, data)
}

export function del<T = any>(url: string) {
  return http.delete<any, T>(url)
}

// [模块模式 / Module Pattern]  ES Module 天然封装，
// isRefreshing / pendingQueue 等状态对外不可见
export default http
