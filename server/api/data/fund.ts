/**
 * 资金管理平台 — 模拟数据集
 *
 * 包含：企业账户、交易流水、付款审批、风险告警、驾驶舱指标
 */

export interface FundAccount {
  id: number
  accountNo: string
  accountName: string
  bankName: string
  balance: number
  freezeAmount: number
  status: 'active' | 'frozen' | 'closed'
  createdAt: string
}

export interface Transaction {
  id: number
  tradeNo: string
  tradeTime: string
  tradeType: 'income' | 'expense' | 'transfer'
  amount: number
  counterparty: string
  counterpartyAccount: string
  status: 'success' | 'processing' | 'failed'
  remark: string
}

export interface Approval {
  id: number
  applyNo: string
  applicant: string
  amount: number
  purpose: string
  applyTime: string
  status: 'pending' | 'approved' | 'rejected'
  approver?: string
  approveTime?: string
}

export interface RiskAlert {
  id: number
  level: 'high' | 'medium' | 'low'
  title: string
  content: string
  alertTime: string
  status: 'unhandled' | 'acknowledged' | 'resolved'
  source: string
}

export interface DashboardMetrics {
  totalBalance: number
  monthlyIncome: number
  monthlyExpense: number
  netCashflow: number
  balanceTrend: { dates: string[]; values: number[] }
  incomeExpense: { categories: string[]; income: number[]; expense: number[] }
  paymentCategory: { name: string; value: number }[]
  riskTrend: { dates: string[]; high: number[]; medium: number[]; low: number[] }
  monthlyCashflow: { months: string[]; income: number[]; expense: number[] }
}

// ============================================================
// 企业账户（5 个）
// ============================================================

export const fundAccounts: FundAccount[] = [
  { id: 1, accountNo: '6222 0200 1001 2345', accountName: '北京华创科技有限公司', bankName: '中国工商银行', balance: 12865000.50, freezeAmount: 500000, status: 'active', createdAt: '2024-01-15' },
  { id: 2, accountNo: '6222 0200 1002 6789', accountName: '北京华创科技有限公司', bankName: '中国建设银行', balance: 8320000.00, freezeAmount: 0, status: 'active', createdAt: '2024-03-01' },
  { id: 3, accountNo: '6222 0200 1003 0123', accountName: '北京华创科技有限公司', bankName: '招商银行', balance: 560000.00, freezeAmount: 200000, status: 'frozen', createdAt: '2024-06-20' },
  { id: 4, accountNo: '6222 0200 1004 4567', accountName: '华创国际业务部', bankName: '中国银行', balance: 21500000.00, freezeAmount: 0, status: 'active', createdAt: '2024-09-10' },
  { id: 5, accountNo: '6222 0200 1005 8901', accountName: '北京华创科技有限公司', bankName: '中国农业银行', balance: 0, freezeAmount: 0, status: 'closed', createdAt: '2023-11-05' },
]

// ============================================================
// 交易流水（1000 条，用于测试虚拟滚动）
// ============================================================

function randomAmount(min: number, max: number): number {
  return Math.round((Math.random() * (max - min) + min) * 100) / 100
}

function randomDate(start: Date, end: Date): string {
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
}

const tradeTypes: Array<'income' | 'expense' | 'transfer'> = ['income', 'expense', 'transfer']
const tradeStatuses: Array<'success' | 'processing' | 'failed'> = ['success', 'success', 'success', 'success', 'processing', 'failed']
const counterparties = [
  { name: '上海云帆信息技术有限公司', account: '6222 3300 1001 1111' },
  { name: '深圳天际科技有限公司', account: '6222 4400 1002 2222' },
  { name: '杭州浪潮数据服务有限公司', account: '6222 5500 1003 3333' },
  { name: '广州远洋物流有限公司', account: '6222 6600 1004 4444' },
  { name: '成都天府软件有限公司', account: '6222 7700 1005 5555' },
  { name: '南京星火文化传媒有限公司', account: '6222 8800 1006 6666' },
  { name: '武汉光谷智能制造有限公司', account: '6222 9900 1007 7777' },
  { name: '西安长安电子科技有限公司', account: '6222 1100 1008 8888' },
]

const remarks = ['货款', '服务费', '保证金', '工资发放', '租金', '设备采购', '咨询费', '技术支持费', '软件授权费', '物流费', '差旅报销', '办公用品']

export const transactions: Transaction[] = Array.from({ length: 1000 }, (_, i) => {
  const type = tradeTypes[Math.floor(Math.random() * tradeTypes.length)]
  const cp = counterparties[Math.floor(Math.random() * counterparties.length)]
  const isIncome = type === 'income'
  return {
    id: i + 1,
    tradeNo: `TR${String(Date.now()).slice(-8)}${String(i + 1).padStart(4, '0')}`,
    tradeTime: randomDate(new Date('2025-01-01'), new Date('2026-07-07')),
    tradeType: type,
    amount: isIncome ? randomAmount(1000, 500000) : randomAmount(500, 300000),
    counterparty: isIncome ? cp.name : cp.name,
    counterpartyAccount: cp.account,
    status: tradeStatuses[Math.floor(Math.random() * tradeStatuses.length)],
    remark: remarks[Math.floor(Math.random() * remarks.length)],
  }
})

// ============================================================
// 付款审批（20 条）
// ============================================================

const applicants = ['张三', '李四', '王五', '赵六', '钱七']
const purposes = ['服务器采购', '云服务续费', '办公场地租金', '市场推广费用', '员工差旅报销', '设备维护费', '软件授权续费', '法律咨询服务']

export const approvals: Approval[] = Array.from({ length: 20 }, (_, i) => {
  const status = i < 12 ? 'pending' : i < 16 ? 'approved' : 'rejected'
  return {
    id: i + 1,
    applyNo: `AP${String(Date.now()).slice(-6)}${String(i + 1).padStart(4, '0')}`,
    applicant: applicants[Math.floor(Math.random() * applicants.length)],
    amount: randomAmount(5000, 500000),
    purpose: purposes[Math.floor(Math.random() * purposes.length)],
    applyTime: randomDate(new Date('2026-06-01'), new Date('2026-07-07')),
    status,
    ...(status !== 'pending' ? {
      approver: '管理员',
      approveTime: randomDate(new Date('2026-06-15'), new Date('2026-07-07')),
    } : {}),
  }
})

// ============================================================
// 风险告警（10 条）
// ============================================================

const riskSources = ['交易风控系统', '反洗钱监控', '异常登录检测', '额度监控', '行为分析引擎']
const riskTemplates = [
  { level: 'high' as const, title: '可疑大额交易', content: '账户 {account} 单笔交易金额 {amount} 元，超过预设阈值' },
  { level: 'high' as const, title: '异常登录告警', content: '检测到来自异常 IP 的登录尝试，账户 {account}' },
  { level: 'medium' as const, title: '频繁交易提醒', content: '账户 {account} 近 1 小时内交易次数超过 {count} 次' },
  { level: 'medium' as const, title: '额度接近上限', content: '账户 {account} 当月累计支出已达授信额度的 {percent}%' },
  { level: 'low' as const, title: '信息变更提醒', content: '账户 {account} 预留手机号发生变更' },
  { level: 'low' as const, title: '登录设备变更', content: '账户 {account} 使用新设备登录系统' },
]

export const riskAlerts: RiskAlert[] = Array.from({ length: 10 }, (_, i) => {
  const template = riskTemplates[Math.floor(Math.random() * riskTemplates.length)]
  const account = fundAccounts[Math.floor(Math.random() * fundAccounts.length)].accountNo
  let content = template.content.replace('{account}', account)
  if (content.includes('{amount}')) content = content.replace('{amount}', String(randomAmount(50000, 5000000)))
  if (content.includes('{count}')) content = content.replace('{count}', String(Math.floor(Math.random() * 10) + 5))
  if (content.includes('{percent}')) content = content.replace('{percent}', String(Math.floor(Math.random() * 30) + 70))
  return {
    id: i + 1,
    level: template.level,
    title: template.title,
    content,
    alertTime: randomDate(new Date('2026-07-01'), new Date('2026-07-07')),
    status: i < 6 ? 'unhandled' : i < 8 ? 'acknowledged' : 'resolved',
    source: riskSources[Math.floor(Math.random() * riskSources.length)],
  }
})

// ============================================================
// 驾驶舱指标数据
// ============================================================

function generateTrend(days: number): { dates: string[]; values: number[] } {
  const dates: string[] = []
  const values: number[] = []
  const now = new Date('2026-07-07')
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    dates.push(`${d.getMonth() + 1}/${d.getDate()}`)
    values.push(Math.round(8000000 + Math.random() * 4000000))
  }
  return { dates, values }
}

export const dashboardMetrics: DashboardMetrics = {
  totalBalance: 43215000.50,
  monthlyIncome: 8560000.00,
  monthlyExpense: 6320000.00,
  netCashflow: 2240000.00,
  balanceTrend: generateTrend(30),
  incomeExpense: {
    categories: ['产品收入', '服务收入', '投资收益', '其他收入', '人力成本', '运营费用', '营销费用', '研发投入'],
    income: [3200000, 2100000, 850000, 450000, 0, 0, 0, 0],
    expense: [0, 0, 0, 0, 1800000, 950000, 1200000, 860000],
  },
  paymentCategory: [
    { name: '供应商付款', value: 45 },
    { name: '员工薪酬', value: 25 },
    { name: '租金物业', value: 12 },
    { name: '市场推广', value: 10 },
    { name: '技术采购', value: 8 },
  ],
  riskTrend: {
    dates: (() => {
      const ds: string[] = []
      const now = new Date('2026-07-07')
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now)
        d.setDate(d.getDate() - i)
        ds.push(`${d.getMonth() + 1}/${d.getDate()}`)
      }
      return ds
    })(),
    high: Array.from({ length: 30 }, () => Math.floor(Math.random() * 5)),
    medium: Array.from({ length: 30 }, () => Math.floor(Math.random() * 10)),
    low: Array.from({ length: 30 }, () => Math.floor(Math.random() * 15)),
  },
  monthlyCashflow: {
    months: ['1月', '2月', '3月', '4月', '5月', '6月'],
    income: [7200000, 6800000, 8100000, 7900000, 8560000, 9200000],
    expense: [5800000, 6200000, 5900000, 7100000, 6320000, 7500000],
  },
}
