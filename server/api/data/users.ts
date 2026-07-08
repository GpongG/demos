export interface User {
  id: number
  username: string
  password: string
  name: string
  role: string
  permissions: string[]
}

export const users: User[] = [
  { id: 1, username: 'admin', password: '123456', name: '管理员', role: 'admin', permissions: ['user:read', 'user:create', 'user:update', 'user:delete', 'fund:account:view', 'fund:account:freeze', 'fund:transaction:view', 'fund:transaction:export', 'fund:approval:view', 'fund:approval:approve', 'fund:approval:reject', 'fund:alert:view', 'fund:alert:ack', 'fund:alert:resolve', 'fund:dashboard:view'] },
  { id: 2, username: 'editor', password: '123456', name: '编辑员', role: 'editor', permissions: ['user:read', 'user:create', 'fund:account:view', 'fund:transaction:view', 'fund:transaction:export', 'fund:approval:view', 'fund:alert:view', 'fund:alert:ack', 'fund:dashboard:view'] },
  { id: 3, username: 'viewer', password: '123456', name: '观察者', role: 'viewer', permissions: ['user:read', 'fund:account:view', 'fund:transaction:view', 'fund:approval:view', 'fund:alert:view', 'fund:dashboard:view'] },
]
