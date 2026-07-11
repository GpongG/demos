# 低代码活动页面配置平台

> **目录**
>
> - [📋 项目概述](#-项目概述)
> - [🎯 简历可用内容](#-简历可用内容)
>   - [项目描述](#项目描述)
>   - [技术栈](#技术栈)
>   - [项目职责](#项目职责)
> - [功能特性](#功能特性)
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

| 功能 | 说明 |
|---|---|
| 🧩 **组件面板** | 9 种内置组件，按 4 类分组（布局/内容/表单/媒体） |
| 🖱 **拖拽添加** | 从面板拖拽到画布，或点击组件自动添加到末尾 |
| ✏️ **属性编辑** | 选中组件后在右侧面板实时编辑 6 种类型属性（text/number/color/select/boolean/textarea） |
| 🔄 **拖拽排序** | 画布中通过 ↑↓ 按钮调整组件顺序 |
| 🔙 **撤销/重做** | 支持 50 步历史回退，粘贴板级快照 |
| 👁 **实时预览** | 一键切换移动端预览模式，模拟真实设备效果 |
| 📋 **JSON 导出** | 复制到剪贴板或下载 `.json` 文件 |
| 📥 **JSON 导入** | 粘贴 JSON 配置恢复页面，支持格式校验 |
| 📄 **示例加载** | 一键加载「夏日狂欢节」示例活动页面 |
| 🎨 **页面设置** | 自定义标题、描述、背景色（颜色选择器）、页面宽度（响应式/移动端/平板/桌面） |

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
