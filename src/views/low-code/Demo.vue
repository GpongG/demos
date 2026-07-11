<script setup lang="ts">
/**
 * Demo — 低代码活动页面配置平台
 *
 * 可视化拖拽搭建活动页面，所见即所得配置组件属性，一键导出 JSON 配置
 *
 * [组合模式 / Composite Pattern] 组件树统一管理所有页面元素
 * [策略模式 / Strategy Pattern] 不同组件类型对应不同的渲染策略
 * [观察者模式 / Observer Pattern] 属性变更自动同步画布预览
 */

import { ref, computed, nextTick } from 'vue'
import { useLowCodePage, type ComponentCategory } from '../../composables/useLowCodePage'

const {
  pageTitle,
  pageDescription,
  pageBgColor,
  pageWidth,
  components,
  selectedId,
  selectedComponent,
  componentRegistry,
  paletteByCategory,
  jsonOutput,
  addComponent,
  removeComponent,
  updateProp,
  select,
  moveUp,
  moveDown,
  undoStack,
  redoStack,
  undo,
  redo,
  clearPage,
  importFromJson,
  loadSample,
  getTemplate,
  dragOverId,
  dragPosition,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
} = useLowCodePage()

// ======== UI 状态 ========

const activeTab = ref<'edit' | 'preview' | 'code'>('edit')
const showImportModal = ref(false)
const importJsonText = ref('')
const importError = ref('')
const copied = ref(false)

const categoryLabels: Record<ComponentCategory, string> = {
  layout: '布局组件',
  content: '内容组件',
  form: '表单组件',
  media: '媒体组件',
}

const categoryIcons: Record<ComponentCategory, string> = {
  layout: '▦',
  content: '📝',
  form: '📋',
  media: '🎨',
}

const activeCategory = ref<ComponentCategory>('content')

// ======== 操作 ========

function handleImport() {
  importError.value = ''
  const success = importFromJson(importJsonText.value)
  if (success) {
    showImportModal.value = false
    importJsonText.value = ''
    activeTab.value = 'edit'
  } else {
    importError.value = 'JSON 格式无效，请检查后重试'
  }
}

function handleClear() {
  if (components.value.length === 0) return
  if (confirm('确定清空当前页面吗？')) {
    clearPage()
  }
}

async function handleCopyJson() {
  try {
    await navigator.clipboard.writeText(jsonOutput.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  } catch {
    // fallback
    const textarea = document.createElement('textarea')
    textarea.value = jsonOutput.value
    document.body.appendChild(textarea)
    textarea.select()
    document.execCommand('copy')
    document.body.removeChild(textarea)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  }
}

function handleExportFile() {
  const blob = new Blob([jsonOutput.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${pageTitle.value || 'page-config'}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// ======== 组件渲染 ========

function renderComponentPreview(comp: typeof components.value[number]) {
  const tpl = getTemplate(comp.type)
  if (!tpl) return null

  switch (comp.type) {
    case 'header': {
      const level = (comp.props.level as string) || 'h2'
      const tag = level as 'h1' | 'h2' | 'h3'
      return h(tag, {
        style: {
          textAlign: comp.props.align as string,
          color: comp.props.color as string,
          fontSize: `${comp.props.fontSize}px`,
          margin: '0',
        },
      }, comp.props.text as string)
    }
    case 'text':
      return h('p', {
        style: {
          textAlign: comp.props.align as string,
          color: comp.props.color as string,
          fontSize: `${comp.props.fontSize}px`,
          margin: '0',
          whiteSpace: 'pre-wrap',
        },
      }, comp.props.content as string)
    case 'image':
      return h('img', {
        src: comp.props.src as string,
        alt: comp.props.alt as string,
        style: {
          width: comp.props.width as string,
          height: comp.props.height as string,
          borderRadius: `${comp.props.radius}px`,
          display: 'block',
          objectFit: 'cover',
        },
      })
    case 'button':
      return h('button', {
        style: {
          padding: '12px 24px',
          background: comp.props.bgColor as string,
          color: '#fff',
          border: 'none',
          borderRadius: '8px',
          fontSize: '16px',
          cursor: 'pointer',
          width: (comp.props.fullWidth as boolean) ? '100%' : 'auto',
        },
      }, comp.props.text as string)
    case 'card':
      return h('div', {
        style: {
          background: comp.props.bgColor as string,
          borderRadius: '12px',
          padding: '20px',
          boxShadow: comp.props.shadow === 'none' ? 'none'
            : comp.props.shadow === 'small' ? '0 2px 8px rgba(0,0,0,0.2)'
            : comp.props.shadow === 'large' ? '0 8px 32px rgba(0,0,0,0.4)'
            : '0 4px 16px rgba(0,0,0,0.3)',
        },
      }, [
        h('h3', { style: { margin: '0 0 8px', fontSize: '18px', color: '#e0e0e0' } }, comp.props.title as string),
        h('p', { style: { margin: '0', fontSize: '14px', color: '#b0b0b0', lineHeight: '1.6' } }, comp.props.content as string),
      ])
    case 'divider':
      return h('hr', {
        style: {
          margin: `${comp.props.margin}px 0`,
          border: 'none',
          borderTop: `1px ${comp.props.style as string} ${comp.props.color as string}`,
        },
      })
    case 'carousel': {
      const images = (comp.props.images as string || '').split(',').map(s => s.trim()).filter(Boolean)
      return h('div', {
        style: {
          position: 'relative',
          height: `${comp.props.height}px`,
          overflow: 'hidden',
          borderRadius: '8px',
          background: '#1a1a1a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        },
      }, [
        h('div', {
          style: {
            display: 'flex',
            gap: '8px',
            overflow: 'hidden',
            width: '100%',
            height: '100%',
            position: 'relative',
          },
        }, images.map((src, i) =>
          h('img', {
            key: i,
            src,
            style: {
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              position: 'absolute',
              left: `${i * 100}%`,
              transition: 'left 0.5s',
            },
          })
        )),
        h('div', {
          style: {
            position: 'absolute',
            bottom: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '6px',
          },
        }, images.map((_, i) =>
          h('span', {
            key: i,
            style: {
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: i === 0 ? '#42b883' : 'rgba(255,255,255,0.4)',
              display: 'inline-block',
            },
          })
        )),
      ])
    }
    case 'list': {
      const items = (comp.props.items as string || '').split('\n').filter(Boolean)
      const tag = comp.props.type === 'ordered' ? 'ol' : 'ul'
      return h(tag, {
        style: {
          color: comp.props.color as string,
          margin: '0',
          paddingLeft: '20px',
          fontSize: '14px',
          lineHeight: '2',
        },
      }, items.map(item => h('li', null, item)))
    }
    case 'form': {
      const fields = (comp.props.fields as string || '').split('\n').filter(Boolean)
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, [
        ...fields.map(line => {
          const [label, type = 'text'] = line.split('|').map(s => s.trim())
          return h('div', { key: label, style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, [
            h('label', { style: { fontSize: '13px', color: '#b0b0b0' } }, label),
            type === 'textarea'
              ? h('textarea', { style: inputStyle, rows: 3 })
              : h('input', { style: inputStyle, type, placeholder: `请输入${label}` }),
          ])
        }),
        h('button', {
          style: {
            padding: '10px',
            background: comp.props.submitColor as string,
            color: '#fff',
            border: 'none',
            borderRadius: '6px',
            fontSize: '14px',
            cursor: 'pointer',
            marginTop: '4px',
          },
        }, comp.props.submitText as string),
      ])
    }
    default:
      return h('div', { style: { padding: '12px', color: '#888', textAlign: 'center' } }, `未知组件: ${comp.type}`)
  }
}

const inputStyle = {
  padding: '8px 12px',
  background: '#2a2a2a',
  border: '1px solid #3a3a3a',
  borderRadius: '6px',
  color: '#e0e0e0',
  fontSize: '13px',
  outline: 'none',
  width: '100%' as const,
  boxSizing: 'border-box' as const,
}

import { h } from 'vue'
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>低代码活动页面配置平台</h1>
      <div class="header-actions">
        <button class="btn" @click="loadSample" title="加载示例">📄 示例</button>
        <button class="btn" :disabled="undoStack.length === 0" @click="undo" title="撤销 (Ctrl+Z)">↩ 撤销</button>
        <button class="btn" :disabled="redoStack.length === 0" @click="redo" title="重做 (Ctrl+Shift+Z)">↪ 重做</button>
        <button class="btn" @click="showImportModal = true">📥 导入</button>
      </div>
    </header>

    <!-- Tab 切换 -->
    <div class="tabs">
      <button
        v-for="tab in ([
          { id: 'edit', label: '编辑' },
          { id: 'preview', label: '预览' },
          { id: 'code', label: 'JSON 配置' },
        ] as const)"
        :key="tab.id"
        class="tab"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- ========== 编辑模式 ========== -->
    <div v-if="activeTab === 'edit'" class="editor-layout">
      <!-- 左侧：组件面板 -->
      <aside class="panel panel-left">
        <h3 class="panel-title">组件面板</h3>
        <div class="category-tabs">
          <button
            v-for="(_, cat) in paletteByCategory"
            :key="cat"
            class="cat-tab"
            :class="{ active: activeCategory === cat }"
            @click="activeCategory = cat"
          >
            <span class="cat-icon">{{ categoryIcons[cat] }}</span>
            <span class="cat-label">{{ categoryLabels[cat] }}</span>
          </button>
        </div>
        <div class="component-list">
          <div
            v-for="tpl in paletteByCategory[activeCategory]"
            :key="tpl.type"
            class="component-item"
            draggable="true"
            @dragstart="onDragStart(tpl.type)"
            @dragend="onDragEnd"
            @click="addComponent(tpl.type)"
          >
            <span class="cmp-icon">{{ tpl.icon }}</span>
            <span class="cmp-label">{{ tpl.label }}</span>
          </div>
        </div>
      </aside>

      <!-- 中间：画布 -->
      <main
        class="canvas"
        @dragover.prevent="onDrop($event)"
        @drop="onDrop($event)"
      >
        <!-- 页面标题栏 -->
        <div class="page-meta">
          <input
            v-model="pageTitle"
            class="page-title-input"
            placeholder="页面标题"
          />
          <input
            v-model="pageDescription"
            class="page-desc-input"
            placeholder="页面描述（选填）"
          />
        </div>

        <!-- 画布区域 -->
        <div
          class="canvas-area"
          :style="{
            background: pageBgColor,
            maxWidth: pageWidth === '100%' ? '100%' : pageWidth + 'px',
          }"
        >
          <div
            v-if="components.length === 0"
            class="canvas-empty"
            @dragover.prevent
            @drop="onDrop($event)"
          >
            <div class="empty-icon">📦</div>
            <p>从左侧面板拖拽组件到此处</p>
            <p class="empty-hint">或点击组件自动添加</p>
          </div>

          <div v-else class="canvas-components">
            <div
              v-for="(comp, idx) in components"
              :key="comp.id"
              class="canvas-component"
              :class="{
                selected: selectedId === comp.id,
                'drag-over': dragOverId === comp.id,
                'drag-before': dragOverId === comp.id && dragPosition === 'before',
                'drag-after': dragOverId === comp.id && dragPosition === 'after',
              }"
              @click.stop="select(comp.id)"
              @dragover="onDragOver($event, comp.id)"
              @dragenter.prevent
              @drop.stop="onDrop($event, comp.id)"
            >
              <div class="comp-toolbar">
                <span class="comp-type-badge">{{ getTemplate(comp.type)?.label || comp.type }}</span>
                <div class="comp-actions">
                  <button
                    class="icon-btn"
                    :disabled="idx === 0"
                    title="上移"
                    @click.stop="moveUp(comp.id)"
                  >↑</button>
                  <button
                    class="icon-btn"
                    :disabled="idx === components.length - 1"
                    title="下移"
                    @click.stop="moveDown(comp.id)"
                  >↓</button>
                  <button
                    class="icon-btn danger"
                    title="删除"
                    @click.stop="removeComponent(comp.id)"
                  >✕</button>
                </div>
              </div>
              <div class="comp-preview">
                <component :is="renderComponentPreview(comp)" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <!-- 右侧：属性面板 -->
      <aside class="panel panel-right">
        <h3 class="panel-title">属性配置</h3>
        <div v-if="!selectedComponent" class="no-selection">
          <p>请选择一个组件</p>
          <p class="hint">点击画布中的组件进行配置</p>
        </div>
        <div v-else class="prop-editor">
          <div class="prop-header">
            <span class="prop-cmp-name">{{ getTemplate(selectedComponent.type)?.label || selectedComponent.type }}</span>
          </div>
          <div class="prop-fields">
            <div
              v-for="propDef in (getTemplate(selectedComponent.type)?.props || [])"
              :key="propDef.key"
              class="prop-field"
            >
              <label class="prop-label">{{ propDef.label }}</label>

              <!-- text -->
              <input
                v-if="propDef.type === 'text'"
                v-model="selectedComponent.props[propDef.key]"
                class="prop-input"
                @input="updateProp(selectedComponent.id, propDef.key, (($event.target as HTMLInputElement).value))"
              />

              <!-- textarea -->
              <textarea
                v-else-if="propDef.type === 'textarea'"
                v-model="selectedComponent.props[propDef.key]"
                class="prop-input prop-textarea"
                rows="3"
                @input="updateProp(selectedComponent.id, propDef.key, (($event.target as HTMLTextAreaElement).value))"
              ></textarea>

              <!-- number -->
              <input
                v-else-if="propDef.type === 'number'"
                v-model.number="selectedComponent.props[propDef.key]"
                class="prop-input"
                type="number"
                @input="updateProp(selectedComponent.id, propDef.key, Number(($event.target as HTMLInputElement).value))"
              />

              <!-- color -->
              <div v-else-if="propDef.type === 'color'" class="color-picker-row">
                <input
                  v-model="selectedComponent.props[propDef.key]"
                  class="color-input"
                  type="color"
                  @input="updateProp(selectedComponent.id, propDef.key, ($event.target as HTMLInputElement).value)"
                />
                <span class="color-value">{{ selectedComponent.props[propDef.key] as string }}</span>
              </div>

              <!-- select -->
              <select
                v-else-if="propDef.type === 'select'"
                v-model="selectedComponent.props[propDef.key]"
                class="prop-input prop-select"
                @change="updateProp(selectedComponent.id, propDef.key, ($event.target as HTMLSelectElement).value)"
              >
                <option
                  v-for="opt in (propDef.options || [])"
                  :key="opt.value"
                  :value="opt.value"
                >{{ opt.label }}</option>
              </select>

              <!-- boolean -->
              <label v-else-if="propDef.type === 'boolean'" class="prop-toggle">
                <input
                  type="checkbox"
                  :checked="selectedComponent.props[propDef.key] as boolean"
                  @change="updateProp(selectedComponent.id, propDef.key, ($event.target as HTMLInputElement).checked)"
                />
                <span class="toggle-label">{{ (selectedComponent.props[propDef.key] as boolean) ? '是' : '否' }}</span>
              </label>
            </div>
          </div>
          <button class="btn btn-danger" @click="removeComponent(selectedComponent.id)">
            ✕ 删除此组件
          </button>
        </div>

        <!-- 页面全局配置 -->
        <div class="global-config">
          <h4 class="panel-subtitle">页面设置</h4>
          <div class="prop-field">
            <label class="prop-label">背景颜色</label>
            <div class="color-picker-row">
              <input v-model="pageBgColor" type="color" class="color-input" />
              <span class="color-value">{{ pageBgColor }}</span>
            </div>
          </div>
          <div class="prop-field">
            <label class="prop-label">页面宽度</label>
            <select v-model="pageWidth" class="prop-input prop-select">
              <option value="100%">100%（自适应）</option>
              <option value="375">375px（移动端）</option>
              <option value="750">750px（平板）</option>
              <option value="1200">1200px（桌面）</option>
            </select>
          </div>
        </div>
      </aside>
    </div>

    <!-- ========== 预览模式 ========== -->
    <div v-else-if="activeTab === 'preview'" class="preview-mode">
      <div
        class="preview-frame"
        :style="{
          background: pageBgColor,
          maxWidth: pageWidth === '100%' ? '420px' : pageWidth + 'px',
        }"
      >
        <header class="preview-header" v-if="pageTitle">
          <h1 v-if="pageTitle" class="preview-title">{{ pageTitle }}</h1>
          <p v-if="pageDescription" class="preview-desc">{{ pageDescription }}</p>
        </header>
        <div class="preview-body">
          <div v-if="components.length === 0" class="preview-empty">
            页面暂无内容
          </div>
          <div
            v-for="comp in components"
            :key="comp.id"
            class="preview-item"
          >
            <component :is="renderComponentPreview(comp)" />
          </div>
        </div>
      </div>
    </div>

    <!-- ========== 代码模式 ========== -->
    <div v-else-if="activeTab === 'code'" class="code-mode">
      <div class="code-toolbar">
        <span class="code-info">组件数量: {{ components.length }}</span>
        <div class="code-actions">
          <button class="btn" @click="handleCopyJson">
            {{ copied ? '✓ 已复制' : '📋 复制' }}
          </button>
          <button class="btn" @click="handleExportFile">💾 导出文件</button>
          <button class="btn btn-danger" @click="handleClear">🗑 清空</button>
        </div>
      </div>
      <pre class="code-output"><code>{{ jsonOutput }}</code></pre>
    </div>

    <!-- ========== 导入弹窗 ========== -->
    <Teleport to="body">
      <div v-if="showImportModal" class="modal-overlay" @click.self="showImportModal = false">
        <div class="modal">
          <div class="modal-header">
            <h3>导入 JSON 配置</h3>
            <button class="icon-btn" @click="showImportModal = false">✕</button>
          </div>
          <div class="modal-body">
            <textarea
              v-model="importJsonText"
              class="import-textarea"
              placeholder="粘贴 JSON 配置..."
              rows="10"
            ></textarea>
            <p v-if="importError" class="import-error">{{ importError }}</p>
          </div>
          <div class="modal-footer">
            <button class="btn" @click="showImportModal = false">取消</button>
            <button class="btn btn-primary" @click="handleImport">导入</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* ======== 布局 ======== */

.editor-layout {
  display: grid;
  grid-template-columns: 200px 1fr 280px;
  gap: 12px;
  height: calc(100vh - 160px);
  min-height: 500px;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow-y: auto;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  margin: 0;
}

.panel-subtitle {
  font-size: 13px;
  font-weight: 600;
  margin: 0 0 8px;
  color: var(--text-muted);
}

/* ======== 左侧面板 ======== */

.panel-left {
  display: flex;
  flex-direction: column;
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 8px;
  border-bottom: 1px solid var(--border);
}

.cat-tab {
  flex: 1;
  min-width: fit-content;
  padding: 6px 8px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  color: var(--text-muted);
  font-size: 11px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;
}

.cat-tab:hover {
  background: rgba(66, 184, 131, 0.1);
  color: var(--text);
}

.cat-tab.active {
  background: rgba(66, 184, 131, 0.15);
  border-color: var(--primary);
  color: var(--primary);
}

.cat-icon {
  font-size: 14px;
}

.component-list {
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.component-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: grab;
  transition: all 0.15s;
  user-select: none;
}

.component-item:hover {
  border-color: var(--primary);
  background: rgba(66, 184, 131, 0.08);
}

.component-item:active {
  cursor: grabbing;
  transform: scale(0.97);
}

.cmp-icon {
  font-size: 16px;
  width: 24px;
  text-align: center;
}

.cmp-label {
  font-size: 13px;
  color: var(--text);
}

/* ======== 画布 ======== */

.canvas {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow-y: auto;
  padding: 16px;
}

.page-meta {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.page-title-input {
  background: transparent;
  border: none;
  color: var(--text);
  font-size: 20px;
  font-weight: 700;
  outline: none;
  padding: 4px 0;
}

.page-title-input::placeholder {
  color: var(--text-muted);
}

.page-desc-input {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 14px;
  outline: none;
  padding: 2px 0;
}

.page-desc-input::placeholder {
  color: #555;
}

.canvas-area {
  min-height: 300px;
  border-radius: 8px;
  padding: 16px;
  transition: background 0.3s;
}

.canvas-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  border: 2px dashed var(--border);
  border-radius: 8px;
  color: var(--text-muted);
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 12px;
  opacity: 0.5;
}

.empty-hint {
  font-size: 12px;
  margin-top: 4px;
  opacity: 0.6;
}

.canvas-components {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.canvas-component {
  border: 2px solid transparent;
  border-radius: 8px;
  padding: 8px;
  transition: all 0.15s;
  position: relative;
}

.canvas-component:hover {
  border-color: rgba(66, 184, 131, 0.3);
}

.canvas-component.selected {
  border-color: var(--primary);
  background: rgba(66, 184, 131, 0.05);
}

.canvas-component.drag-over.drag-before {
  border-top-color: var(--primary);
  border-top-width: 3px;
}

.canvas-component.drag-over.drag-after {
  border-bottom-color: var(--primary);
  border-bottom-width: 3px;
}

.comp-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.comp-type-badge {
  font-size: 11px;
  padding: 2px 8px;
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
  border-radius: 4px;
}

.comp-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.15s;
}

.canvas-component:hover .comp-actions {
  opacity: 1;
}

.icon-btn {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}

.icon-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text);
}

.icon-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.icon-btn.danger:hover {
  color: var(--danger);
  border-color: var(--danger);
}

.comp-preview {
  pointer-events: none;
  min-height: 20px;
}

.comp-preview :deep(img) {
  max-width: 100%;
  border-radius: 6px;
}

.comp-preview :deep(button) {
  pointer-events: none;
}

/* ======== 右侧面板 ======== */

.panel-right {
  display: flex;
  flex-direction: column;
}

.no-selection {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-muted);
  font-size: 14px;
}

.no-selection .hint {
  font-size: 12px;
  margin-top: 4px;
  opacity: 0.6;
}

.prop-editor {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.prop-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.prop-cmp-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary);
}

.prop-fields {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.prop-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.prop-label {
  font-size: 12px;
  color: var(--text-muted);
}

.prop-input {
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s;
}

.prop-input:focus {
  border-color: var(--primary);
}

.prop-textarea {
  resize: vertical;
  min-height: 60px;
  font-family: inherit;
}

.prop-select {
  cursor: pointer;
}

.prop-select option {
  background: #1a1a1a;
  color: #e0e0e0;
}

.color-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-input {
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
  background: none;
}

.color-value {
  font-size: 12px;
  color: var(--text-muted);
  font-family: monospace;
}

.prop-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.toggle-label {
  font-size: 13px;
  color: var(--text);
}

.global-config {
  padding: 16px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ======== 按钮 ======== */

.btn {
  padding: 6px 14px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.1);
  border-color: var(--primary);
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  border-color: var(--primary);
  color: #000;
}

.btn-primary:hover {
  background: #3da976;
}

.btn-danger {
  color: var(--danger);
  border-color: rgba(224, 108, 117, 0.3);
  width: 100%;
}

.btn-danger:hover {
  background: rgba(224, 108, 117, 0.1);
  border-color: var(--danger);
}

/* ======== Tabs ======== */

.tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 4px;
}

.tab {
  flex: 1;
  padding: 8px 16px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.15s;
}

.tab.active {
  background: var(--primary);
  color: #000;
  font-weight: 600;
}

.tab:hover:not(.active) {
  color: var(--text);
}

/* ======== 头部操作区 ======== */

.header-actions {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

/* ======== 预览模式 ======== */

.preview-mode {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.preview-frame {
  width: 100%;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
}

.preview-header {
  text-align: center;
  padding: 32px 20px 16px;
}

.preview-title {
  font-size: 24px;
  margin: 0 0 8px;
}

.preview-desc {
  font-size: 14px;
  color: var(--text-muted);
  margin: 0;
}

.preview-body {
  padding: 0 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.preview-empty {
  text-align: center;
  padding: 48px;
  color: var(--text-muted);
}

.preview-item {
  /* 预览项间距由 gap 控制 */
}

/* ======== 代码模式 ======== */

.code-mode {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.code-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.code-info {
  font-size: 13px;
  color: var(--text-muted);
}

.code-actions {
  display: flex;
  gap: 6px;
}

.code-output {
  background: #0d0d0d;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
  max-height: 500px;
  overflow-y: auto;
}

.code-output code {
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: #abb2bf;
}

/* ======== 导入弹窗 ======== */

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  width: 500px;
  max-width: 90vw;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.modal-header h3 {
  margin: 0;
  font-size: 16px;
}

.modal-body {
  padding: 16px 20px;
  flex: 1;
  overflow-y: auto;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid var(--border);
}

.import-textarea {
  width: 100%;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-family: monospace;
  font-size: 13px;
  padding: 12px;
  resize: vertical;
  outline: none;
  box-sizing: border-box;
}

.import-textarea:focus {
  border-color: var(--primary);
}

.import-error {
  color: var(--danger);
  font-size: 13px;
  margin-top: 8px;
}

/* ======== 响应式 ======== */

@media (max-width: 900px) {
  .editor-layout {
    grid-template-columns: 160px 1fr;
  }
  .panel-right {
    display: none;
  }
}

@media (max-width: 640px) {
  .editor-layout {
    grid-template-columns: 1fr;
  }
  .panel-left {
    display: none;
  }
  .header-actions {
    display: none;
  }
}
</style>
