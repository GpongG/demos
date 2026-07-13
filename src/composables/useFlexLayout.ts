/**
 * Flexbox 布局演示 — 状态管理 Composable
 *
 * 管理三个 Tab 的响应式状态：
 *   1. 弹性项目 — 每个 item 的 grow / shrink / basis / alignSelf / order
 *   2. 排列对齐 — container 的 direction / wrap / justify / align / gap
 *   3. 常见布局 — 4 种布局模式（圣杯 / 导航栏 / 卡片网格 / 粘性底部）
 */

import { reactive, computed } from 'vue'

// ============================================================================
// 类型定义
// ============================================================================

export interface FlexItem {
  id: number
  label: string
  color: string
  grow: number
  shrink: number
  basis: string
  alignSelf: string
  order: number
}

export interface ContainerProps {
  direction: string
  wrap: string
  justify: string
  align: string
  gap: number
}

export type LayoutMode = 'holy-grail' | 'navbar' | 'card-grid' | 'sticky-footer'

// ============================================================================
// 默认值
// ============================================================================

const DEFAULT_ITEMS: FlexItem[] = [
  { id: 1, label: 'A', color: '#42b883', grow: 1, shrink: 1, basis: 'auto', alignSelf: 'auto', order: 0 },
  { id: 2, label: 'B', color: '#61afef', grow: 1, shrink: 1, basis: 'auto', alignSelf: 'auto', order: 0 },
  { id: 3, label: 'C', color: '#e5c07b', grow: 1, shrink: 1, basis: 'auto', alignSelf: 'auto', order: 0 },
  { id: 4, label: 'D', color: '#e06c75', grow: 1, shrink: 1, basis: 'auto', alignSelf: 'auto', order: 0 },
]

const DEFAULT_CONTAINER: ContainerProps = {
  direction: 'row',
  wrap: 'nowrap',
  justify: 'flex-start',
  align: 'stretch',
  gap: 8,
}

// ============================================================================
// 对齐标签映射
// ============================================================================

export const justifyOptions = [
  { value: 'flex-start', label: 'flex-start' },
  { value: 'center', label: 'center' },
  { value: 'flex-end', label: 'flex-end' },
  { value: 'space-between', label: 'space-between' },
  { value: 'space-around', label: 'space-around' },
  { value: 'space-evenly', label: 'space-evenly' },
]

export const alignOptions = [
  { value: 'stretch', label: 'stretch' },
  { value: 'flex-start', label: 'flex-start' },
  { value: 'center', label: 'center' },
  { value: 'flex-end', label: 'flex-end' },
  { value: 'baseline', label: 'baseline' },
]

export const directionOptions = [
  { value: 'row', label: 'row' },
  { value: 'row-reverse', label: 'row-reverse' },
  { value: 'column', label: 'column' },
  { value: 'column-reverse', label: 'column-reverse' },
]

export const wrapOptions = [
  { value: 'nowrap', label: 'nowrap' },
  { value: 'wrap', label: 'wrap' },
  { value: 'wrap-reverse', label: 'wrap-reverse' },
]

export const alignSelfOptions = [
  { value: 'auto', label: 'auto' },
  ...alignOptions,
]

export const basisOptions = [
  { value: 'auto', label: 'auto' },
  { value: '0', label: '0' },
  { value: '50px', label: '50px' },
  { value: '100px', label: '100px' },
  { value: '200px', label: '200px' },
]

// ============================================================================
// Composable
// ============================================================================

export function useFlexLayout() {
  // ---- 状态 ----

  const activeTab = reactive({ value: 0 })

  const items = reactive<FlexItem[]>(
    DEFAULT_ITEMS.map((item) => ({ ...item })),
  )

  const container = reactive<ContainerProps>({ ...DEFAULT_CONTAINER })

  // 常见布局状态
  const activeLayout = reactive({ value: 'holy-grail' as LayoutMode })

  // ---- 计算属性 ----

  const containerStyle = computed<Record<string, string | number>>(() => ({
    display: 'flex',
    flexDirection: container.direction,
    flexWrap: container.wrap,
    justifyContent: container.justify,
    alignItems: container.align,
    gap: `${container.gap}px`,
  }))

  const itemStyles = computed(() =>
    items.map((item) => ({
      flexGrow: item.grow,
      flexShrink: item.shrink,
      flexBasis: item.basis,
      alignSelf: item.alignSelf === 'auto' ? undefined : item.alignSelf,
      order: item.order,
    })),
  )

  /** Tab 1: 弹性项目 CSS 代码片段 */
  const itemCssText = computed(() => {
    const lines: string[] = []
    items.forEach((item) => {
      lines.push(`/* Item ${item.label} */`)
      const rules: string[] = []
      if (item.grow !== 1) rules.push(`  flex-grow: ${item.grow};`)
      if (item.shrink !== 1) rules.push(`  flex-shrink: ${item.shrink};`)
      if (item.basis !== 'auto') rules.push(`  flex-basis: ${item.basis};`)
      if (item.alignSelf !== 'auto') rules.push(`  align-self: ${item.alignSelf};`)
      if (item.order !== 0) rules.push(`  order: ${item.order};`)
      if (rules.length === 0) rules.push('  /* 默认值 */')
      lines.push(...rules)
      lines.push('')
    })
    return lines.join('\n')
  })

  /** Tab 2: 排列对齐 CSS 代码片段 */
  const containerCssText = computed(() => {
    const rules: string[] = []
    rules.push(`display: flex;`)
    if (container.direction !== 'row') rules.push(`flex-direction: ${container.direction};`)
    if (container.wrap !== 'nowrap') rules.push(`flex-wrap: ${container.wrap};`)
    if (container.justify !== 'flex-start') rules.push(`justify-content: ${container.justify};`)
    if (container.align !== 'stretch') rules.push(`align-items: ${container.align};`)
    if (container.gap !== 0) rules.push(`gap: ${container.gap}px;`)
    return rules.join('\n')
  })

  // ---- 方法 ----

  function resetItems() {
    DEFAULT_ITEMS.forEach((d, i) => {
      items[i].grow = d.grow
      items[i].shrink = d.shrink
      items[i].basis = d.basis
      items[i].alignSelf = d.alignSelf
      items[i].order = d.order
    })
  }

  function resetContainer() {
    Object.assign(container, DEFAULT_CONTAINER)
  }

  function setTab(index: number) {
    activeTab.value = index
  }

  function setLayout(mode: LayoutMode) {
    activeLayout.value = mode
  }

  return {
    activeTab,
    items,
    container,
    activeLayout,
    containerStyle,
    itemStyles,
    itemCssText,
    containerCssText,
    resetItems,
    resetContainer,
    setTab,
    setLayout,
  }
}

// ============================================================================
// Flex 缩写预设数据
// ============================================================================

export interface FlexShorthandExample {
  id: string
  label: string
  shorthand: string
  expanded: string
  description: string
  items: { grow: number; shrink: number; basis: string; color: string; label: string }[]
}

export const SHORTHAND_EXAMPLES: FlexShorthandExample[] = [
  {
    id: 'flex-1',
    label: 'flex: 1',
    shorthand: '1',
    expanded: 'flex: 1 1 0%',
    description:
      '等分剩余空间。所有项目均匀分配容器剩余空间，宽度由容器尺寸决定，与内容无关。最常用的 flex 写法。',
    items: [
      { grow: 1, shrink: 1, basis: '0%', color: '#42b883', label: '1' },
      { grow: 1, shrink: 1, basis: '0%', color: '#61afef', label: '1' },
      { grow: 1, shrink: 1, basis: '0%', color: '#e5c07b', label: '1' },
    ],
  },
  {
    id: 'flex-auto',
    label: 'flex: auto',
    shorthand: 'auto',
    expanded: 'flex: 1 1 auto',
    description:
      '可伸缩，基准尺寸基于内容。项目先按内容宽度排列，剩余空间再按比例分配。适合内容不固定的场景。',
    items: [
      { grow: 1, shrink: 1, basis: 'auto', color: '#42b883', label: '内容' },
      { grow: 1, shrink: 1, basis: 'auto', color: '#61afef', label: '较长内容' },
      { grow: 1, shrink: 1, basis: 'auto', color: '#e5c07b', label: '短' },
    ],
  },
  {
    id: 'flex-none',
    label: 'flex: none',
    shorthand: 'none',
    expanded: 'flex: 0 0 auto',
    description:
      '不伸缩，保持内容原始尺寸。项目尺寸完全由自身内容决定，适合图标、按钮等固定尺寸元素。',
    items: [
      { grow: 0, shrink: 0, basis: 'auto', color: '#e06c75', label: '固定' },
      { grow: 0, shrink: 0, basis: 'auto', color: '#c678dd', label: '尺寸' },
      { grow: 0, shrink: 0, basis: 'auto', color: '#56b6c2', label: '不变' },
    ],
  },
  {
    id: 'flex-0',
    label: 'flex: 0',
    shorthand: '0',
    expanded: 'flex: 0 1 0%',
    description:
      '不增长，可收缩，基准为 0。flex 单值语法中 <number> 代表 grow，shrink 默认为 1。与 flex: none（0 0 auto）的区别在于 basis 为 0%，且可以收缩。',
    items: [
      { grow: 0, shrink: 1, basis: '0%', color: '#e06c75', label: 'A' },
      { grow: 0, shrink: 1, basis: '0%', color: '#c678dd', label: 'B' },
      { grow: 0, shrink: 1, basis: '0%', color: '#56b6c2', label: 'C' },
    ],
  },
  {
    id: 'flex-fixed',
    label: 'flex: 0 0 100px',
    shorthand: '0 0 100px',
    expanded: 'flex: 0 0 100px',
    description:
      '固定宽度 100px。项目不增长、不收缩，始终保持 100px 宽度。适合侧边栏、标签等固定尺寸元素。',
    items: [
      { grow: 0, shrink: 0, basis: '100px', color: '#e06c75', label: '100px' },
      { grow: 0, shrink: 0, basis: '100px', color: '#c678dd', label: '100px' },
      { grow: 0, shrink: 0, basis: '100px', color: '#56b6c2', label: '100px' },
    ],
  },
  {
    id: 'flex-grow-fixed',
    label: 'flex: 1 0 200px',
    shorthand: '1 0 200px',
    expanded: 'flex: 1 0 200px',
    description:
      '可增长，初始 200px，不收缩。项目至少 200px 宽，有剩余空间时等分增长。适合卡片、列表项等需要最小尺寸的场景。',
    items: [
      { grow: 1, shrink: 0, basis: '200px', color: '#42b883', label: '≥200px' },
      { grow: 1, shrink: 0, basis: '200px', color: '#61afef', label: '≥200px' },
      { grow: 1, shrink: 0, basis: '200px', color: '#e5c07b', label: '≥200px' },
    ],
  },
  {
    id: 'flex-shrink-fixed',
    label: 'flex: 0 1 200px',
    shorthand: '0 1 200px',
    expanded: 'flex: 0 1 200px',
    description:
      '可收缩，初始 200px，不增长。项目初始 200px，空间不足时可缩小，但不会超过 200px。',
    items: [
      { grow: 0, shrink: 1, basis: '200px', color: '#e06c75', label: '≤200px' },
      { grow: 0, shrink: 1, basis: '200px', color: '#c678dd', label: '≤200px' },
      { grow: 0, shrink: 1, basis: '200px', color: '#56b6c2', label: '≤200px' },
    ],
  },
]
