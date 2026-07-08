/**
 * 直播收益结算平台 — 模拟数据集
 *
 * 包含：概览指标、主播收益、结算记录、提现申请
 */

// ============================================================
// 类型定义
// ============================================================

export interface OverviewData {
  totalRevenue: number
  pendingSettlement: number
  settledAmount: number
  platformCommission: number
  activeStreamers: number
  revenueTrend: { dates: string[]; values: number[] }
  incomeBreakdown: { name: string; value: number }[]
}

export interface Streamer {
  id: number
  name: string
  avatar: string
  roomId: string
  followers: number
  giftIncome: number
  subscriptionIncome: number
  adIncome: number
  otherIncome: number
  totalIncome: number
  commissionRate: number
  commission: number
  netPayable: number
  status: 'active' | 'inactive'
  joinDate: string
}

export interface SettlementRecord {
  id: number
  settleNo: string
  streamerId: number
  streamerName: string
  periodStart: string
  periodEnd: string
  totalIncome: number
  commission: number
  netAmount: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  applyTime: string
  completeTime?: string
}

export interface Withdrawal {
  id: number
  streamerId: number
  streamerName: string
  amount: number
  bankName: string
  bankAccount: string
  accountHolder: string
  applyTime: string
  status: 'pending' | 'approved' | 'rejected'
  remark?: string
}

// ============================================================
// 数据生成工具
// ============================================================

function rand(min: number, max: number): number {
  return Math.round((Math.random() * (max - min) + min) * 100) / 100
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

const bankNames = ['中国工商银行', '中国建设银行', '招商银行', '中国银行', '中国农业银行', '交通银行', '浦发银行']

// ============================================================
// 概览数据
// ============================================================

export const overviewData: OverviewData = {
  totalRevenue: 12568000,
  pendingSettlement: 2340000,
  settledAmount: 10228000,
  platformCommission: 1885200,
  activeStreamers: 128,
  revenueTrend: {
    dates: ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'],
    values: [1680000, 1950000, 2120000, 2080000, 2350000, 2418000],
  },
  incomeBreakdown: [
    { name: '礼物打赏', value: 6850000 },
    { name: '订阅收入', value: 3420000 },
    { name: '广告分成', value: 1890000 },
    { name: '其他收入', value: 348000 },
  ],
}

// ============================================================
// 主播数据（15 个）
// ============================================================

const streamerNames = [
  '糖糖爱唱歌', '夜曲主播间', '游戏达人小王', '萌宠乐园', '美食探店阿杰',
  '舞蹈精灵莉莉', '钢琴师悠然', '户外探险家', '美妆达人小美', '脱口秀阿强',
  '电音DJ酷酷', '书单推荐官', '健身教练阿龙', '手工艺人小艺', '旅行摄影师',
]

export const streamers: Streamer[] = streamerNames.map((name, i) => {
  const giftIncome = rand(200000, 800000)
  const subIncome = rand(80000, 350000)
  const adIncome = rand(40000, 200000)
  const otherIncome = rand(10000, 60000)
  const total = giftIncome + subIncome + adIncome + otherIncome
  const rate = pick([0.1, 0.12, 0.15, 0.18, 0.2])
  const commission = Math.round(total * rate * 100) / 100
  return {
    id: i + 1,
    name,
    avatar: '',
    roomId: `room_${1000 + i}`,
    followers: randInt(10000, 500000),
    giftIncome,
    subscriptionIncome: subIncome,
    adIncome,
    otherIncome,
    totalIncome: total,
    commissionRate: rate,
    commission,
    netPayable: Math.round((total - commission) * 100) / 100,
    status: i < 12 ? 'active' : 'inactive',
    joinDate: `2025-${String(randInt(1, 12)).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}`,
  }
})

// ============================================================
// 结算记录（30 条）
// ============================================================

export const settlementRecords: SettlementRecord[] = []

for (let i = 0; i < 30; i++) {
  const streamer = streamers[i % streamers.length]
  const month = 2026 + Math.floor(i / 12)
  const m = (i % 12) + 1
  const totalIncome = rand(100000, 500000)
  const commission = Math.round(totalIncome * streamer.commissionRate * 100) / 100
  const statuses: SettlementRecord['status'][] = ['completed', 'completed', 'completed', 'completed', 'processing', 'pending']
  const status = i < 25 ? 'completed' : pick(statuses)

  settlementRecords.push({
    id: i + 1,
    settleNo: `SET${20260000 + i + 1}`,
    streamerId: streamer.id,
    streamerName: streamer.name,
    periodStart: `${month}-${String(m).padStart(2, '0')}-01`,
    periodEnd: `${month}-${String(m).padStart(2, '0')}-${m === 2 ? 28 : 30}`,
    totalIncome,
    commission,
    netAmount: Math.round((totalIncome - commission) * 100) / 100,
    status,
    applyTime: `${month}-${String(m).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}T10:${String(randInt(0, 59)).padStart(2, '0')}:00Z`,
    completeTime: status === 'completed'
      ? `${month}-${String(m).padStart(2, '0')}-${String(randInt(1, 28)).padStart(2, '0')}T14:${String(randInt(0, 59)).padStart(2, '0')}:00Z`
      : undefined,
  })
}

// ============================================================
// 提现申请（10 条）
// ============================================================

export const withdrawals: Withdrawal[] = [
  { id: 1, streamerId: 1, streamerName: '糖糖爱唱歌', amount: 120000, bankName: '中国工商银行', bankAccount: '6222 **** 1001', accountHolder: '张甜甜', applyTime: '2026-07-01T09:30:00Z', status: 'pending' },
  { id: 2, streamerId: 3, streamerName: '游戏达人小王', amount: 85000, bankName: '招商银行', bankAccount: '6222 **** 1002', accountHolder: '王达', applyTime: '2026-07-01T10:15:00Z', status: 'pending' },
  { id: 3, streamerId: 5, streamerName: '美食探店阿杰', amount: 150000, bankName: '中国建设银行', bankAccount: '6222 **** 1003', accountHolder: '李杰', applyTime: '2026-06-30T14:20:00Z', status: 'approved' },
  { id: 4, streamerId: 2, streamerName: '夜曲主播间', amount: 95000, bankName: '中国银行', bankAccount: '6222 **** 1004', accountHolder: '陈夜', applyTime: '2026-06-30T11:00:00Z', status: 'pending' },
  { id: 5, streamerId: 7, streamerName: '钢琴师悠然', amount: 60000, bankName: '中国农业银行', bankAccount: '6222 **** 1005', accountHolder: '周悠', applyTime: '2026-06-29T16:45:00Z', status: 'rejected', remark: '银行卡信息有误，请重新提交' },
  { id: 6, streamerId: 9, streamerName: '美妆达人小美', amount: 200000, bankName: '交通银行', bankAccount: '6222 **** 1006', accountHolder: '赵美', applyTime: '2026-06-29T08:30:00Z', status: 'pending' },
  { id: 7, streamerId: 4, streamerName: '萌宠乐园', amount: 45000, bankName: '中国工商银行', bankAccount: '6222 **** 1007', accountHolder: '刘萌', applyTime: '2026-06-28T13:10:00Z', status: 'approved' },
  { id: 8, streamerId: 11, streamerName: '电音DJ酷酷', amount: 180000, bankName: '浦发银行', bankAccount: '6222 **** 1008', accountHolder: '吴酷', applyTime: '2026-06-28T09:00:00Z', status: 'pending' },
  { id: 9, streamerId: 6, streamerName: '舞蹈精灵莉莉', amount: 78000, bankName: '招商银行', bankAccount: '6222 **** 1009', accountHolder: '郑莉', applyTime: '2026-06-27T15:30:00Z', status: 'rejected', remark: '提现金额超出可用余额' },
  { id: 10, streamerId: 12, streamerName: '书单推荐官', amount: 32000, bankName: '中国建设银行', bankAccount: '6222 **** 1010', accountHolder: '孙书', applyTime: '2026-06-27T10:00:00Z', status: 'pending' },
]
