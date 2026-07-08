import { Router, Response } from 'express'
import { users } from '../data/users'
import { verifyToken, AuthRequest } from '../middleware/auth'
import { requirePermission } from '../middleware/permission'

const router = Router()

// 所有用户管理接口都需要认证
router.use(verifyToken)

/** GET /api/users - 获取用户列表（需要 user:read 权限） */
router.get('/', requirePermission('user:read'), (_req: AuthRequest, res: Response) => {
  const list = users.map(({ password, ...u }) => u)
  res.json({ code: 0, message: 'ok', data: list })
})

/** GET /api/users/:id - 获取单个用户（需要 user:read 权限） */
router.get('/:id', requirePermission('user:read'), (req: AuthRequest, res: Response) => {
  const user = users.find((u) => u.id === Number(req.params.id))
  if (!user) {
    return res.status(404).json({ code: 1002, message: '用户不存在', error: 'NOT_FOUND' })
  }
  const { password, ...rest } = user
  res.json({ code: 0, message: 'ok', data: rest })
})

/** POST /api/users - 创建用户（需要 user:create 权限） */
router.post('/', requirePermission('user:create'), (req: AuthRequest, res: Response) => {
  const { username, password, name, role } = req.body
  if (!username || !password || !name || !role) {
    return res.status(400).json({ code: 1000, message: '缺少必填字段', error: 'BAD_REQUEST' })
  }

  const exists = users.find((u) => u.username === username)
  if (exists) {
    return res.status(409).json({ code: 1003, message: '用户名已存在', error: 'CONFLICT' })
  }

  const permissionsMap: Record<string, string[]> = {
    admin: ['user:read', 'user:create', 'user:update', 'user:delete'],
    editor: ['user:read', 'user:create'],
    viewer: ['user:read'],
  }

  const newUser = {
    id: users.length + 1,
    username,
    password,
    name,
    role,
    permissions: permissionsMap[role] || [],
  }
  users.push(newUser)

  const { password: _, ...rest } = newUser
  res.status(201).json({ code: 0, message: '创建成功', data: rest })
})

/** DELETE /api/users/:id - 删除用户（需要 user:delete 权限） */
router.delete('/:id', requirePermission('user:delete'), (req: AuthRequest, res: Response) => {
  const idx = users.findIndex((u) => u.id === Number(req.params.id))
  if (idx === -1) {
    return res.status(404).json({ code: 1002, message: '用户不存在', error: 'NOT_FOUND' })
  }
  const removed = users.splice(idx, 1)[0]
  const { password, ...rest } = removed
  res.json({ code: 0, message: '删除成功', data: rest })
})

export default router
