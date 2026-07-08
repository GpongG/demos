/**
 * useTransactions — 交易流水管理
 *
 * 功能：
 *  - 管理交易流水筛选状态与分页
 *  - 虚拟滚动数据源：固定行高计算可见范围
 *  - URL 参数双向同步筛选条件
 *  - 异步导出 Excel
 */

import { ref, reactive, watch, type Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post } from '../utils/http'

// ============================================================
// 类型定义
// ============================================================

export interface TransactionItem {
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

export interface FilterState {
  dateFrom: string
  dateTo: string
  tradeType: string
  status: string
  minAmount: string
  maxAmount: string
  keyword: string
}

export interface Pagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

/** 虚拟滚动配置 */
export interface VirtualScrollConfig {
  /** 容器高度（px） */
  containerHeight: number
  /** 行高（px） */
  rowHeight: number
  /** 上下额外渲染的 buffer 行数 */
  buffer: number
}

// ============================================================
// 默认值
// ============================================================

const defaultFilters: FilterState = {
  dateFrom: '',
  dateTo: '',
  tradeType: 'all',
  status: 'all',
  minAmount: '',
  maxAmount: '',
  keyword: '',
}

const defaultPagination: Pagination = {
  page: 1,
  pageSize: 50,
  total: 0,
  totalPages: 0,
}

// ============================================================
// Composable
// ============================================================

export function useTransactions() {
  const route = useRoute()
  const router = useRouter()

  // ---- 响应式状态 ----

  const filters = reactive<FilterState>({ ...defaultFilters })
  const pagination = reactive<Pagination>({ ...defaultPagination })
  const transactions = ref<TransactionItem[]>([]) as Ref<TransactionItem[]>
  const loading = ref(false)
  const allData = ref<TransactionItem[]>([]) as Ref<TransactionItem[]> // 全量数据（虚拟滚动用）

  // 虚拟滚动状态
  const scrollTop = ref(0)
  const scrollConfig: VirtualScrollConfig = {
    containerHeight: 520,
    rowHeight: 48,
    buffer: 10,
  }

  // ---- URL 参数同步 ----

  /** 从 URL query 恢复筛选条件 */
  function restoreFiltersFromUrl() {
    const q = route.query
    filters.dateFrom = (q.dateFrom as string) || ''
    filters.dateTo = (q.dateTo as string) || ''
    filters.tradeType = (q.tradeType as string) || 'all'
    filters.status = (q.status as string) || 'all'
    filters.minAmount = (q.minAmount as string) || ''
    filters.maxAmount = (q.maxAmount as string) || ''
    filters.keyword = (q.keyword as string) || ''
    pagination.page = q.page ? Number(q.page) : 1
  }

  /** 将筛选条件同步到 URL */
  function syncFiltersToUrl() {
    const query: Record<string, string> = {}
    if (filters.dateFrom) query.dateFrom = filters.dateFrom
    if (filters.dateTo) query.dateTo = filters.dateTo
    if (filters.tradeType && filters.tradeType !== 'all') query.tradeType = filters.tradeType
    if (filters.status && filters.status !== 'all') query.status = filters.status
    if (filters.minAmount) query.minAmount = filters.minAmount
    if (filters.maxAmount) query.maxAmount = filters.maxAmount
    if (filters.keyword) query.keyword = filters.keyword
    if (pagination.page > 1) query.page = String(pagination.page)

    router.replace({ query })
  }

  // 筛选条件变化时同步 URL
  watch(
    () => ({ ...filters, page: pagination.page }),
    () => {
      syncFiltersToUrl()
    },
    { deep: true }
  )

  // URL 变化时恢复筛选条件（如浏览器前进/后退）
  watch(
    () => route.query,
    () => {
      restoreFiltersFromUrl()
    }
  )

  // ---- 数据获取 ----

  async function fetchTransactions() {
    loading.value = true
    try {
      const params: Record<string, string | number> = {
        page: pagination.page,
        pageSize: pagination.pageSize,
      }
      if (filters.dateFrom) params.dateFrom = filters.dateFrom
      if (filters.dateTo) params.dateTo = filters.dateTo
      if (filters.tradeType && filters.tradeType !== 'all') params.type = filters.tradeType
      if (filters.status && filters.status !== 'all') params.status = filters.status
      if (filters.minAmount) params.minAmount = filters.minAmount
      if (filters.maxAmount) params.maxAmount = filters.maxAmount
      if (filters.keyword) params.keyword = filters.keyword

      // 暂存全量数据用于虚拟滚动（实际项目中应服务端分页）
      if (pagination.page <= 3) {
        const allRes: any = await get('/fund/transactions', { page: 1, pageSize: 1000, ...params })
        allData.value = allRes.data.items || []
      }

      const res: any = await get('/fund/transactions', params)
      const data = res.data
      transactions.value = data.items || []
      pagination.total = data.total
      pagination.totalPages = data.totalPages
    } catch (err: any) {
      console.error('获取交易流水失败:', err)
      transactions.value = []
    } finally {
      loading.value = false
    }
  }

  // ---- 筛选操作 ----

  function applyFilter() {
    pagination.page = 1
    scrollTop.value = 0
    fetchTransactions()
  }

  function resetFilter() {
    Object.assign(filters, defaultFilters)
    pagination.page = 1
    pagination.pageSize = 50
    scrollTop.value = 0
    fetchTransactions()
  }

  function onPageChange(page: number) {
    pagination.page = page
    scrollTop.value = 0
    fetchTransactions()
  }

  // ---- 虚拟滚动计算 ----

  /** 计算当前可见范围 */
  function getVisibleRange() {
    const { containerHeight, rowHeight, buffer } = scrollConfig
    const startIdx = Math.max(0, Math.floor(scrollTop.value / rowHeight) - buffer)
    const endIdx = Math.min(
      allData.value.length,
      Math.ceil((scrollTop.value + containerHeight) / rowHeight) + buffer
    )
    return { start: startIdx, end: endIdx }
  }

  /** 获取可见数据 */
  function getVisibleData(): TransactionItem[] {
    const { start, end } = getVisibleRange()
    return allData.value.slice(start, end)
  }

  /** 计算总内容高度（用于撑开滚动容器） */
  function getTotalHeight(): number {
    return allData.value.length * scrollConfig.rowHeight
  }

  /** 计算偏移量（用于 transform 定位） */
  function getOffsetY(): number {
    const { start } = getVisibleRange()
    return start * scrollConfig.rowHeight
  }

  function onScroll(event: Event) {
    const target = event.target as HTMLElement
    scrollTop.value = target.scrollTop
  }

  // ---- 导出 ----

  async function exportExcel() {
    try {
      const res: any = await post('/fund/transactions/export', { filters: { ...filters } })
      return res.data.exportId as string
    } catch (err: any) {
      console.error('发起导出失败:', err)
      throw err
    }
  }

  async function queryExportProgress(exportId: string): Promise<{ progress: number; status: string; fileName: string }> {
    const res: any = await get(`/fund/transactions/export/${exportId}`)
    return res.data
  }

  // ---- 初始化 ----

  restoreFiltersFromUrl()

  return {
    // 状态
    filters,
    pagination,
    transactions,
    loading,
    allData,
    scrollTop,
    scrollConfig,

    // 方法
    fetchTransactions,
    applyFilter,
    resetFilter,
    onPageChange,
    onScroll,
    getVisibleData,
    getTotalHeight,
    getOffsetY,
    exportExcel,
    queryExportProgress,
  }
}
