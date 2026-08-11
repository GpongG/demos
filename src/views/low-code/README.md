# 低代码活动页面配置平台

> **目录**
>
> - [📋 项目概述](#-项目概述)
> - [🎯 简历可用内容](#-简历可用内容)
>   - [项目描述](#项目描述)
>   - [技术栈](#技术栈)
>   - [项目职责](#项目职责)
> - [功能特性](#功能特性)
> - [功能实现详解](#功能实现详解)
>   - [🧩 组件面板](#-组件面板)
>   - [🖱 拖拽添加](#-拖拽添加)
>   - [✏️ 属性编辑](#-属性编辑)
>   - [🔄 排序](#-排序)
>   - [🔙 撤销/重做](#-撤销重做)
>   - [👁 实时预览](#-实时预览)
>   - [📋 JSON 导出](#-json-导出)
>   - [📥 JSON 导入](#-json-导入)
>   - [📄 示例加载](#-示例加载)
>   - [🎨 页面设置](#-页面设置)
> - [内置组件](#内置组件)
> - [架构设计](#架构设计)
>   - [设计模式](#设计模式)
>   - [核心数据结构](#核心数据结构)
>   - [文件结构](#文件结构)
> - [核心实现详解](#核心实现详解)
>   - [`useLowCodePage` Composable](#uselowcodepage-composable)
>   - [renderComponentPreview 策略分发](#rendercomponentpreview-策略分发)
>   - [三栏布局设计](#三栏布局设计)
> - [🐛 Bug 修复记录](#-bug-修复记录)
>   - [Bug 1: Composable 变量未解构](#bug-1-composable-变量未解构导致的运行时错误)
>   - [Bug 2: 简写 hex 颜色不兼容](#bug-2-input-typecolor-简写-hex-颜色不兼容)
> - [使用指南](#使用指南)
>   - [快速开始](#快速开始)
>   - [键盘快捷键](#键盘快捷键)
>   - [路由](#路由)
>   - [开发命令](#开发命令)

## 📋 项目概述

一个面向运营/市场团队的可视化活动页面搭建工具。通过拖拽组件、配置属性、实时预览的方式快速生成活动页面配置 JSON，无需开发介入即可完成简单活动页面的搭建。支持组件扩展、一键模板加载、配置导入/导出。

---

## 🎯 简历可用内容

### 项目描述

**低代码活动页面配置平台**是一个面向运营人员的前端可视化页面搭建工具，支持通过拖拽 9 种内置组件（标题、文本、图片、按钮、卡片、分割线、轮播、列表、表单）自由组合活动页面。提供所见即所得的属性编辑、移动端实时预览、一键 JSON 导入/导出等功能，将活动页面的上线周期从天级缩短到分钟级。

### 技术栈

| 分类 | 技术 |
|---|---|
| **框架** | Vue 3 (Composition API + `<script setup>`) |
| **语言** | TypeScript 5 |
| **构建** | Vite 5 |
| **路由** | Vue Router 4 (lazy loading) |
| **状态管理** | 自研 Composables（状态模式 + 备忘录模式） |
| **渲染** | Vue `h()` 函数（虚拟节点渲染策略模式） |
| **拖拽** | HTML5 Drag & Drop API |
| **样式** | 纯 CSS 变量 + 深色主题 + 响应式布局 |
| **代码质量** | ESLint + vue-tsc 类型检查 |
| **包管理** | pnpm |

### 项目职责

1. **架构设计**：基于 Vue 3 Composition API 设计低代码引擎核心架构，采用组合模式管理组件树、策略模式驱动多类型组件渲染、备忘录模式实现撤销/重做历史栈
2. **状态管理层**：开发 `useLowCodePage` composable，统一管理页面配置、组件实例树、选中态、拖拽态、50 步历史栈等复杂状态
3. **组件渲染引擎**：设计可扩展的组件注册表（`ComponentRegistry`）+ 策略分发器（`renderComponentPreview`），支持通过 `h()` 函数按组件类型动态渲染 9 种内置组件的预览
4. **交互开发**：实现拖拽添加/排序、属性面板双向绑定、实时预览、JSON 导入/导出、示例模板加载等核心交互
5. **性能优化**：使用 `shallowRef` + `triggerRef` 避免不必要的深层响应式追踪，历史快照使用 JSON 深拷贝控制内存占用
6. **Bug 修复与质量保障**：定位并修复 Vue 模板中 composable 未解构变量导致的运行时错误，确保零控制台警告

---

## 功能特性

| 功能 | 说明 | 实现详解 |
|---|---|---|
| 🧩 **组件面板** | 9 种内置组件，按 4 类分组（布局/内容/表单/媒体） | [查看](#-组件面板) |
| 🖱 **拖拽添加** | 从面板拖拽到画布，或点击组件自动添加到末尾 | [查看](#-拖拽添加) |
| ✏️ **属性编辑** | 选中组件后在右侧面板实时编辑 6 种类型属性（text/number/color/select/boolean/textarea） | [查看](#-属性编辑) |
| 🔄 **拖拽排序** | 画布中通过 ↑↓ 按钮调整组件顺序 | [查看](#-排序) |
| 🔙 **撤销/重做** | 支持 50 步历史回退，粘贴板级快照 | [查看](#-撤销重做) |
| 👁 **实时预览** | 一键切换移动端预览模式，模拟真实设备效果 | [查看](#-实时预览) |
| 📋 **JSON 导出** | 复制到剪贴板或下载 `.json` 文件 | [查看](#-json-导出) |
| 📥 **JSON 导入** | 粘贴 JSON 配置恢复页面，支持格式校验 | [查看](#-json-导入) |
| 📄 **示例加载** | 一键加载「夏日狂欢节」示例活动页面 | [查看](#-示例加载) |
| 🎨 **页面设置** | 自定义标题、描述、背景色（颜色选择器）、页面宽度（响应式/移动端/平板/桌面） | [查看](#-页面设置) |

---

## 功能实现详解

### 🧩 组件面板

组件面板由「组件模板注册表」驱动，采用**声明式配置**：每种组件的类型、名称、图标、分类和可配置属性都在 `componentRegistry` 中集中定义，新增组件只需注册一条模板，无需改动渲染逻辑。

```typescript
// useLowCodePage.ts — 组件模板注册表（节选）
const componentRegistry = ref<ComponentTemplate[]>([
  {
    type: 'header',          // 组件类型标识
    label: '标题',           // 面板显示名称
    icon: 'H',               // 图标
    category: 'content',     // 分类：layout | content | form | media
    props: [                 // 属性定义（属性面板据此动态生成表单）
      { key: 'text', label: '标题内容', type: 'text', defaultValue: '活动标题' },
      { key: 'level', label: '标题级别', type: 'select', defaultValue: 'h2', options: [...] },
      { key: 'color', label: '文字颜色', type: 'color', defaultValue: '#e0e0e0' },
    ],
    defaultProps: { text: '活动标题', level: 'h2', color: '#e0e0e0' }, // 添加时注入的默认属性
  },
  // ... 其余 8 种组件
])

// 按分类分组，驱动左侧面板的分类 Tab
const paletteByCategory = computed(() => {
  const map: Record<ComponentCategory, ComponentTemplate[]> = {
    layout: [], content: [], form: [], media: [],
  }
  for (const tpl of componentRegistry.value) {
    map[tpl.category].push(tpl)
  }
  return map
})
```

```vue
<!-- Demo.vue — 左侧面板渲染 -->
<div class="category-tabs">
  <button v-for="(_, cat) in paletteByCategory" :key="cat" @click="activeCategory = cat">
    {{ categoryLabels[cat] }}
  </button>
</div>
<div class="component-list">
  <div v-for="tpl in paletteByCategory[activeCategory]" :key="tpl.type"
       draggable="true" @dragstart="onDragStart(tpl.type)" @click="addComponent(tpl.type)">
    <span>{{ tpl.icon }}</span>
    <span>{{ tpl.label }}</span>
  </div>
</div>
```

### 🖱 拖拽添加

基于 **HTML5 Drag & Drop API** 实现拖拽添加，同时支持点击快速添加。核心思想是：拖拽时只记录组件类型，放到画布时统一走 `addComponent` 创建组件实例。

```typescript
// 拖拽开始：仅记录类型
function onDragStart(type: string) {
  dragType.value = type
}

// 添加组件：根据类型查找模板，注入默认属性，生成实例并选中
function addComponent(type: string, index?: number) {
  const template = componentRegistry.value.find(t => t.type === type)
  if (!template) return
  saveSnapshot()  // 记录历史，支持撤销
  const newComponent: PageComponent = {
    id: genId(),                     // cmp_0001 递增唯一 ID
    type,
    props: { ...template.defaultProps },  // 浅拷贝默认属性，避免共享引用
    children: [],
    parentId: null,
  }
  index !== undefined
    ? components.value.splice(index, 0, newComponent)  // 插入到指定位置
    : components.value.push(newComponent)              // 默认追加到末尾
  selectedId.value = newComponent.id
}
```

```vue
<!-- 画布作为放置区：@drop 触发添加 -->
<main class="canvas" @dragover.prevent="onDrop($event)" @drop="onDrop($event)">
  <!-- 画布内组件也支持拖拽排序（onDrop($event, comp.id)） -->
</main>
```

### ✏️ 属性编辑

选中组件后，右侧属性面板根据组件模板的 `props` 定义**动态生成表单**，支持 6 种控件类型：`text` / `number` / `color` / `select` / `boolean` / `textarea`。每次修改实时调用 `updateProp` 更新到组件实例，并通过 `triggerRef` 强制触发视图刷新。

```typescript
// 当前选中的组件（computed 派生，自动响应 selectedId 变化）
const selectedComponent = computed(() => {
  if (!selectedId.value) return null
  return components.value.find(c => c.id === selectedId.value) ?? null
})

// 更新属性：保存历史 → 修改 props → 手动触发更新
function updateProp(id: string, key: string, value: unknown) {
  const comp = components.value.find(c => c.id === id)
  if (!comp) return
  saveSnapshot()
  comp.props[key] = value
  triggerRef(components)  // 深层修改无法自动触发，手动通知
}
```

```vue
<!-- 属性面板：按 propDef.type 分发到不同控件 -->
<input  v-if="propDef.type === 'text'"     v-model="selectedComponent.props[propDef.key]" @input="updateProp(...)" />
<textarea v-else-if="propDef.type === 'textarea'" v-model="..." />
<input  v-else-if="propDef.type === 'number'" type="number" v-model.number="..." />
<input  v-else-if="propDef.type === 'color'" type="color" v-model="..." />
<select v-else-if="propDef.type === 'select'" v-model="...">
  <option v-for="opt in propDef.options" :value="opt.value">{{ opt.label }}</option>
</select>
<label v-else-if="propDef.type === 'boolean'">
  <input type="checkbox" :checked="..." @change="updateProp(...)" />
</label>
```

### 🔄 排序

提供上移/下移按钮，通过 `moveComponent` 在数组中重排组件。核心是**删除后插入的索引修正**（防止先删后插导致索引偏移）。

```typescript
// 移动组件：先 splice 取出，再插入目标位置
function moveComponent(fromId: string, toIndex: number) {
  saveSnapshot()
  const idx = components.value.findIndex(c => c.id === fromId)
  if (idx === -1) return
  const [item] = components.value.splice(idx, 1)
  const adjustedIndex = toIndex > idx ? toIndex - 1 : toIndex  // 索引修正
  components.value.splice(Math.max(0, Math.min(adjustedIndex, components.value.length)), 0, item)
  selectedId.value = item.id
}

function moveUp(id: string)   { const idx = components.value.findIndex(c => c.id === id); if (idx <= 0) return; moveComponent(id, idx - 1) }
function moveDown(id: string) { const idx = components.value.findIndex(c => c.id === id); if (idx === -1 || idx >= components.value.length - 1) return; moveComponent(id, idx + 2) }
```

```vue
<!-- 首/尾组件禁用对应按钮，通过 idx 判断 -->
<button :disabled="idx === 0" @click.stop="moveUp(comp.id)">↑</button>
<button :disabled="idx === components.length - 1" @click.stop="moveDown(comp.id)">↓</button>
```

### 🔙 撤销/重做

采用**备忘录模式（Memento）**：每次修改前将完整组件树深拷贝为快照压入 `undoStack`，撤销时从栈顶弹出恢复。双栈结构（`undoStack` + `redoStack`）天然支持撤销/重做切换，并限制栈深 50 步防止内存膨胀。

#### 破坏性操作（Destructive Operations）

**破坏性操作**是指会**不可逆地修改当前状态**、导致原状态无法从现场直接恢复的操作。这种操作**执行之前必须先保存快照**，否则一旦执行就无法回到原来的状态。

项目中所有会改变组件树的操作都属于破坏性操作，统一通过 `saveSnapshot()` 先行备份：

| 操作 | 调用处 | 是否保存快照 |
|---|---|---|
| 添加组件 | `addComponent()` | ✅ `saveSnapshot()` |
| 删除组件 | `removeComponent()` | ✅ `saveSnapshot()` |
| 修改属性 | `updateProp()` | ✅ `saveSnapshot()` |
| 移动排序 | `moveComponent()` | ✅ `saveSnapshot()` |
| 清空页面 | `clearPage()` | ✅ `saveSnapshot()` |
| 导入配置 | `importFromJson()` | ✅ `saveSnapshot()` |

**对比非破坏性操作**：像 `select()`（改变选中态）、`onDragStart()`（记录拖拽类型）、`onDragOver()`（改变拖拽悬停高亮）这类**不改动组件树数据**的操作不需要保存快照。

**为什么必须先保存？** 因为破坏性操作直接修改 `components.value`（`splice` / `push` / 改 `props`），执行后原数组即被覆盖，若不提前备份，撤销时便无从恢复。

```typescript
/** 保存历史快照（每次破坏性操作前调用） */
function saveSnapshot() {
  undoStack.value.push({
    components: JSON.parse(JSON.stringify(components.value)),  // 深拷贝快照
    nextId: nextId.value,  // 同步 ID 计数，避免撤销后 ID 冲突
  })
  redoStack.value = []     // 新操作会清空重做栈
  if (undoStack.value.length > 50) undoStack.value.shift()
}
```

#### 双栈数据结构（Dual-Stack）

双栈指**撤销栈（undoStack）+ 重做栈（redoStack）**，栈中每个元素都是一个**完整的状态快照**：

```typescript
/** 历史快照 */
interface Snapshot {
  components: PageComponent[]   // 组件树完整快照（深拷贝）
  nextId: number                // ID 计数器快照，防止撤销后 ID 冲突
}

// 双栈（均为 LIFO 后进先出结构：push 入栈、pop 出栈）
const undoStack = ref<Snapshot[]>([])  // 撤销栈：保存"过去"的状态
const redoStack = ref<Snapshot[]>([])  // 重做栈：保存"被撤销"的状态
```

**完整工作流程**：

```mermaid
sequenceDiagram
    participant U as undoStack
    participant C as 当前状态 components
    participant R as redoStack

    Note over U,R: 初始：U=[A], C=B, R=[]（已执行过 B 操作）
    Note over U,R: 再次执行破坏性操作 C：先 saveSnapshot()
    U->>U: push(B) → U=[A,B]
    U->>R: R=[]（清空重做栈）
    C->>C: components = C

    Note over U,R: 执行 撤销 undo()
    C->>R: push(当前C) → R=[C]
    U->>C: pop() → 取出B, components = B
    Note over U,R: 结果：U=[A], C=B, R=[C]

    Note over U,R: 执行 重做 redo()
    C->>U: push(当前B) → U=[A,B]
    R->>C: pop() → 取出C, components = C
    Note over U,R: 结果：U=[A,B], C=C, R=[]
```

**撤销与重做是对称操作**：

```typescript
/** 撤销：把当前状态压入 redo 栈，再从 undo 栈弹出恢复 */
function undo() {
  if (undoStack.value.length === 0) return
  redoStack.value.push({
    components: JSON.parse(JSON.stringify(components.value)),  // 当前状态 → 重做栈
    nextId: nextId.value,
  })
  const snapshot = undoStack.value.pop()!   // 过去状态 ← 撤销栈
  components.value = snapshot.components
  nextId.value = snapshot.nextId
  selectedId.value = null
}

/** 重做：与撤销对称 */
function redo() {
  if (redoStack.value.length === 0) return
  undoStack.value.push({
    components: JSON.parse(JSON.stringify(components.value)),  // 当前状态 → 撤销栈
    nextId: nextId.value,
  })
  const snapshot = redoStack.value.pop()!   // 被撤销状态 ← 重做栈
  components.value = snapshot.components
  nextId.value = snapshot.nextId
  selectedId.value = null
}
```

**双栈的三个关键规则**：

1. **对称转移**：撤销时当前状态移入 redo 栈，重做时当前状态移回 undo 栈——两个栈总在"交换快照"
2. **新操作清空重做栈**：一旦执行新的破坏性操作，`redoStack.value = []`，因为"分支历史"已无意义（标准编辑器行为，如 VS Code / PS）
3. **撤销栈有上限**：`if (undoStack.value.length > 50) undoStack.value.shift()`，丢弃最旧快照防止内存无限增长

**具体示例**：依次执行「添加标题 → 添加按钮 → 删除标题」

```
1. addComponent('header')   → undoStack=[快照0],     components=[标题],          redoStack=[]
2. addComponent('button')   → undoStack=[快照0,快照1], components=[标题,按钮],     redoStack=[]
3. removeComponent(标题)    → undoStack=[快照0,快照1,快照2], components=[按钮],   redoStack=[]（清空）
4. undo() 撤销删除          → undoStack=[快照0,快照1], components=[标题,按钮],    redoStack=[快照2]
5. undo() 撤销添加按钮      → undoStack=[快照0],     components=[标题],           redoStack=[快照1,快照2]
6. redo() 重做              → undoStack=[快照0,快照1], components=[标题,按钮],    redoStack=[快照2]
```

### 👁 实时预览

通过 `activeTab` 在编辑/预览/代码三种模式间切换。预览模式**复用同一套 `renderComponentPreview`** 渲染逻辑，并限制在移动端宽度（375px）内展示，模拟真实设备效果，真正做到「所见即所得」。

```vue
<!-- Tab 状态切换 -->
<button v-for="tab in tabs" :class="{ active: activeTab === tab.id }" @click="activeTab = tab.id">{{ tab.label }}</button>

<!-- 预览模式：复用渲染函数，嵌套于移动端宽度容器 -->
<div v-else-if="activeTab === 'preview'" class="preview-frame" :style="{ background: pageBgColor, maxWidth: pageWidth === '100%' ? '420px' : pageWidth + 'px' }">
  <header class="preview-header">
    <h1>{{ pageTitle }}</h1>
    <p>{{ pageDescription }}</p>
  </header>
  <div class="preview-body">
    <component v-for="comp in components" :is="renderComponentPreview(comp)" />
  </div>
</div>
```

### 📋 JSON 导出

`jsonOutput` 是一个 **computed**，组件树任何变化都会自动同步生成格式化的 JSON 配置，保证导出内容永远与画布一致。提供两种导出方式：复制到剪贴板、下载 `.json` 文件。

```typescript
// 实时 JSON 输出（2 空格缩进，便于 diff 与版本管理）
const jsonOutput = computed(() => JSON.stringify({
  title: pageTitle.value,
  description: pageDescription.value,
  backgroundColor: pageBgColor.value,
  components: components.value,
}, null, 2))

// 复制到剪贴板（含降级方案）
async function handleCopyJson() {
  try {
    await navigator.clipboard.writeText(jsonOutput.value)  // 现代浏览器优先
  } catch {
    const textarea = document.createElement('textarea')   // 降级：隐藏 textarea + execCommand
    textarea.value = jsonOutput.value
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
  }
}

// 下载为文件
function handleExportFile() {
  const blob = new Blob([jsonOutput.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${pageTitle.value || 'page-config'}.json`
  a.click()
  URL.revokeObjectURL(url)  // 释放对象 URL，避免内存泄漏
}
```

### 📥 JSON 导入

通过 `Teleport` 弹窗粘贴 JSON 配置。`importFromJson` 先解析校验结构，再还原页面配置，并**重新计算 `nextId`** 防止新增组件 ID 冲突，导入失败时给出明确错误提示。

```typescript
function importFromJson(json: string): boolean {
  try {
    const config = JSON.parse(json) as PageConfig
    if (!config.components || !Array.isArray(config.components)) return false  // 结构校验
    saveSnapshot()                       // 导入也可撤销
    pageTitle.value = config.title || '未命名页面'
    pageDescription.value = config.description || ''
    pageBgColor.value = config.backgroundColor || '#0f0f0f'
    components.value = config.components
    // 重新计算 nextId：扫描现有组件最大 ID + 1
    let maxId = 0
    for (const c of config.components) {
      const num = parseInt(c.id.replace('cmp_', ''), 10)
      if (!isNaN(num) && num > maxId) maxId = num
    }
    nextId.value = maxId + 1
    selectedId.value = null
    return true
  } catch {
    return false  // 解析失败返回 false，UI 层提示错误
  }
}
```

```vue
<!-- 导入弹窗：Teleport 到 body 渲染全局遮罩 -->
<Teleport to="body">
  <div v-if="showImportModal" class="modal-overlay" @click.self="showImportModal = false">
    <textarea v-model="importJsonText" placeholder="粘贴 JSON 配置..." />
    <p v-if="importError" class="import-error">{{ importError }}</p>
    <button @click="handleImport">导入</button>
  </div>
</Teleport>
```

### 📄 示例加载

`loadSample()` 通过**组合既有 API**（`addComponent` + `updateProp`）快速构建示例页面，无需额外的数据结构。示例页包含标题、轮播、分割线、卡片、按钮、文本等多种组件，用于演示组件组合与属性配置的效果。

```typescript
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
```

### 🎨 页面设置

页面级配置（标题、描述、背景色、宽度）独立于组件树，通过 `ref` 管理并与表单**双向绑定**，任何修改都会同步到画布、预览和 JSON 输出。

```typescript
// 页面配置状态
const pageTitle = ref('新年活动页')
const pageDescription = ref('新年促销活动，优惠多多')
const pageBgColor = ref('#0f0f0f')
const pageWidth = ref('100%')  // '100%' | '375' | '750' | '1200'
```

```vue
<!-- 页面标题栏：编辑模式顶部，v-model 双向绑定 -->
<div class="page-meta">
  <input v-model="pageTitle" placeholder="页面标题" />
  <input v-model="pageDescription" placeholder="页面描述（选填）" />
</div>

<!-- 页面设置面板：右侧底部 -->
<div class="global-config">
  <input v-model="pageBgColor" type="color" />
  <select v-model="pageWidth">
    <option value="100%">100%（自适应）</option>
    <option value="375">375px（移动端）</option>
    <option value="750">750px（平板）</option>
    <option value="1200">1200px（桌面）</option>
  </select>
</div>
```

---

## 内置组件

| 组件 | 图标 | 分类 | 可配置属性 |
|---|---|---|---|
| **标题** | H | 内容 | 内容、级别(H1~H3)、对齐、颜色、字号 |
| **文本** | T | 内容 | 内容、对齐、颜色、字号 |
| **列表** | ☰ | 内容 | 列表项、有序/无序、文字颜色 |
| **按钮** | ⊞ | 表单 | 文字、类型、链接、通栏、背景色 |
| **表单** | 📋 | 表单 | 字段列表(标签\|类型)、提交文字、按钮颜色 |
| **卡片** | ▢ | 布局 | 标题、内容、阴影(无/小/中/大)、背景色 |
| **分割线** | — | 布局 | 间距、颜色、样式(实线/虚线/点线) |
| **图片** | 🖼 | 媒体 | 地址、替代文本、宽高、圆角 |
| **轮播** | ◎ | 媒体 | 图片列表(逗号分隔)、切换间隔、高度、自动播放 |

---

## 架构设计

### 设计模式

| 模式 | 应用位置 | 说明 |
|---|---|---|
| **组合模式 (Composite)** | `useLowCodePage.ts` | 组件树 `PageComponent[]` 统一管理所有页面元素，每个组件实例具有相同的数据结构 |
| **策略模式 (Strategy)** | `Demo.vue` | `renderComponentPreview()` 根据 `comp.type` 分发到不同渲染逻辑 |
| **状态模式 (State)** | `useLowCodePage.ts` | `ref`/`computed` 统一管理组件树、选中态、拖拽态、历史栈 |
| **观察者模式 (Observer)** | `useLowCodePage.ts` | `computed` 响应式依赖追踪，属性变更自动同步画布预览与 JSON 输出 |
| **备忘录模式 (Memento)** | `useLowCodePage.ts` | `undoStack`/`redoStack` 快照实现撤销/重做，`Snapshot` 保存完整组件树状态 |
| **工厂模式 (Factory)** | `useLowCodePage.ts` | `genId()` 工厂方法生成唯一组件 ID，`componentRegistry` 组件模板注册表 |

### 核心数据结构

```typescript
/** 组件模板定义（组件面板中的元信息） */
interface ComponentTemplate {
  type: string                              // 组件类型标识
  label: string                             // 显示名称
  icon: string                              // 图标
  category: 'layout' | 'content' | 'form' | 'media'
  props: PropDefinition[]                   // 可配置属性定义列表
  defaultProps: Record<string, unknown>     // 默认属性值
}

/** 页面中的组件实例 */
interface PageComponent {
  id: string                                // 唯一标识 (cmp_0001)
  type: string                              // 组件类型
  props: Record<string, unknown>            // 当前属性值
  children: string[]                        // 子组件 ID 列表
  parentId: string | null
}

/** 历史快照 */
interface Snapshot {
  components: PageComponent[]
  nextId: number
}

/** 完整页面配置（JSON 导入/导出格式） */
interface PageConfig {
  title: string
  description: string
  backgroundColor: string
  components: PageComponent[]
}
```

### 文件结构

```
src/views/low-code/
├── Demo.vue              # 主视图：三栏编辑 + 预览 + JSON 代码
├── README.md             # 本文档

src/composables/
├── useLowCodePage.ts     # 核心状态管理 composable
```

---

## 核心实现详解

### `useLowCodePage` Composable

状态管理的核心，职责涵盖：

- **组件注册表**：`componentRegistry` 持有 9 种组件模板定义（类型、属性、默认值）
- **组件树管理**：`addComponent` / `removeComponent` / `moveComponent` 增删改操作
- **属性编辑**：`updateProp` 实时更新单个属性，通过 `triggerRef` 触发视图更新
- **选中管理**：`selectedId` / `selectedComponent` / `selectedIndex` 追踪当前选中组件
- **历史栈**：`undoStack` / `redoStack` 保存快照，每次修改前 `saveSnapshot()`，限制 50 步
- **拖拽处理**：`onDragStart` / `onDragOver` / `onDrop` 处理 HTML5 Drag & Drop 事件
- **导入导出**：`importFromJson` 校验并还原页面配置，`jsonOutput` computed 实时生成 JSON
- **示例加载**：`loadSample()` 快速构建包含多类型组件的示例页面

### renderComponentPreview 策略分发

使用 Vue `h()` 函数按组件类型动态渲染：

```typescript
function renderComponentPreview(comp: PageComponent) {
  switch (comp.type) {
    case 'header': return h('h2', { style: {...} }, comp.props.text)
    case 'card':   return h('div', { style: {...} }, [
                      h('h3', ..., comp.props.title),
                      h('p', ..., comp.props.content),
                    ])
    case 'carousel': return h('div', { ... }, [
                        ...images.map(src => h('img', { src })),
                        h('div', { ... }, indicators),
                      ])
    // ... 其他组件类型
  }
}
```

### 三栏布局设计

```
┌──────────────────────────────────────────────────────┐
│  ← 返回   低代码活动页面配置平台    📄示例 ↩撤销 ↪重做 📥导入 │
├────────┬─────────────────────────┬───────────────────┤
│ 组件面板│        画布             │    属性配置        │
│ ────── │  ┌───────────────────┐  │  标题内容: [____] │
│ ▦布局   │  │ 页面标题           │  │  标题级别: [▼h2] │
│ 📝内容  │  │ 页面描述           │  │  对齐方式: [▼居中]│
│ 📋表单  │  │ ┌───────────────┐ │  │  文字颜色: [■]   │
│ 🎨媒体  │  │ │ 组件1  ↑↓✕    │ │  │  字号: [24]     │
│         │  │ │ [组件预览]      │ │  ├───────────────────┤
│ [标题]  │  │ └───────────────┘ │  │  页面设置          │
│ [文本]  │  │ ┌───────────────┐ │  │  背景颜色: [■]    │
│ [图片]  │  │ │ 组件2  ↑↓✕    │ │  │  页面宽度: [▼100%]│
│  ...    │  │ │ [组件预览]      │ │  └───────────────────┘
│         │  │ └───────────────┘ │
└────────┴─────────────────────────┴───────────────────┘
```

---

## 🐛 Bug 修复记录

### Bug 1: Composable 变量未解构导致的运行时错误

**现象**：
```
[Vue warn]: Property "undoStack" was accessed during render but is not defined on instance.
TypeError: Cannot read properties of undefined (reading 'length')
    at Proxy._sfc_render (Demo.vue:412:36)
```

**根因分析**：
`Demo.vue` 的 `<script setup>` 中从 `useLowCodePage()` 解构变量时，遗漏了 4 个在模板中使用的属性：

| 遗漏变量 | 模板中用途 | 影响 |
|---|---|---|
| `undoStack` | 撤销按钮 `:disabled="undoStack.length === 0"` | 按钮状态计算异常 |
| `redoStack` | 重做按钮 `:disabled="redoStack.length === 0"` | 按钮状态计算异常 |
| `dragOverId` | 拖拽悬停高亮 `:class` 绑定 | CSS 类绑定报错 |
| `dragPosition` | 拖拽插入位置判断 `:class` 绑定 | CSS 类绑定报错 |

**修复方案**：
在解构语句中补充缺失变量，确保模板中引用的所有属性均来自 composable 返回值：

```typescript
// Before (缺失)
const { moveUp, moveDown, undo, redo, ... } = useLowCodePage()

// After (补全)
const { moveUp, moveDown, undoStack, redoStack, undo, redo,
        dragOverId, dragPosition, onDragStart, ... } = useLowCodePage()
```

**经验总结**：
- Vue 3 `<script setup>` 中，从 composable 解构的所有变量都会暴露给模板
- 模板中访问未解构的变量不会报编译错误，但运行时会是 `undefined`
- 排查此类问题的方法是查看 Vue DevTools 的警告信息，提及的"not defined on instance"属性就是解构遗漏的变量

### Bug 2: `<input type="color">` 简写 hex 颜色不兼容

**现象**：
```
The specified value "#666" does not conform to the required format. The format is "#rrggbb".
```

**根因分析**：
`loadSample()` 中示例文本组件的文字颜色设置为 `'#666'`（3 位简写），但原生 `<input type="color">` 只接受完整的 6 位十六进制格式 `#rrggbb`。

**修复方案**：
将示例颜色值从 `'#666'` 改为 `'#666666'`。

**经验总结**：
- `<input type="color">` 的 `value` 属性严格遵循 `#rrggbb` 格式
- CSS 中支持的简写 hex（如 `#666` 等效 `#666666`）在颜色选择器中不被接受
- 类似限制也存在于 `canvas` / `WebGL` 的颜色 API 中

---

## 使用指南

### 快速开始

1. 从左侧**组件面板**拖拽或点击添加组件到画布
2. 点击画布中的组件，在右侧**属性面板**编辑配置
3. 使用组件右上角的 **↑↓** 按钮调整顺序
4. 点击 **📄 示例** 一键加载示例页面
5. 切换到 **「预览」** Tab 查看移动端效果
6. 切换到 **「JSON 配置」** Tab 复制或导出配置

### 键盘快捷键

| 操作 | 快捷键 |
|---|---|
| 撤销 | Ctrl+Z |
| 重做 | Ctrl+Shift+Z |

### 路由

```
/low-code          → 低代码活动页面配置平台主页
/                   → 首页（卡片入口）
```

### 开发命令

```bash
# 启动开发服务器
pnpm dev

# 构建
pnpm build

# 类型检查
pnpm type-check
```
