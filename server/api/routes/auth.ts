import { Router, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { users } from '../data/users'
import { JWT_SECRET } from '../middleware/auth'

const router = Router()

/**
 * Token 有效期配置
 *
 * ACCESS_TOKEN_EXPIRES — 短时效，用于实际接口鉴权
 *   - 当前值 '5m'（5 分钟），演示时可改为 '10s' / '30s' 快速观察刷新流程
 *   - 过期后由客户端响应拦截器自动用 refreshToken 刷新
 *
 * REFRESH_TOKEN_EXPIRES — 长时效，仅用于获取新的 accessToken
 *   - 当前值 '7d'（7 天），过期后用户需重新登录
 */
const ACCESS_TOKEN_EXPIRES = '5m'
const REFRESH_TOKEN_EXPIRES = '7d'

// ============================================================
// POST /api/auth/login
// 功能：用户登录，签发 accessToken + refreshToken
// 请求体：{ username: string, password: string }
// 成功响应：{ code: 0, data: { accessToken, refreshToken, user } }
// 失败响应：400（参数缺失）/ 401（凭证错误）
// ============================================================

router.post('/login', (req: Request, res: Response) => {
  const { username, password } = req.body

  // ---- 参数校验 ----
  if (!username || !password) {
    return res.status(400).json({ code: 1000, message: '用户名和密码不能为空', error: 'BAD_REQUEST' })
  }

  // ---- 验证用户名密码 ----
  const user = users.find((u) => u.username === username && u.password === password)
  if (!user) {
    return res.status(401).json({ code: 1001, message: '用户名或密码错误', error: 'INVALID_CREDENTIALS' })
  }

  // ---- 构造 JWT payload（不含密码等敏感信息） ----
  const payload = { userId: user.id, username: user.username, role: user.role, permissions: user.permissions }

  // 签发短时效 accessToken（接口鉴信用）
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES })
  // 签发长时效 refreshToken（仅用于刷新 accessToken）
  const refreshToken = jwt.sign(payload, JWT_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRES })

  res.json({
    code: 0,
    message: 'ok',
    data: {
      accessToken,
      refreshToken,
      user: { id: user.id, username: user.username, name: user.name, role: user.role, permissions: user.permissions },
    },
  })
})

// ============================================================
// POST /api/auth/refresh
// 功能：用 refreshToken 换取新的 accessToken + refreshToken
// 请求体：{ refreshToken: string }
// 成功响应：{ code: 0, data: { accessToken, refreshToken } }
// 失败响应：400（参数缺失）/ 401（refreshToken 过期/无效）
//
// 调用时机：
//   客户端响应拦截器检测到 401 → 自动调用此接口 →
//   成功则重放原请求，失败则清除登录态跳登录页
// ============================================================

router.post('/refresh', (req: Request, res: Response) => {
  const { refreshToken } = req.body

  // ---- 参数校验 ----
  if (!refreshToken) {
    return res.status(400).json({ code: 1000, message: 'refreshToken 不能为空', error: 'BAD_REQUEST' })
  }

  try {
    // ---- 验证 refreshToken 签名和有效期 ----
    const decoded = jwt.verify(refreshToken, JWT_SECRET) as any
    const payload = { userId: decoded.userId, username: decoded.username, role: decoded.role, permissions: decoded.permissions }

    // ---- 签发新的 Token 对 ----
    const newAccessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES })
    const newRefreshToken = jwt.sign(payload, JWT_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRES })

    res.json({
      code: 0,
      message: 'ok',
      data: { accessToken: newAccessToken, refreshToken: newRefreshToken },
    })
  } catch {
    // refreshToken 也过期了 → 必须重新登录
    return res.status(401).json({ code: 401, message: 'refreshToken 已过期，请重新登录', error: 'REFRESH_EXPIRED' })
  }
})

export default router
