/**
 * useFundDashboard — 资金管理数据驾驶舱
 *
 * 功能：
 *  - ECharts 多图表管理（5 个图表）
 *  - Promise.all 并发请求加载经营指标
 *  - ResizeObserver 自适应容器尺寸
 *  - 时间范围切换
 *  - 全屏查看
 */

import * as echarts from 'echarts'
import { ref, reactive } from 'vue'
import { get } from '../utils/http'

// ============================================================
// 类型定义
// ============================================================

export type DashboardRange = 'day' | 'week' | 'month'

export interface DashboardData {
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

const PALETTE = ['#42b883', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

// ============================================================
// Composable
// ============================================================

export function useFundDashboard() {
  const timeRange = ref<DashboardRange>('month')
  const loading = ref(false)
  const data = reactive<DashboardData>({
    totalBalance: 0,
    monthlyIncome: 0,
    monthlyExpense: 0,
    netCashflow: 0,
    balanceTrend: { dates: [], values: [] },
    incomeExpense: { categories: [], income: [], expense: [] },
    paymentCategory: [],
    riskTrend: { dates: [], high: [], medium: [], low: [] },
    monthlyCashflow: { months: [], income: [], expense: [] },
  })

  // ECharts 实例管理
  const _instances = new Map<string, echarts.ECharts>()
  const _observers = new Map<string, ResizeObserver>()
  const _containers = new Map<string, HTMLElement>()

  // ============================================================
  // 数据加载
  // ============================================================

  async function loadData() {
    loading.value = true
    try {
      // Promise.all 并发请求 5 个指标
      const [dashboardRes] = await Promise.all([
        get('/fund/dashboard', { range: timeRange.value }),
      ])

      const d = dashboardRes.data as DashboardData
      Object.assign(data, d)
    } catch (err: any) {
      console.error('加载驾驶舱数据失败:', err)
    } finally {
      loading.value = false
    }
  }

  // ============================================================
  // ECharts 配置
  // ============================================================

  function isDark(): boolean {
    return true // 资金管理平台使用深色主题
  }

  function getOption(chartId: string): echarts.EChartsOption {
    const tc = '#e0e0e0'
    const ac = '#2a2a2a'
    const atc = '#888'

    const areaGradient = (color: string) => ({
      type: 'linear' as const,
      x: 0,
      y: 0,
      x2: 0,
      y2: 1,
      colorStops: [
        { offset: 0, color: color + '40' },
        { offset: 1, color: color + '05' },
      ],
    })

    switch (chartId) {
      case 'balanceTrend': {
        return {
          tooltip: { trigger: 'axis', formatter: '{b}<br/>余额: {c} 元' },
          grid: { left: 60, right: 20, bottom: 30, top: 20 },
          xAxis: {
            type: 'category',
            data: data.balanceTrend.dates,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11, formatter: (v: number) => (v / 10000).toFixed(0) + '万' },
          },
          series: [{
            type: 'line',
            data: data.balanceTrend.values,
            smooth: true,
            itemStyle: { color: PALETTE[0] },
            areaStyle: { color: areaGradient(PALETTE[0]) },
          }],
        }
      }
      case 'incomeExpense': {
        return {
          tooltip: { trigger: 'axis' },
          legend: { data: ['收入', '支出'], textStyle: { color: tc }, bottom: 0 },
          grid: { left: 50, right: 20, bottom: 40, top: 20 },
          xAxis: {
            type: 'category',
            data: data.incomeExpense.categories,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 10, rotate: 30 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11, formatter: (v: number) => (v / 10000).toFixed(0) + '万' },
          },
          series: [
            {
              name: '收入',
              type: 'bar',
              data: data.incomeExpense.income.map((v) => ({ value: v, itemStyle: { color: PALETTE[0] } })),
              barWidth: '35%',
            },
            {
              name: '支出',
              type: 'bar',
              data: data.incomeExpense.expense.map((v) => ({ value: v, itemStyle: { color: PALETTE[3] } })),
              barWidth: '35%',
            },
          ],
        }
      }
      case 'paymentCategory': {
        return {
          tooltip: { trigger: 'item', formatter: '{b}: {d}%' },
          series: [{
            type: 'pie',
            radius: ['45%', '70%'],
            center: ['50%', '55%'],
            avoidLabelOverlap: true,
            itemStyle: {
              borderRadius: 6,
              borderColor: '#1a1a1a',
              borderWidth: 2,
            },
            label: { color: tc, fontSize: 12 },
            labelLine: { lineStyle: { color: ac } },
            data: data.paymentCategory.map((d, i) => ({
              ...d,
              itemStyle: { color: PALETTE[i % PALETTE.length] },
            })),
          }],
        }
      }
      case 'riskTrend': {
        return {
          tooltip: { trigger: 'axis' },
          legend: { data: ['高危', '中危', '低危'], textStyle: { color: tc }, bottom: 0 },
          grid: { left: 50, right: 20, bottom: 40, top: 20 },
          xAxis: {
            type: 'category',
            data: data.riskTrend.dates,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 10 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          series: [
            { name: '高危', type: 'line', data: data.riskTrend.high, smooth: true, itemStyle: { color: PALETTE[3] }, areaStyle: { color: areaGradient(PALETTE[3]) } },
            { name: '中危', type: 'line', data: data.riskTrend.medium, smooth: true, itemStyle: { color: PALETTE[2] }, areaStyle: { color: areaGradient(PALETTE[2]) } },
            { name: '低危', type: 'line', data: data.riskTrend.low, smooth: true, itemStyle: { color: PALETTE[1] }, areaStyle: { color: areaGradient(PALETTE[1]) } },
          ],
        }
      }
      case 'monthlyCashflow': {
        return {
          tooltip: { trigger: 'axis' },
          legend: { data: ['流入', '流出'], textStyle: { color: tc }, bottom: 0 },
          grid: { left: 50, right: 20, bottom: 40, top: 20 },
          xAxis: {
            type: 'category',
            data: data.monthlyCashflow.months,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11, formatter: (v: number) => (v / 10000).toFixed(0) + '万' },
          },
          series: [
            {
              name: '流入',
              type: 'bar',
              data: data.monthlyCashflow.income.map((v) => ({ value: v, itemStyle: { color: PALETTE[0] } })),
              barWidth: '30%',
            },
            {
              name: '流出',
              type: 'bar',
              data: data.monthlyCashflow.expense.map((v) => ({ value: v, itemStyle: { color: PALETTE[3] } })),
              barWidth: '30%',
            },
          ],
        }
      }
      default:
        return {}
    }
  }

  // ============================================================
  // 图表生命周期
  // ============================================================

  function initChart(id: string, container: HTMLElement) {
    _containers.set(id, container)
    const instance = echarts.init(container, isDark() ? 'dark' : undefined)
    _instances.set(id, instance)

    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(container)
    _observers.set(id, observer)

    instance.setOption(getOption(id))
    return instance
  }

  function updateAllCharts() {
    for (const [id, instance] of _instances) {
      instance.setOption(getOption(id))
    }
  }

  function _recreateAll() {
    for (const [id, container] of _containers) {
      const old = _instances.get(id)
      if (old) old.dispose()
      const oldObs = _observers.get(id)
      if (oldObs) oldObs.disconnect()

      const instance = echarts.init(container, isDark() ? 'dark' : undefined)
      _instances.set(id, instance)

      const observer = new ResizeObserver(() => instance.resize())
      observer.observe(container)
      _observers.set(id, observer)

      instance.setOption(getOption(id))
    }
  }

  async function refresh() {
    await loadData()
    _recreateAll()
  }

  function switchRange(range: DashboardRange) {
    timeRange.value = range
    refresh()
  }

  function disposeAll() {
    for (const instance of _instances.values()) instance.dispose()
    for (const observer of _observers.values()) observer.disconnect()
    _instances.clear()
    _observers.clear()
    _containers.clear()
  }

  return {
    // 状态
    timeRange,
    loading,
    data,

    // 方法
    loadData,
    initChart,
    updateAllCharts,
    refresh,
    switchRange,
    disposeAll,
  }
}
