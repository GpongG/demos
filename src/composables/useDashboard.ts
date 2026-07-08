import * as echarts from 'echarts'
import { ref, reactive } from 'vue'

export type TimeRange = '7d' | '30d' | '90d'
export type Theme = 'dark' | 'light'

interface MockData {
  dates: string[]
  amounts: number[]
  categories: string[]
  categoryAmounts: number[]
  pieData: { name: string; value: number }[]
  months: string[]
  growthRates: number[]
  radarIndicators: { name: string; max: number }[]
  radarValues: number[]
}

const PALETTE = ['#42b883', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

function generateMockData(range: TimeRange): MockData {
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
  const now = new Date()

  const dates: string[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    dates.push(`${d.getMonth() + 1}/${d.getDate()}`)
  }

  const amounts = dates.map(() => Math.round(3000 + Math.random() * 7000))

  const categories = ['电子产品', '服装鞋帽', '食品饮料', '家居用品', '图书文具']
  const multiplier = range === '7d' ? 1 : range === '30d' ? 4 : 12
  const categoryAmounts = categories.map(() => Math.round((200 + Math.random() * 800) * multiplier))

  const pieData = categories.map((name) => ({
    name,
    value: +(Math.random() * 20 + 5).toFixed(1),
  }))

  const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
  const displayMonths = months.slice(0, now.getMonth() + 1)
  const growthRates = displayMonths.map(() => +(Math.random() * 30 - 5).toFixed(1))

  const radarIndicators = [
    { name: '活跃度', max: 100 },
    { name: '留存率', max: 100 },
    { name: '转化率', max: 100 },
    { name: '满意度', max: 100 },
    { name: '复购率', max: 100 },
    { name: '覆盖度', max: 100 },
  ]
  const radarValues = radarIndicators.map(() => Math.round(40 + Math.random() * 50))

  return {
    dates,
    amounts,
    categories,
    categoryAmounts,
    pieData,
    months: displayMonths,
    growthRates,
    radarIndicators,
    radarValues,
  }
}

export function useDashboard() {
  const timeRange = ref<TimeRange>('30d')
  const theme = ref<Theme>('dark')
  const fullscreenChart = ref<string | null>(null)
  const chartTypes = reactive<Record<string, 'line' | 'bar'>>({
    salesTrend: 'line',
    categorySales: 'bar',
  })
  const data: MockData = reactive(generateMockData('30d'))

  const _instances = new Map<string, echarts.ECharts>()
  const _observers = new Map<string, ResizeObserver>()
  const _containers = new Map<string, HTMLElement>()

  function getOption(id: string): echarts.EChartsOption {
    const isDark = theme.value === 'dark'
    const tc = isDark ? '#e0e0e0' : '#333'
    const ac = isDark ? '#2a2a2a' : '#e0e0e0'
    const atc = isDark ? '#888' : '#999'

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

    switch (id) {
      case 'salesTrend': {
        const type = chartTypes.salesTrend
        return {
          tooltip: { trigger: 'axis' },
          grid: { left: 50, right: 20, bottom: 30, top: 20 },
          xAxis: {
            type: 'category',
            data: data.dates,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          series: [{
            type,
            data: data.amounts,
            smooth: type === 'line',
            itemStyle: { color: PALETTE[0] },
            areaStyle: type === 'line' ? { color: areaGradient(PALETTE[0]) } : undefined,
          }],
        }
      }
      case 'categorySales': {
        const type = chartTypes.categorySales
        return {
          tooltip: { trigger: 'axis' },
          grid: { left: 50, right: 20, bottom: 30, top: 20 },
          xAxis: {
            type: 'category',
            data: data.categories,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          series: [{
            type,
            data: data.categoryAmounts.map((v, i) => ({
              value: v,
              itemStyle: { color: PALETTE[i % PALETTE.length] },
            })),
            ...(type === 'line' ? { smooth: true } : {}),
          }],
        }
      }
      case 'marketShare': {
        return {
          tooltip: { trigger: 'item', formatter: '{b}: {d}%' },
          series: [{
            type: 'pie',
            radius: ['40%', '70%'],
            center: ['50%', '55%'],
            avoidLabelOverlap: true,
            itemStyle: {
              borderRadius: 6,
              borderColor: isDark ? '#1a1a1a' : '#fff',
              borderWidth: 2,
            },
            label: { color: tc, fontSize: 12 },
            labelLine: { lineStyle: { color: ac } },
            data: data.pieData.map((d, i) => ({
              ...d,
              itemStyle: { color: PALETTE[i % PALETTE.length] },
            })),
          }],
        }
      }
      case 'monthlyGrowth': {
        return {
          tooltip: { trigger: 'axis', formatter: '{b}<br/>增长率: {c}%' },
          grid: { left: 50, right: 20, bottom: 30, top: 20 },
          xAxis: {
            type: 'category',
            data: data.months,
            axisLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11 },
          },
          yAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: ac } },
            axisLabel: { color: atc, fontSize: 11, formatter: '{value}%' },
          },
          series: [{
            type: 'line',
            data: data.growthRates,
            smooth: true,
            itemStyle: { color: PALETTE[2] },
            areaStyle: { color: areaGradient(PALETTE[2]) },
          }],
        }
      }
      case 'userProfile': {
        return {
          tooltip: {},
          radar: {
            indicator: data.radarIndicators,
            radius: '65%',
            axisName: { color: tc, fontSize: 12 },
            splitArea: {
              areaStyle: { color: isDark ? ['#1a1a1a', '#222'] : ['#f5f5f5', '#eee'] },
            },
            axisLine: { lineStyle: { color: ac } },
            splitLine: { lineStyle: { color: ac } },
          },
          series: [{
            type: 'radar',
            data: [{
              value: data.radarValues,
              areaStyle: { color: PALETTE[4] + '30' },
              lineStyle: { color: PALETTE[4], width: 2 },
              itemStyle: { color: PALETTE[4] },
            }],
          }],
        }
      }
      default:
        return {}
    }
  }

  function initChart(id: string, container: HTMLElement) {
    _containers.set(id, container)
    const instance = echarts.init(container, isDark() ? 'dark' : undefined)
    _instances.set(id, instance)

    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(container)
    _observers.set(id, observer)

    instance.setOption(getOption(id))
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

  function switchTimeRange(range: TimeRange) {
    timeRange.value = range
    Object.assign(data, generateMockData(range))
    _recreateAll()
  }

  function switchTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    _recreateAll()
  }

  function toggleChartType(id: string) {
    if (id !== 'salesTrend' && id !== 'categorySales') return
    chartTypes[id] = chartTypes[id] === 'line' ? 'bar' : 'line'
    const instance = _instances.get(id)
    if (instance) {
      instance.setOption(getOption(id))
    }
  }

  function openFullscreen(id: string) {
    fullscreenChart.value = id
  }

  function closeFullscreen() {
    const inst = _instances.get('__fullscreen__')
    if (inst) {
      inst.dispose()
      _instances.delete('__fullscreen__')
    }
    const obs = _observers.get('__fullscreen__')
    if (obs) {
      obs.disconnect()
      _observers.delete('__fullscreen__')
    }
    _containers.delete('__fullscreen__')
    fullscreenChart.value = null
  }

  function refresh() {
    Object.assign(data, generateMockData(timeRange.value))
    _recreateAll()
  }

  function initFullscreen(id: string, container: HTMLElement) {
    _containers.set('__fullscreen__', container)
    const instance = echarts.init(container, isDark() ? 'dark' : undefined)
    _instances.set('__fullscreen__', instance)

    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(container)
    _observers.set('__fullscreen__', observer)

    instance.setOption(getOption(id))
  }

  function disposeAll() {
    for (const instance of _instances.values()) instance.dispose()
    for (const observer of _observers.values()) observer.disconnect()
    _instances.clear()
    _observers.clear()
    _containers.clear()
  }

  function isDark() {
    return theme.value === 'dark'
  }

  return {
    timeRange,
    theme,
    fullscreenChart,
    chartTypes,
    data,
    initChart,
    switchTimeRange,
    switchTheme,
    toggleChartType,
    openFullscreen,
    closeFullscreen,
    refresh,
    initFullscreen,
    disposeAll,
  }
}
