import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'

/**
 * JWT 签名密钥（演示用途，生产环境应使用环境变量）
 */
export const JWT_SECRET = 'demo-jwt-secret-key-2024'

/**
 * 扩展 Express Request 类型，注入认证用户信息
 *
 * 通过 verifyToken 中间件后，req.user 将包含从 JWT 解析出的用户身份和权限
 */
export interface AuthRequest extends Request {
  user?: {
    userId: number
    username: string
    role: string
    permissions: string[]
  }
}

/**
 * JWT 认证中间件
 *
 * 职责：
 *  1. 从 Authorization header 提取 Bearer token
 *  2. 验签并解析 JWT payload
 *  3. 将用户信息注入 req.user，供后续中间件/路由使用
 *  4. Token 缺失/无效/过期均返回 401
 *
 * 用法：
 *  router.use(verifyToken)              // 保护整个路由
 *  router.get('/xxx', verifyToken, ...) // 保护单个路由
 */
export function verifyToken(req: AuthRequest, res: Response, next: NextFunction) {
  // ---- 1. 从请求头中提取 Bearer Token ----
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ code: 401, message: 'Token 已过期或无效', error: 'UNAUTHORIZED' })
  }

  // ---- 2. 解析并验证 JWT ----
  const token = authHeader.split(' ')[1]
  try {
    // jwt.verify 会同时校验签名和过期时间
    const decoded = jwt.verify(token, JWT_SECRET) as AuthRequest['user']
    // 将用户信息注入请求对象，下游中间件/路由可通过 req.user 访问
    req.user = decoded
    next()
  } catch {
    // token 过期、签名不匹配、或被篡改都会进入此处
    return res.status(401).json({ code: 401, message: 'Token 已过期或无效', error: 'UNAUTHORIZED' })
  }
}
