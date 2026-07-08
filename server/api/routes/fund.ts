/**
 * 资金管理平台 — RESTful API 路由
 *
 * 提供账户管理、交易流水、付款审批、风险告警、驾驶舱等接口
 */

import { Router, Request, Response } from 'express'
import {
  fundAccounts,
  transactions,
  approvals,
  riskAlerts,
  dashboardMetrics,
  type FundAccount,
  type Transaction,
} from '../data/fund.js'

const router = Router()

// ============================================================
// 账户管理
// ============================================================

/**
 * GET /api/fund/accounts — 获取企业账户列表
 */
router.get('/accounts', (_req: Request, res: Response) => {
  const accounts = fundAccounts.map(({ ...a }) => ({
    ...a,
    balance: a.balance,
    freezeAmount: a.freezeAmount,
  }))

  const totalBalance = accounts.reduce((s, a) => s + (a.status === 'active' ? a.balance : 0), 0)
  const totalFreeze = accounts.reduce((s, a) => s + a.freezeAmount, 0)
  const activeCount = accounts.filter((a) => a.status === 'active').length
  const frozenCount = accounts.filter((a) => a.status === 'frozen').length

  res.json({
    code: 0,
    message: 'ok',
    data: { accounts, summary: { totalBalance, totalFreeze, totalCount: accounts.length, activeCount, frozenCount } },
  })
})

/**
 * POST /api/fund/accounts/:id/freeze — 冻结账户
 */
router.post('/accounts/:id/freeze', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const account = fundAccounts.find((a) => a.id === id)
  if (!account) return res.status(404).json({ code: 1004, message: '账户不存在', error: 'NOT_FOUND' })
  if (account.status === 'closed') return res.status(400).json({ code: 1005, message: '已销户账户无法冻结', error: 'BAD_REQUEST' })

  account.status = account.status === 'frozen' ? 'active' : 'frozen'
  res.json({ code: 0, message: 'ok', data: { id, status: account.status } })
})

// ============================================================
// 交易流水
// ============================================================

/**
 * GET /api/fund/transactions — 分页查询交易流水
 *
 * 查询参数：
 *  - page, pageSize: 分页
 *  - dateFrom, dateTo: 日期范围
 *  - type: 交易类型 (income | expense | transfer)
 *  - status: 状态 (success | processing | failed)
 *  - minAmount, maxAmount: 金额范围
 *  - keyword: 关键词搜索（对方账户/户名）
 */
router.get('/transactions', (req: Request, res: Response) => {
  const {
    page = '1',
    pageSize = '50',
    dateFrom,
    dateTo,
    type,
    status,
    minAmount,
    maxAmount,
    keyword,
  } = req.query as Record<string, string>

  let filtered: Transaction[] = [...transactions]

  // 日期范围
  if (dateFrom) filtered = filtered.filter((t) => t.tradeTime >= dateFrom)
  if (dateTo) filtered = filtered.filter((t) => t.tradeTime <= dateTo + 'T23:59:59')

  // 交易类型
  if (type && type !== 'all') filtered = filtered.filter((t) => t.tradeType === type)

  // 状态
  if (status && status !== 'all') filtered = filtered.filter((t) => t.status === status)

  // 金额范围
  if (minAmount) filtered = filtered.filter((t) => t.amount >= Number(minAmount))
  if (maxAmount) filtered = filtered.filter((t) => t.amount <= Number(maxAmount))

  // 关键词搜索
  if (keyword) {
    const kw = keyword.toLowerCase()
    filtered = filtered.filter(
      (t) => t.counterparty.toLowerCase().includes(kw) || t.counterpartyAccount.includes(kw) || t.tradeNo.toLowerCase().includes(kw) || t.remark.includes(kw)
    )
  }

  // 排序：最新在前
  filtered.sort((a, b) => b.id - a.id)

  const total = filtered.length
  const p = Math.max(1, Number(page))
  const ps = Math.max(1, Math.min(200, Number(pageSize)))
  const start = (p - 1) * ps
  const items = filtered.slice(start, start + ps)

  res.json({
    code: 0,
    message: 'ok',
    data: { items, total, page: p, pageSize: ps, totalPages: Math.ceil(total / ps) },
  })
})

/**
 * POST /api/fund/transactions/export — 发起异步导出
 */
const exportJobs = new Map<string, { progress: number; status: 'pending' | 'exporting' | 'completed' | 'failed'; fileName: string }>()

router.post('/transactions/export', (req: Request, res: Response) => {
  const id = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  exportJobs.set(id, { progress: 0, status: 'pending', fileName: `交易流水_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '')}.xlsx` })

  // 模拟异步导出过程
  let progress = 0
  const interval = setInterval(() => {
    progress += Math.random() > 0.7 ? 5 + Math.random() * 10 : 10 + Math.random() * 20
    if (progress >= 100) {
      progress = 100
      clearInterval(interval)
      const job = exportJobs.get(id)
      if (job) {
        job.progress = 100
        job.status = 'completed'
      }
      return
    }
    const job = exportJobs.get(id)
    if (job) {
      job.progress = Math.min(Math.round(progress), 99)
      job.status = 'exporting'
    }
  }, 600)

  // 清理已完成的任务（5 分钟后）
  setTimeout(() => exportJobs.delete(id), 5 * 60 * 1000)

  res.json({ code: 0, message: 'ok', data: { exportId: id } })
})

/**
 * GET /api/fund/transactions/export/:id — 查询导出进度
 */
router.get('/transactions/export/:id', (req: Request, res: Response) => {
  const job = exportJobs.get(req.params.id)
  if (!job) return res.status(404).json({ code: 1004, message: '导出任务不存在', error: 'NOT_FOUND' })
  res.json({ code: 0, message: 'ok', data: job })
})

// ============================================================
// 付款审批
// ============================================================

/**
 * GET /api/fund/approvals — 获取审批列表
 */
router.get('/approvals', (req: Request, res: Response) => {
  const { status } = req.query as Record<string, string>
  let filtered = [...approvals]
  if (status && status !== 'all') filtered = filtered.filter((a) => a.status === status)
  filtered.sort((a, b) => new Date(b.applyTime).getTime() - new Date(a.applyTime).getTime())
  res.json({ code: 0, message: 'ok', data: { items: filtered, total: filtered.length } })
})

/**
 * POST /api/fund/approvals/:id/approve — 审批通过
 */
router.post('/approvals/:id/approve', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const approval = approvals.find((a) => a.id === id)
  if (!approval) return res.status(404).json({ code: 1004, message: '审批单不存在', error: 'NOT_FOUND' })
  if (approval.status !== 'pending') return res.status(400).json({ code: 1005, message: '该审批单已处理', error: 'BAD_REQUEST' })

  approval.status = 'approved'
  approval.approver = '管理员'
  approval.approveTime = new Date().toISOString()

  res.json({ code: 0, message: 'ok', data: approval })
})

/**
 * POST /api/fund/approvals/:id/reject — 审批驳回
 */
router.post('/approvals/:id/reject', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const approval = approvals.find((a) => a.id === id)
  if (!approval) return res.status(404).json({ code: 1004, message: '审批单不存在', error: 'NOT_FOUND' })
  if (approval.status !== 'pending') return res.status(400).json({ code: 1005, message: '该审批单已处理', error: 'BAD_REQUEST' })

  approval.status = 'rejected'
  approval.approver = '管理员'
  approval.approveTime = new Date().toISOString()

  res.json({ code: 0, message: 'ok', data: approval })
})

// ============================================================
// 风险告警
// ============================================================

/**
 * GET /api/fund/alerts — 获取风险告警列表
 */
router.get('/alerts', (req: Request, res: Response) => {
  const filtered = [...riskAlerts].sort((a, b) => new Date(b.alertTime).getTime() - new Date(a.alertTime).getTime())
  const summary = {
    total: riskAlerts.length,
    unhandled: riskAlerts.filter((a) => a.status === 'unhandled').length,
    high: riskAlerts.filter((a) => a.level === 'high').length,
    medium: riskAlerts.filter((a) => a.level === 'medium').length,
    low: riskAlerts.filter((a) => a.level === 'low').length,
  }
  res.json({ code: 0, message: 'ok', data: { items: filtered, summary } })
})

/**
 * POST /api/fund/alerts/:id/ack — 确认告警
 */
router.post('/alerts/:id/ack', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const alert = riskAlerts.find((a) => a.id === id)
  if (!alert) return res.status(404).json({ code: 1004, message: '告警不存在', error: 'NOT_FOUND' })

  alert.status = 'acknowledged'
  res.json({ code: 0, message: 'ok', data: alert })
})

/**
 * POST /api/fund/alerts/:id/resolve — 处理告警
 */
router.post('/alerts/:id/resolve', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const alert = riskAlerts.find((a) => a.id === id)
  if (!alert) return res.status(404).json({ code: 1004, message: '告警不存在', error: 'NOT_FOUND' })

  alert.status = 'resolved'
  res.json({ code: 0, message: 'ok', data: alert })
})

// ============================================================
// 驾驶舱数据
// ============================================================

/**
 * GET /api/fund/dashboard — 获取驾驶舱指标数据
 *
 * 查询参数：
 *  - range: 时间范围 (day | week | month)
 */
router.get('/dashboard', (req: Request, res: Response) => {
  // 模拟网络延迟，展示 Promise.all 并发效果
  const delay = 200 + Math.random() * 400

  setTimeout(() => {
    res.json({ code: 0, message: 'ok', data: dashboardMetrics })
  }, delay)
})

export default router
