/**
 * 直播收益结算平台 — RESTful API 路由
 *
 * 提供概览、主播收益、结算记录、提现管理等接口
 */

import { Router, Request, Response } from 'express'
import {
  overviewData,
  streamers,
  settlementRecords,
  withdrawals,
  type SettlementRecord,
  type Withdrawal,
} from '../data/live-revenue.js'

const router = Router()

// ============================================================
// 数据概览
// ============================================================

/**
 * GET /api/live-revenue/overview — 获取概览数据
 */
router.get('/overview', (_req: Request, res: Response) => {
  res.json({ code: 0, message: 'ok', data: overviewData })
})

// ============================================================
// 主播收益
// ============================================================

/**
 * GET /api/live-revenue/streamers — 获取主播收益列表
 * Query: ?keyword=xxx 按名称搜索
 */
router.get('/streamers', (req: Request, res: Response) => {
  const keyword = (req.query.keyword as string || '').trim().toLowerCase()
  let list = [...streamers]
  if (keyword) {
    list = list.filter((s) => s.name.toLowerCase().includes(keyword))
  }
  const totalIncome = list.reduce((s, a) => s + a.totalIncome, 0)
  const totalCommission = list.reduce((s, a) => s + a.commission, 0)
  const totalPayable = list.reduce((s, a) => s + a.netPayable, 0)
  res.json({
    code: 0,
    message: 'ok',
    data: {
      list,
      summary: {
        totalStreamers: list.length,
        activeCount: list.filter((s) => s.status === 'active').length,
        totalIncome: Math.round(totalIncome * 100) / 100,
        totalCommission: Math.round(totalCommission * 100) / 100,
        totalPayable: Math.round(totalPayable * 100) / 100,
      },
    },
  })
})

// ============================================================
// 结算记录
// ============================================================

/**
 * GET /api/live-revenue/settlements — 获取结算记录
 */
router.get('/settlements', (_req: Request, res: Response) => {
  const pendingCount = settlementRecords.filter((s) => s.status !== 'completed').length
  const completedCount = settlementRecords.filter((s) => s.status === 'completed').length
  const totalSettled = settlementRecords
    .filter((s) => s.status === 'completed')
    .reduce((s, r) => s + r.netAmount, 0)
  const pendingAmount = settlementRecords
    .filter((s) => s.status !== 'completed')
    .reduce((s, r) => s + r.netAmount, 0)

  res.json({
    code: 0,
    message: 'ok',
    data: {
      list: settlementRecords,
      summary: { pendingCount, completedCount, totalSettled, pendingAmount },
    },
  })
})

/**
 * POST /api/live-revenue/settle — 发起手动结算
 */
router.post('/settle', (req: Request, res: Response) => {
  const { streamerId } = req.body as { streamerId?: number }
  if (!streamerId) {
    return res.status(400).json({ code: 4001, message: '请指定主播ID', error: 'BAD_REQUEST' })
  }
  const streamer = streamers.find((s) => s.id === streamerId)
  if (!streamer) {
    return res.status(404).json({ code: 4004, message: '主播不存在', error: 'NOT_FOUND' })
  }

  const newRecord: SettlementRecord = {
    id: settlementRecords.length + 1,
    settleNo: `SET${20260700 + settlementRecords.length + 1}`,
    streamerId: streamer.id,
    streamerName: streamer.name,
    periodStart: '2026-07-01',
    periodEnd: '2026-07-07',
    totalIncome: streamer.totalIncome,
    commission: streamer.commission,
    netAmount: streamer.netPayable,
    status: 'pending',
    applyTime: new Date().toISOString(),
  }
  settlementRecords.unshift(newRecord)
  res.json({ code: 0, message: '结算申请已提交', data: newRecord })
})

// ============================================================
// 提现管理
// ============================================================

/**
 * GET /api/live-revenue/withdrawals — 获取提现申请列表
 */
router.get('/withdrawals', (_req: Request, res: Response) => {
  const stats = {
    total: withdrawals.length,
    pending: withdrawals.filter((w) => w.status === 'pending').length,
    approved: withdrawals.filter((w) => w.status === 'approved').length,
    rejected: withdrawals.filter((w) => w.status === 'rejected').length,
    pendingAmount: withdrawals
      .filter((w) => w.status === 'pending')
      .reduce((s, w) => s + w.amount, 0),
  }
  res.json({ code: 0, message: 'ok', data: { list: withdrawals, stats } })
})

/**
 * POST /api/live-revenue/withdrawals/:id/approve — 审批通过
 */
router.post('/withdrawals/:id/approve', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const withdrawal = withdrawals.find((w) => w.id === id)
  if (!withdrawal) return res.status(404).json({ code: 4004, message: '提现申请不存在', error: 'NOT_FOUND' })
  if (withdrawal.status !== 'pending') {
    return res.status(400).json({ code: 4005, message: '该提现申请已被处理', error: 'BAD_REQUEST' })
  }
  withdrawal.status = 'approved'
  res.json({ code: 0, message: '提现申请已通过', data: withdrawal })
})

/**
 * POST /api/live-revenue/withdrawals/:id/reject — 审批驳回
 */
router.post('/withdrawals/:id/reject', (req: Request, res: Response) => {
  const id = Number(req.params.id)
  const withdrawal = withdrawals.find((w) => w.id === id)
  if (!withdrawal) return res.status(404).json({ code: 4004, message: '提现申请不存在', error: 'NOT_FOUND' })
  if (withdrawal.status !== 'pending') {
    return res.status(400).json({ code: 4005, message: '该提现申请已被处理', error: 'BAD_REQUEST' })
  }
  const { remark } = req.body as { remark?: string }
  withdrawal.status = 'rejected'
  withdrawal.remark = remark || '审批未通过'
  res.json({ code: 0, message: '提现申请已驳回', data: withdrawal })
})

export default router
