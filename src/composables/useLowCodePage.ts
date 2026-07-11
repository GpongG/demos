/**
 * useLowCodePage — 低代码活动页面配置平台状态管理
 *
 * [状态模式 / State Pattern] 统一管理页面组件树、选中状态、属性编辑
 * [观察者模式 / Observer Pattern] 组件变更自动同步 JSON 输出与预览
 * [备忘录模式 / Memento Pattern] 撤销/重做历史栈
 */

import { ref, computed, watch, shallowRef, triggerRef } from 'vue'

// ======== 类型定义 ========

/** 组件分类 */
export type ComponentCategory = 'layout' | 'content' | 'form' | 'media'

/** 可配置属性定义 */
export interface PropDefinition {
  key: string
  label: string
  type: 'text' | 'number' | 'color' | 'select' | 'boolean' | 'textarea'
  defaultValue: unknown
  options?: { label: string; value: string }[]
}

/** 组件模板定义（组件面板中的元信息） */
export interface ComponentTemplate {
  type: string
  label: string
  icon: string
  category: ComponentCategory
  props: PropDefinition[]
  defaultProps: Record<string, unknown>
  defaultChildren?: string[]
}

/** 页面中的组件实例 */
export interface PageComponent {
  id: string
  type: string
  props: Record<string, unknown>
  children: string[]
  parentId: string | null
}

/** 页面配置 */
export interface PageConfig {
  title: string
  description: string
  backgroundColor: string
  components: PageComponent[]
}

/** 历史快照 */
interface Snapshot {
  components: PageComponent[]
  nextId: number
}

// ======== 组件模板注册表 ========

const componentRegistry = ref<ComponentTemplate[]>([
  {
    type: 'header',
    label: '标题',
    icon: 'H',
    category: 'content',
    props: [
      { key: 'text', label: '标题内容', type: 'text', defaultValue: '活动标题' },
      { key: 'level', label: '标题级别', type: 'select', defaultValue: 'h2', options: [
        { label: 'H1', value: 'h1' }, { label: 'H2', value: 'h2' }, { label: 'H3', value: 'h3' },
      ]},
      { key: 'align', label: '对齐方式', type: 'select', defaultValue: 'center', options: [
        { label: '左对齐', value: 'left' }, { label: '居中', value: 'center' }, { label: '右对齐', value: 'right' },
      ]},
      { key: 'color', label: '文字颜色', type: 'color', defaultValue: '#e0e0e0' },
      { key: 'fontSize', label: '字号', type: 'number', defaultValue: 24 },
    ],
    defaultProps: { text: '活动标题', level: 'h2', align: 'center', color: '#e0e0e0', fontSize: 24 },
  },
  {
    type: 'text',
    label: '文本',
    icon: 'T',
    category: 'content',
    props: [
      { key: 'content', label: '文本内容', type: 'textarea', defaultValue: '请输入文本内容' },
      { key: 'align', label: '对齐方式', type: 'select', defaultValue: 'left', options: [
        { label: '左对齐', value: 'left' }, { label: '居中', value: 'center' }, { label: '右对齐', value: 'right' },
      ]},
      { key: 'color', label: '文字颜色', type: 'color', defaultValue: '#b0b0b0' },
      { key: 'fontSize', label: '字号', type: 'number', defaultValue: 14 },
    ],
    defaultProps: { content: '请输入文本内容', align: 'left', color: '#b0b0b0', fontSize: 14 },
  },
  {
    type: 'image',
    label: '图片',
    icon: '🖼',
    category: 'media',
    props: [
      { key: 'src', label: '图片地址', type: 'text', defaultValue: 'https://picsum.photos/seed/default/400/200' },
      { key: 'alt', label: '替代文本', type: 'text', defaultValue: '图片描述' },
      { key: 'width', label: '宽度', type: 'text', defaultValue: '100%' },
      { key: 'height', label: '高度', type: 'text', defaultValue: 'auto' },
      { key: 'radius', label: '圆角', type: 'number', defaultValue: 8 },
    ],
    defaultProps: { src: 'https://picsum.photos/seed/default/400/200', alt: '图片描述', width: '100%', height: 'auto', radius: 8 },
  },
  {
    type: 'button',
    label: '按钮',
    icon: '⊞',
    category: 'form',
    props: [
      { key: 'text', label: '按钮文字', type: 'text', defaultValue: '立即参与' },
      { key: 'type', label: '按钮类型', type: 'select', defaultValue: 'primary', options: [
        { label: '主要', value: 'primary' }, { label: '次要', value: 'secondary' }, { label: '文字', value: 'text' },
      ]},
      { key: 'link', label: '跳转链接', type: 'text', defaultValue: '' },
      { key: 'fullWidth', label: '通栏宽度', type: 'boolean', defaultValue: true },
      { key: 'bgColor', label: '背景色', type: 'color', defaultValue: '#42b883' },
    ],
    defaultProps: { text: '立即参与', type: 'primary', link: '', fullWidth: true, bgColor: '#42b883' },
  },
  {
    type: 'card',
    label: '卡片',
    icon: '▢',
    category: 'layout',
    props: [
      { key: 'title', label: '卡片标题', type: 'text', defaultValue: '卡片标题' },
      { key: 'content', label: '卡片内容', type: 'textarea', defaultValue: '卡片描述内容' },
      { key: 'shadow', label: '阴影', type: 'select', defaultValue: 'medium', options: [
        { label: '无', value: 'none' }, { label: '小', value: 'small' }, { label: '中', value: 'medium' }, { label: '大', value: 'large' },
      ]},
      { key: 'bgColor', label: '背景色', type: 'color', defaultValue: '#1a1a1a' },
    ],
    defaultProps: { title: '卡片标题', content: '卡片描述内容', shadow: 'medium', bgColor: '#1a1a1a' },
  },
  {
    type: 'divider',
    label: '分割线',
    icon: '—',
    category: 'layout',
    props: [
      { key: 'margin', label: '间距', type: 'number', defaultValue: 16 },
      { key: 'color', label: '颜色', type: 'color', defaultValue: '#2a2a2a' },
      { key: 'style', label: '样式', type: 'select', defaultValue: 'solid', options: [
        { label: '实线', value: 'solid' }, { label: '虚线', value: 'dashed' }, { label: '点线', value: 'dotted' },
      ]},
    ],
    defaultProps: { margin: 16, color: '#2a2a2a', style: 'solid' },
  },
  {
    type: 'carousel',
    label: '轮播',
    icon: '◎',
    category: 'media',
    props: [
      { key: 'images', label: '图片列表（逗号分隔）', type: 'text', defaultValue: 'https://picsum.photos/seed/1/600/300,https://picsum.photos/seed/2/600/300,https://picsum.photos/seed/3/600/300' },
      { key: 'interval', label: '切换间隔(ms)', type: 'number', defaultValue: 3000 },
      { key: 'height', label: '高度', type: 'number', defaultValue: 250 },
      { key: 'autoPlay', label: '自动播放', type: 'boolean', defaultValue: true },
    ],
    defaultProps: { images: 'https://picsum.photos/seed/1/600/300,https://picsum.photos/seed/2/600/300,https://picsum.photos/seed/3/600/300', interval: 3000, height: 250, autoPlay: true },
  },
  {
    type: 'list',
    label: '列表',
    icon: '☰',
    category: 'content',
    props: [
      { key: 'items', label: '列表项（每行一项）', type: 'textarea', defaultValue: '选项一\n选项二\n选项三' },
      { key: 'type', label: '列表样式', type: 'select', defaultValue: 'unordered', options: [
        { label: '无序', value: 'unordered' }, { label: '有序', value: 'ordered' },
      ]},
      { key: 'color', label: '文字颜色', type: 'color', defaultValue: '#e0e0e0' },
    ],
    defaultProps: { items: '选项一\n选项二\n选项三', type: 'unordered', color: '#e0e0e0' },
  },
  {
    type: 'form',
    label: '表单',
    icon: '📋',
    category: 'form',
    props: [
      { key: 'fields', label: '字段列表（每行一项: 标签|类型）', type: 'textarea', defaultValue: '姓名|text\n电话|tel\n备注|textarea' },
      { key: 'submitText', label: '提交按钮文字', type: 'text', defaultValue: '提交' },
      { key: 'submitColor', label: '提交按钮颜色', type: 'color', defaultValue: '#42b883' },
    ],
    defaultProps: { fields: '姓名|text\n电话|tel\n备注|textarea', submitText: '提交', submitColor: '#42b883' },
  },
])

// ======== 低代码页面状态 ========

export function useLowCodePage() {
  // ---- 页面配置 ----
  const pageTitle = ref('新年活动页')
  const pageDescription = ref('新年促销活动，优惠多多')
  const pageBgColor = ref('#0f0f0f')
  const pageWidth = ref('100%')

  // ---- 组件树 ----
  const components = ref<PageComponent[]>([])
  const nextId = ref(1)

  // ---- 选中状态 ----
  const selectedId = ref<string | null>(null)

  // ---- 拖拽状态 ----
  const dragType = ref<string | null>(null)
  const dragOverId = ref<string | null>(null)
  const dragPosition = ref<'before' | 'after'>('after')

  // ---- 历史栈（撤销/重做） ----
  const undoStack = ref<Snapshot[]>([])
  const redoStack = ref<Snapshot[]>([])

  // ---- 计算属性 ----

  const selectedComponent = computed(() => {
    if (!selectedId.value) return null
    return components.value.find(c => c.id === selectedId.value) ?? null
  })

  const selectedIndex = computed(() => {
    if (!selectedId.value) return -1
    return components.value.findIndex(c => c.id === selectedId.value)
  })

  /** 按分类分组的组件面板 */
  const paletteByCategory = computed(() => {
    const map: Record<ComponentCategory, ComponentTemplate[]> = {
      layout: [],
      content: [],
      form: [],
      media: [],
    }
    for (const tpl of componentRegistry.value) {
      map[tpl.category].push(tpl)
    }
    return map
  })

  /** JSON 输出 */
  const jsonOutput = computed(() => {
    const config: PageConfig = {
      title: pageTitle.value,
      description: pageDescription.value,
      backgroundColor: pageBgColor.value,
      components: components.value,
    }
    return JSON.stringify(config, null, 2)
  })

  // ---- 方法 ----

  /** 生成唯一 ID */
  function genId(): string {
    return `cmp_${String(nextId.value++).padStart(4, '0')}`
  }

  /** 保存历史快照 */
  function saveSnapshot() {
    undoStack.value.push({
      components: JSON.parse(JSON.stringify(components.value)),
      nextId: nextId.value,
    })
    redoStack.value = []
    // 限制历史栈大小
    if (undoStack.value.length > 50) {
      undoStack.value.shift()
    }
  }

  /** 添加组件 */
  function addComponent(type: string, index?: number) {
    const template = componentRegistry.value.find(t => t.type === type)
    if (!template) return

    saveSnapshot()
    const newComponent: PageComponent = {
      id: genId(),
      type,
      props: { ...template.defaultProps },
      children: template.defaultChildren ?? [],
      parentId: null,
    }

    if (index !== undefined && index >= 0 && index <= components.value.length) {
      components.value.splice(index, 0, newComponent)
    } else {
      components.value.push(newComponent)
    }
    selectedId.value = newComponent.id
  }

  /** 删除组件 */
  function removeComponent(id: string) {
    saveSnapshot()
    const idx = components.value.findIndex(c => c.id === id)
    if (idx === -1) return
    components.value.splice(idx, 1)
    if (selectedId.value === id) {
      selectedId.value = components.value.length > 0
        ? components.value[Math.min(idx, components.value.length - 1)].id
        : null
    }
  }

  /** 更新组件属性 */
  function updateProp(id: string, key: string, value: unknown) {
    const comp = components.value.find(c => c.id === id)
    if (!comp) return
    saveSnapshot()
    comp.props[key] = value
    triggerRef(components)
  }

  /** 选中组件 */
  function select(id: string | null) {
    selectedId.value = id
  }

  /** 移动组件位置 */
  function moveComponent(fromId: string, toIndex: number) {
    saveSnapshot()
    const idx = components.value.findIndex(c => c.id === fromId)
    if (idx === -1) return

    const [item] = components.value.splice(idx, 1)
    const adjustedIndex = toIndex > idx ? toIndex - 1 : toIndex
    components.value.splice(Math.max(0, Math.min(adjustedIndex, components.value.length)), 0, item)
    selectedId.value = item.id
  }

  /** 上移 */
  function moveUp(id: string) {
    const idx = components.value.findIndex(c => c.id === id)
    if (idx <= 0) return
    moveComponent(id, idx - 1)
  }

  /** 下移 */
  function moveDown(id: string) {
    const idx = components.value.findIndex(c => c.id === id)
    if (idx === -1 || idx >= components.value.length - 1) return
    moveComponent(id, idx + 2)
  }

  /** 撤销 */
  function undo() {
    if (undoStack.value.length === 0) return
    redoStack.value.push({
      components: JSON.parse(JSON.stringify(components.value)),
      nextId: nextId.value,
    })
    const snapshot = undoStack.value.pop()!
    components.value = snapshot.components
    nextId.value = snapshot.nextId
    selectedId.value = null
  }

  /** 重做 */
  function redo() {
    if (redoStack.value.length === 0) return
    undoStack.value.push({
      components: JSON.parse(JSON.stringify(components.value)),
      nextId: nextId.value,
    })
    const snapshot = redoStack.value.pop()!
    components.value = snapshot.components
    nextId.value = snapshot.nextId
    selectedId.value = null
  }

  /** 清空页面 */
  function clearPage() {
    saveSnapshot()
    components.value = []
    selectedId.value = null
  }

  /** 从 JSON 导入 */
  function importFromJson(json: string): boolean {
    try {
      const config = JSON.parse(json) as PageConfig
      if (!config.components || !Array.isArray(config.components)) return false
      saveSnapshot()
      pageTitle.value = config.title || '未命名页面'
      pageDescription.value = config.description || ''
      pageBgColor.value = config.backgroundColor || '#0f0f0f'
      components.value = config.components
      // 重新计算 nextId
      let maxId = 0
      for (const c of config.components) {
        const num = parseInt(c.id.replace('cmp_', ''), 10)
        if (!isNaN(num) && num > maxId) maxId = num
      }
      nextId.value = maxId + 1
      selectedId.value = null
      return true
    } catch {
      return false
    }
  }

  /** 加载示例页面 */
  function loadSample() {
    clearPage()
    pageTitle.value = '夏日狂欢节'
    pageDescription.value = '清凉一夏，好礼不停'
    pageBgColor.value = '#0a1628'

    addComponent('header')
    updateProp(components.value[0].id, 'text', '🎉 夏日狂欢节')
    updateProp(components.value[0].id, 'fontSize', 32)
    updateProp(components.value[0].id, 'color', '#42b883')

    addComponent('carousel')

    addComponent('divider')
    updateProp(components.value[2].id, 'margin', 24)

    addComponent('card')
    updateProp(components.value[3].id, 'title', '活动规则')
    updateProp(components.value[3].id, 'content', '活动期间，每日登录即可参与抽奖，分享好友可额外获得抽奖机会。')

    addComponent('divider')

    addComponent('button')
    updateProp(components.value[5].id, 'text', '立即参与抽奖')
    updateProp(components.value[5].id, 'bgColor', '#e06c75')

    addComponent('text')
    updateProp(components.value[6].id, 'content', '* 最终解释权归主办方所有')
    updateProp(components.value[6].id, 'fontSize', 12)
    updateProp(components.value[6].id, 'color', '#666666')
    updateProp(components.value[6].id, 'align', 'center')
  }

  // ---- 拖拽处理 ----

  function onDragStart(type: string) {
    dragType.value = type
  }

  function onDragEnd() {
    dragType.value = null
    dragOverId.value = null
  }

  function onDragOver(e: DragEvent, id: string) {
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    dragOverId.value = id
    // 判断拖放位置（上半部分 before，下半部分 after）
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const midY = rect.top + rect.height / 2
    dragPosition.value = e.clientY < midY ? 'before' : 'after'
  }

  function onDrop(e: DragEvent, targetId?: string) {
    e.preventDefault()
    const type = dragType.value
    if (!type) return

    if (targetId) {
      const idx = components.value.findIndex(c => c.id === targetId)
      if (idx !== -1) {
        const insertAt = dragPosition.value === 'before' ? idx : idx + 1
        addComponent(type, insertAt)
      }
    } else {
      addComponent(type)
    }
    dragType.value = null
    dragOverId.value = null
  }

  /** 获取组件模板 */
  function getTemplate(type: string): ComponentTemplate | undefined {
    return componentRegistry.value.find(t => t.type === type)
  }

  return {
    // 状态
    pageTitle,
    pageDescription,
    pageBgColor,
    pageWidth,
    components,
    selectedId,
    selectedComponent,
    selectedIndex,
    dragType,
    dragOverId,
    dragPosition,
    undoStack,
    redoStack,
    componentRegistry,
    paletteByCategory,
    jsonOutput,

    // 方法
    addComponent,
    removeComponent,
    updateProp,
    select,
    moveComponent,
    moveUp,
    moveDown,
    undo,
    redo,
    clearPage,
    importFromJson,
    loadSample,
    getTemplate,

    // 拖拽
    onDragStart,
    onDragEnd,
    onDragOver,
    onDrop,
  }
}
