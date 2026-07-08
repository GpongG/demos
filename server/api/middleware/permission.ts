import { Response, NextFunction } from 'express'
import { AuthRequest } from './auth'

export function requirePermission(...permissions: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ code: 401, message: '未认证', error: 'UNAUTHORIZED' })
    }

    const hasAll = permissions.every((p) => req.user!.permissions.includes(p))
    if (!hasAll) {
      return res.status(403).json({ code: 403, message: '权限不足', error: 'FORBIDDEN' })
    }

    next()
  }
}
