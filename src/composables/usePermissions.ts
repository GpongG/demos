/**
 * usePermissions — 按钮级权限控制
 *
 * 功能：
 *  - 包装 `useAuth.hasPermission` 提供语义化权限检查
 *  - 提供 `v-permission` 自定义指令（在 main.ts 中注册）
 *  - 支持单权限和多权限（全部满足）两种模式
 *
 * 权限列表（资金管理平台专用）：
 *  - fund:account:view     — 查看账户
 *  - fund:account:freeze   — 冻结/解冻账户
 *  - fund:transaction:view — 查看交易流水
 *  - fund:transaction:export — 导出交易流水
 *  - fund:approval:view    — 查看审批
 *  - fund:approval:approve — 审批通过
 *  - fund:approval:reject  — 审批驳回
 *  - fund:alert:view       — 查看告警
 *  - fund:alert:ack        — 确认告警
 *  - fund:alert:resolve    — 处理告警
 *  - fund:dashboard:view   — 查看驾驶舱
 */

import { useAuth } from './useAuth'
import type { Directive } from 'vue'

export type FundPermission =
  | 'fund:account:view'
  | 'fund:account:freeze'
  | 'fund:transaction:view'
  | 'fund:transaction:export'
  | 'fund:approval:view'
  | 'fund:approval:approve'
  | 'fund:approval:reject'
  | 'fund:alert:view'
  | 'fund:alert:ack'
  | 'fund:alert:resolve'
  | 'fund:dashboard:view'

export function usePermissions() {
  const { hasPermission, hasRole, user } = useAuth()

  function can(perm: FundPermission): boolean {
    return hasPermission(perm)
  }

  function canAll(...perms: FundPermission[]): boolean {
    return perms.every((p) => hasPermission(p))
  }

  function canAny(...perms: FundPermission[]): boolean {
    return perms.some((p) => hasPermission(p))
  }

  function isAdmin(): boolean {
    return hasRole('admin')
  }

  return {
    /** 检查单一权限 */
    can,
    /** 检查全部权限（AND） */
    canAll,
    /** 检查任一权限（OR） */
    canAny,
    /** 是否为管理员 */
    isAdmin,
    /** 当前用户信息 */
    user,
  }
}

/**
 * v-permission 自定义指令
 *
 * 用法：
 *  <!-- 有权限时显示（默认行为） -->
 *  <button v-permission="'fund:approval:approve'">通过</button>
 *
 *  <!-- 多权限：全部满足才显示 -->
 *  <button v-permission="['fund:approval:approve', 'fund:approval:view']">通过</button>
 *
 *  <!-- 禁用模式：无权限时 disabled 而非隐藏 -->
 *  <button v-permission:disabled="'fund:approval:approve'">通过</button>
 *
 * 注意：需在 main.ts 中注册 app.directive('permission', vPermission)
 */
export const vPermission: Directive<HTMLElement, FundPermission | FundPermission[]> = {
  mounted(el, binding) {
    const { hasPermission } = useAuth()
    const perms = Array.isArray(binding.value) ? binding.value : [binding.value]
    const hasAll = perms.every((p) => hasPermission(p))

    if (binding.arg === 'disabled') {
      // 禁用模式：无权限时添加 disabled 属性和样式
      if (!hasAll) {
        el.setAttribute('disabled', 'disabled')
        el.classList.add('permission-disabled')
      }
    } else {
      // 隐藏模式（默认）：无权限时隐藏
      if (!hasAll) {
        el.style.display = 'none'
      }
    }
  },
}
