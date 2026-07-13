<script setup lang="ts">
/**
 * Flexbox 布局用法 — 演示页面
 *
 * Tab 式结构，四个 Tab：
 *   1. 弹性项目 — 交互式控制 flex-grow / flex-shrink / flex-basis / align-self / order
 *   2. 排列对齐 — 交互式控制 flex-direction / flex-wrap / justify-content / align-items / gap
 *   3. 常见布局 — 圣杯布局 / 导航栏 / 卡片网格 / 粘性底部 四种模式展示
 *   4. 常用缩写 — flex 简写组合对比演示（flex:1 / flex:auto / flex:none 等）
 */

import { computed } from 'vue'
import {
  useFlexLayout,
  justifyOptions,
  alignOptions,
  directionOptions,
  wrapOptions,
  alignSelfOptions,
  basisOptions,
  SHORTHAND_EXAMPLES,
} from '../../composables/useFlexLayout'

const {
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
} = useFlexLayout()

// ============================================================================
// Tab 配置
// ============================================================================

const tabs = [
  { id: 'items', label: '弹性项目', icon: '🧩' },
  { id: 'alignment', label: '排列对齐', icon: '🎯' },
  { id: 'layouts', label: '常见布局', icon: '🏗️' },
  { id: 'shorthands', label: '常用缩写', icon: '📝' },
]

const layoutOptions = [
  { id: 'holy-grail' as const, label: '圣杯布局', icon: '🍷' },
  { id: 'navbar' as const, label: '导航栏', icon: '🧭' },
  { id: 'card-grid' as const, label: '卡片网格', icon: '📇' },
  { id: 'sticky-footer' as const, label: '粘性底部', icon: '📌' },
]

// ============================================================================
// Tab 3: 卡片网格数据
// ============================================================================

const cardGridItems = Array.from({ length: 8 }, (_, i) => ({
  label: `卡片 ${i + 1}`,
  color: i % 2 === 0 ? '#42b883' : '#61afef',
}))

// ============================================================================
// Tab 4: 常用缩写 — 示例数据
// ============================================================================

const shorthands = SHORTHAND_EXAMPLES

// ============================================================================
// Tab 1: 弹性项目 — CSS 完整代码
// ============================================================================

const itemsCssFull = computed(() => `/* Flex Container */
.container {
  display: flex;
  gap: 8px;
  padding: 12px;
  background: #1a1a1a;
  border-radius: 8px;
}

/* Flex Items */
${itemCssText.value}`)

// ============================================================================
// Tab 2: 排列对齐 — 标签映射
// ============================================================================

const justifyLabels: Record<string, string> = {
  'flex-start': '起始对齐',
  center: '居中对齐',
  'flex-end': '末尾对齐',
  'space-between': '两端对齐',
  'space-around': '环绕间距',
  'space-evenly': '均匀分布',
}

const alignLabels: Record<string, string> = {
  stretch: '拉伸填充',
  'flex-start': '顶部对齐',
  center: '垂直居中',
  'flex-end': '底部对齐',
  baseline: '基线对齐',
}

const directionLabels: Record<string, string> = {
  row: '水平排列',
  'row-reverse': '水平反向',
  column: '垂直排列',
  'column-reverse': '垂直反向',
}

const wrapLabels: Record<string, string> = {
  nowrap: '不换行',
  wrap: '换行',
  'wrap-reverse': '反向换行',
}

// ============================================================================
// Tab 3: 常见布局 — CSS 代码片段
// ============================================================================

function getLayoutCss(mode: string): string {
  switch (mode) {
    case 'holy-grail':
      return `.holy-grail {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.holy-grail .middle {
  display: flex;
  flex: 1;
}
.holy-grail .middle nav   { width: 200px; }
.holy-grail .middle main  { flex: 1; }
.holy-grail .middle aside { width: 180px; }`
    case 'navbar':
      return `.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}
.navbar .nav-links {
  display: flex;
  gap: 12px;
}`
    case 'card-grid':
      return `.card-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.card-grid .card {
  flex: 1 1 180px;
}`
    case 'sticky-footer':
      return `.page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.page .content { flex: 1; }
.page .footer {
  margin-top: auto;
}`
    default:
      return ''
  }
}
</script>

<template>
  <div class="flex-layout">
    <!-- ======== 左侧导航 ======== -->
    <aside class="sidebar">
      <div class="sidebar-header">
        <div class="logo">🧩</div>
        <h2>Flexbox 布局</h2>
      </div>

      <nav class="nav-list">
        <button
          v-for="(tab, i) in tabs"
          :key="tab.id"
          :class="['nav-item', { active: activeTab.value === i }]"
          @click="setTab(i)"
        >
          <span class="nav-icon">{{ tab.icon }}</span>
          <span class="nav-label">{{ tab.label }}</span>
        </button>
      </nav>

      <div class="sidebar-footer">
        <router-link to="/" class="back">← 返回首页</router-link>
      </div>
    </aside>

    <!-- ======== 右侧内容区 ======== -->
    <main class="main-content">
      <!-- 顶部栏 -->
      <header class="topbar">
        <div class="topbar-left">
          <h1>{{ tabs[activeTab.value]?.label }}</h1>
        </div>
        <div class="topbar-right">
          <span class="tab-hint">Tab {{ activeTab.value + 1 }} / {{ tabs.length }}</span>
        </div>
      </header>

      <!-- ================================================================ -->
      <!-- Tab 1: 弹性项目                                                  -->
      <!-- ================================================================ -->
      <div v-if="activeTab.value === 0" class="content-area">
        <!-- 预览面板 -->
        <section class="preview-panel">
          <h3 class="panel-title">实时预览</h3>
          <div class="flex-preview" :style="containerStyle">
            <div
              v-for="(item, idx) in items"
              :key="item.id"
              class="flex-item"
              :style="{
                ...itemStyles[idx],
                backgroundColor: item.color,
              }"
            >
              <span class="item-label">{{ item.label }}</span>
              <span class="item-value">{{ itemStyles[idx].flexGrow }}/{{ itemStyles[idx].flexShrink }}/{{ item.basis }}</span>
            </div>
          </div>
        </section>

        <!-- 控制面板 -->
        <section class="controls-panel">
          <h3 class="panel-title">
            属性控制
            <button class="btn btn-ghost btn-sm" @click="resetItems">重置</button>
          </h3>
          <div class="items-controls">
            <div v-for="item in items" :key="item.id" class="item-control-card" :style="{ borderLeftColor: item.color }">
              <div class="item-control-header">
                <span class="item-dot" :style="{ background: item.color }" />
                <strong>Item {{ item.label }}</strong>
              </div>
              <div class="item-control-grid">
                <!-- grow -->
                <div class="ctrl-group">
                  <label>flex-grow</label>
                  <div class="ctrl-with-value">
                    <input type="range" min="0" max="5" step="1" :value="item.grow" @input="item.grow = Number(($event.target as HTMLInputElement).value)" />
                    <span class="ctrl-val">{{ item.grow }}</span>
                  </div>
                </div>
                <!-- shrink -->
                <div class="ctrl-group">
                  <label>flex-shrink</label>
                  <div class="ctrl-with-value">
                    <input type="range" min="0" max="5" step="1" :value="item.shrink" @input="item.shrink = Number(($event.target as HTMLInputElement).value)" />
                    <span class="ctrl-val">{{ item.shrink }}</span>
                  </div>
                </div>
                <!-- basis -->
                <div class="ctrl-group">
                  <label>flex-basis</label>
                  <select :value="item.basis" @change="item.basis = ($event.target as HTMLSelectElement).value">
                    <option v-for="opt in basisOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </div>
                <!-- align-self -->
                <div class="ctrl-group">
                  <label>align-self</label>
                  <select :value="item.alignSelf" @change="item.alignSelf = ($event.target as HTMLSelectElement).value">
                    <option v-for="opt in alignSelfOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </div>
                <!-- order -->
                <div class="ctrl-group">
                  <label>order</label>
                  <input type="number" min="-5" max="5" :value="item.order" @input="item.order = Number(($event.target as HTMLInputElement).value)" class="input-number" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- CSS 代码 -->
        <section class="code-panel">
          <h3 class="panel-title">CSS 代码</h3>
          <pre><code>{{ itemsCssFull }}</code></pre>
        </section>
      </div>

      <!-- ================================================================ -->
      <!-- Tab 2: 排列对齐                                                  -->
      <!-- ================================================================ -->
      <div v-if="activeTab.value === 1" class="content-area">
        <!-- 预览面板 -->
        <section class="preview-panel">
          <h3 class="panel-title">实时预览</h3>
          <div class="flex-preview alignment-preview" :style="containerStyle">
            <div
              v-for="(item, i) in items"
              :key="item.id"
              class="flex-item"
              :style="{
                ...itemStyles[i],
                backgroundColor: item.color,
                minWidth: i === 3 ? '120px' : '60px',
                minHeight: i === 3 ? '80px' : '40px',
                padding: i === 1 ? '16px 12px' : '8px 12px',
              }"
            >
              <span class="item-label">{{ item.label }}</span>
            </div>
          </div>
        </section>

        <!-- 控制面板 -->
        <section class="controls-panel">
          <h3 class="panel-title">
            容器属性
            <button class="btn btn-ghost btn-sm" @click="resetContainer">重置</button>
          </h3>
          <div class="alignment-controls">
            <!-- justify-content -->
            <div class="ctrl-group ctrl-group--full">
              <label>justify-content <span class="ctrl-tag">{{ justifyLabels[container.justify] || container.justify }}</span></label>
              <div class="option-pills">
                <button
                  v-for="opt in justifyOptions"
                  :key="opt.value"
                  :class="['pill', { active: container.justify === opt.value }]"
                  @click="container.justify = opt.value"
                >{{ opt.label }}</button>
              </div>
            </div>

            <!-- align-items -->
            <div class="ctrl-group ctrl-group--full">
              <label>align-items <span class="ctrl-tag">{{ alignLabels[container.align] || container.align }}</span></label>
              <div class="option-pills">
                <button
                  v-for="opt in alignOptions"
                  :key="opt.value"
                  :class="['pill', { active: container.align === opt.value }]"
                  @click="container.align = opt.value"
                >{{ opt.label }}</button>
              </div>
            </div>

            <!-- flex-direction -->
            <div class="ctrl-group ctrl-group--full">
              <label>flex-direction <span class="ctrl-tag">{{ directionLabels[container.direction] || container.direction }}</span></label>
              <div class="option-pills">
                <button
                  v-for="opt in directionOptions"
                  :key="opt.value"
                  :class="['pill', { active: container.direction === opt.value }]"
                  @click="container.direction = opt.value"
                >{{ opt.label }}</button>
              </div>
            </div>

            <!-- flex-wrap -->
            <div class="ctrl-group ctrl-group--full">
              <label>flex-wrap <span class="ctrl-tag">{{ wrapLabels[container.wrap] || container.wrap }}</span></label>
              <div class="option-pills">
                <button
                  v-for="opt in wrapOptions"
                  :key="opt.value"
                  :class="['pill', { active: container.wrap === opt.value }]"
                  @click="container.wrap = opt.value"
                >{{ opt.label }}</button>
              </div>
            </div>

            <!-- gap -->
            <div class="ctrl-group ctrl-group--full">
              <label>gap <span class="ctrl-tag">{{ container.gap }}px</span></label>
              <div class="ctrl-with-value">
                <input type="range" min="0" max="40" step="2" :value="container.gap" @input="container.gap = Number(($event.target as HTMLInputElement).value)" />
                <span class="ctrl-val">{{ container.gap }}px</span>
              </div>
            </div>
          </div>
        </section>

        <!-- CSS 代码 -->
        <section class="code-panel">
          <h3 class="panel-title">CSS 代码</h3>
          <pre><code>.container {
  {{ containerCssText }}
}</code></pre>
        </section>
      </div>

      <!-- ================================================================ -->
      <!-- Tab 3: 常见布局                                                  -->
      <!-- ================================================================ -->
      <div v-if="activeTab.value === 2" class="content-area content-area--layouts">
        <!-- 布局选择器 -->
        <div class="layout-tabs">
          <button
            v-for="lo in layoutOptions"
            :key="lo.id"
            :class="['layout-tab', { active: activeLayout.value === lo.id }]"
            @click="setLayout(lo.id)"
          >
            <span class="layout-tab-icon">{{ lo.icon }}</span>
            <span>{{ lo.label }}</span>
          </button>
        </div>

        <!-- ========== 圣杯布局 ========== -->
        <div v-if="activeLayout.value === 'holy-grail'" class="layout-demo">
          <h3 class="panel-title">圣杯布局 (Holy Grail Layout)</h3>
          <p class="layout-desc">经典的页头-内容-页脚三行结构，内容区再分为导航-主栏-侧栏三列。Flexbox 实现简洁直观。</p>
          <div class="holy-grail-demo">
            <header class="hg-header">Header</header>
            <div class="hg-middle">
              <nav class="hg-nav">Nav<br/><span class="hg-sub">width: 200px</span></nav>
              <main class="hg-main">Main<br/><span class="hg-sub">flex: 1</span></main>
              <aside class="hg-aside">Aside<br/><span class="hg-sub">width: 180px</span></aside>
            </div>
            <footer class="hg-footer">Footer</footer>
          </div>
          <pre class="layout-code"><code>{{ getLayoutCss('holy-grail') }}</code></pre>
        </div>

        <!-- ========== 导航栏 ========== -->
        <div v-if="activeLayout.value === 'navbar'" class="layout-demo">
          <h3 class="panel-title">导航栏 (Nav Bar)</h3>
          <p class="layout-desc">使用 <code>justify-content: space-between</code> 将 Logo 与操作区分别置于两侧，<code>align-items: center</code> 垂直居中。</p>
          <div class="navbar-demo">
            <div class="nb-logo">Logo</div>
            <div class="nb-links">
              <a class="nb-link">首页</a>
              <a class="nb-link">产品</a>
              <a class="nb-link">关于</a>
            </div>
            <div class="nb-actions">
              <span class="nb-search">🔍</span>
              <span class="nb-avatar">👤</span>
            </div>
          </div>
          <pre class="layout-code"><code>{{ getLayoutCss('navbar') }}</code></pre>
        </div>

        <!-- ========== 卡片网格 ========== -->
        <div v-if="activeLayout.value === 'card-grid'" class="layout-demo">
          <h3 class="panel-title">卡片网格 (Card Grid)</h3>
          <p class="layout-desc"><code>flex-wrap: wrap</code> 配合 <code>flex: 1 1 180px</code> 实现自动换行的响应式卡片网格，无需媒体查询。</p>
          <div class="card-grid-demo">
            <div
              v-for="(card, i) in cardGridItems"
              :key="i"
              class="cg-card"
              :style="{ background: card.color }"
            >
              {{ card.label }}
            </div>
          </div>
          <pre class="layout-code"><code>{{ getLayoutCss('card-grid') }}</code></pre>
        </div>

        <!-- ========== 粘性底部 ========== -->
        <div v-if="activeLayout.value === 'sticky-footer'" class="layout-demo">
          <h3 class="panel-title">粘性底部 (Sticky Footer)</h3>
          <p class="layout-desc"><code>min-height: 100vh</code> + <code>flex-direction: column</code> + <code>margin-top: auto</code> 确保内容不满一屏时 Footer 始终在底部。</p>
          <div class="sticky-footer-demo">
            <header class="sf-header">Header</header>
            <div class="sf-content">
              <p>页面内容区域</p>
              <p class="sf-hint">💡 如果内容较矮，Footer 会自动贴在底部</p>
            </div>
            <footer class="sf-footer">Footer — 始终在底部</footer>
          </div>
          <pre class="layout-code"><code>{{ getLayoutCss('sticky-footer') }}</code></pre>
        </div>
      </div>

      <!-- ================================================================ -->
      <!-- Tab 4: 常用缩写                                                  -->
      <!-- ================================================================ -->
      <div v-if="activeTab.value === 3" class="content-area content-area--shorthands">
        <p class="shorthand-intro">
          <code>flex</code> 是 <code>flex-grow</code>、<code>flex-shrink</code>、<code>flex-basis</code> 三个属性的简写。
          以下是几种最常用的组合及其行为表现。容器宽度固定，观察项目在不同组合下的伸缩差异。
        </p>

        <div
          v-for="ex in shorthands"
          :key="ex.id"
          class="shorthand-card"
        >
          <div class="shorthand-header">
            <div class="shorthand-title">
              <code class="shorthand-code">flex: {{ ex.shorthand }}</code>
              <span class="shorthand-eq">⇢</span>
              <code class="shorthand-expanded">{{ ex.expanded }}</code>
            </div>
            <span class="shorthand-label">{{ ex.label }}</span>
          </div>
          <p class="shorthand-desc">{{ ex.description }}</p>

          <div :class="['shorthand-preview', 'preview--' + ex.id]">
            <div
              v-for="(item, i) in ex.items"
              :key="i"
              class="shorthand-item"
              :style="{ backgroundColor: item.color }"
            >
              {{ item.label }}
            </div>
          </div>

          <pre class="shorthand-css"><code>.item {
  flex: {{ ex.shorthand }};
  /* 等价于 {{ ex.expanded }} */
}</code></pre>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* ================================================================ */
/* 整体布局                                                         */
/* ================================================================ */
.flex-layout {
  display: flex;
  height: 100vh;
  background: var(--bg);
  color: var(--text);
  overflow: hidden;
}

/* ================================================================ */
/* 侧边栏                                                           */
/* ================================================================ */
.sidebar {
  width: 200px;
  flex-shrink: 0;
  background: var(--surface);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 20px 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid var(--border);
}

.sidebar-header .logo {
  font-size: 28px;
}

.sidebar-header h2 {
  font-size: 16px;
  font-weight: 600;
}

.nav-list {
  flex: 1;
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: transparent;
  border: none;
  border-radius: var(--radius);
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
  text-align: left;
  width: 100%;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text);
}

.nav-item.active {
  background: rgba(66, 184, 131, 0.12);
  color: var(--primary);
}

.nav-icon {
  font-size: 18px;
  width: 24px;
  text-align: center;
}

.sidebar-footer {
  padding: 16px;
  border-top: 1px solid var(--border);
}

.sidebar-footer .back {
  color: var(--text-muted);
  font-size: 13px;
  text-decoration: none;
  transition: color 0.2s;
}

.sidebar-footer .back:hover {
  color: var(--primary);
}

/* ================================================================ */
/* 主内容区                                                         */
/* ================================================================ */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-width: 0;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.topbar h1 {
  font-size: 18px;
  font-weight: 600;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tab-hint {
  font-size: 12px;
  color: var(--text-muted);
}

.content-area {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.content-area--layouts {
  gap: 16px;
}

/* ================================================================ */
/* 面板通用                                                         */
/* ================================================================ */
.panel-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* ================================================================ */
/* 预览面板                                                         */
/* ================================================================ */
.preview-panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.flex-preview {
  min-height: 120px;
  border: 1px dashed rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 12px;
  transition: all 0.3s ease;
  background: rgba(0, 0, 0, 0.2);
}

.alignment-preview {
  min-height: 180px;
}

.flex-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  padding: 8px 12px;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  transition: all 0.3s ease;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  min-width: 50px;
}

.item-label {
  font-size: 15px;
}

.item-value {
  font-size: 10px;
  opacity: 0.8;
  font-weight: 400;
  margin-top: 2px;
}

/* ================================================================ */
/* 控制面板 — 弹性项目                                              */
/* ================================================================ */
.controls-panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.items-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.item-control-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-left: 3px solid var(--primary);
  border-radius: var(--radius);
  padding: 12px;
}

.item-control-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.item-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
}

.item-control-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
}

/* ================================================================ */
/* 控制面板 — 排列对齐                                              */
/* ================================================================ */
.alignment-controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ctrl-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ctrl-group--full {
  grid-column: 1 / -1;
}

.ctrl-group label {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 500;
}

.ctrl-tag {
  color: var(--primary);
  font-weight: 600;
}

.ctrl-with-value {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ctrl-with-value input[type="range"] {
  flex: 1;
  accent-color: var(--primary);
}

.ctrl-val {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  min-width: 24px;
  text-align: right;
  color: var(--primary);
}

.ctrl-group select,
.input-number {
  padding: 4px 8px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text);
  font-size: 13px;
  outline: none;
}

.ctrl-group select:focus,
.input-number:focus {
  border-color: var(--primary);
}

.input-number {
  width: 64px;
}

/* 选项 pills */
.option-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.pill {
  padding: 4px 10px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 14px;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}

.pill:hover {
  border-color: var(--primary);
  color: var(--text);
}

.pill.active {
  background: rgba(66, 184, 131, 0.15);
  border-color: var(--primary);
  color: var(--primary);
}

/* ================================================================ */
/* CSS 代码面板                                                     */
/* ================================================================ */
.code-panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

.code-panel pre {
  background: #111;
  border-radius: 6px;
  padding: 16px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
}

.code-panel code {
  color: #abb2bf;
}

/* ================================================================ */
/* 按钮                                                             */
/* ================================================================ */
.btn {
  padding: 8px 16px;
  border: none;
  border-radius: var(--radius);
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.2s, opacity 0.2s;
}

.btn-ghost {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-muted);
}

.btn-ghost:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.btn-sm {
  padding: 4px 10px;
  font-size: 12px;
}

/* ================================================================ */
/* Tab 3: 常见布局 — 布局选择器                                     */
/* ================================================================ */
.layout-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.layout-tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-muted);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.layout-tab:hover {
  border-color: var(--primary);
  color: var(--text);
}

.layout-tab.active {
  background: rgba(66, 184, 131, 0.12);
  border-color: var(--primary);
  color: var(--primary);
}

.layout-tab-icon {
  font-size: 16px;
}

/* ================================================================ */
/* Tab 3: 常见布局 — 布局 Demo                                      */
/* ================================================================ */
.layout-demo {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
}

.layout-desc {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 16px;
  line-height: 1.6;
}

.layout-desc code {
  color: var(--primary);
  background: rgba(66, 184, 131, 0.1);
  padding: 1px 4px;
  border-radius: 3px;
}

.layout-code {
  margin-top: 16px;
  background: #111;
  border-radius: 6px;
  padding: 16px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
}

.layout-code code {
  color: #abb2bf;
}

/* ================================================================ */
/* 圣杯布局 Demo                                                    */
/* ================================================================ */
.holy-grail-demo {
  display: flex;
  flex-direction: column;
  min-height: 300px;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.hg-header,
.hg-footer {
  background: #42b883;
  color: #fff;
  padding: 12px 16px;
  font-weight: 600;
  font-size: 14px;
  text-align: center;
}

.hg-middle {
  display: flex;
  flex: 1;
}

.hg-nav {
  background: #61afef;
  color: #fff;
  width: 200px;
  padding: 16px;
  font-size: 13px;
  flex-shrink: 0;
}

.hg-main {
  background: #e5c07b;
  color: #1a1a1a;
  flex: 1;
  padding: 16px;
  font-size: 13px;
}

.hg-aside {
  background: #c678dd;
  color: #fff;
  width: 180px;
  padding: 16px;
  font-size: 13px;
  flex-shrink: 0;
}

.hg-sub {
  font-size: 11px;
  opacity: 0.8;
  display: block;
  margin-top: 4px;
}

/* ================================================================ */
/* 导航栏 Demo                                                      */
/* ================================================================ */
.navbar-demo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  height: 52px;
}

.nb-logo {
  background: #42b883;
  color: #fff;
  padding: 6px 14px;
  border-radius: 4px;
  font-weight: 700;
  font-size: 14px;
}

.nb-links {
  display: flex;
  gap: 12px;
}

.nb-link {
  color: var(--text-muted);
  font-size: 13px;
  padding: 6px 10px;
  border-radius: 4px;
  cursor: pointer;
  transition: color 0.2s, background 0.2s;
}

.nb-link:hover {
  color: var(--text);
  background: rgba(255, 255, 255, 0.05);
}

.nb-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nb-search,
.nb-avatar {
  font-size: 18px;
  cursor: default;
}

/* ================================================================ */
/* 卡片网格 Demo                                                    */
/* ================================================================ */
.card-grid-demo {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 16px;
  background: var(--bg);
}

.cg-card {
  flex: 1 1 180px;
  padding: 24px 16px;
  border-radius: 6px;
  color: #fff;
  font-weight: 600;
  font-size: 14px;
  text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
}

/* ================================================================ */
/* 粘性底部 Demo                                                    */
/* ================================================================ */
.sticky-footer-demo {
  display: flex;
  flex-direction: column;
  min-height: 280px;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.sf-header {
  background: #42b883;
  color: #fff;
  padding: 10px 16px;
  font-weight: 600;
  font-size: 14px;
}

.sf-content {
  flex: 1;
  padding: 20px 16px;
  font-size: 13px;
  color: var(--text-muted);
  background: var(--bg);
}

.sf-hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--warning);
}

.sf-footer {
  margin-top: auto;
  background: #35495e;
  color: var(--text);
  padding: 10px 16px;
  font-size: 13px;
  text-align: center;
  border-top: 1px solid var(--border);
}

/* ================================================================ */
/* Tab 4: 常用缩写                                                  */
/* ================================================================ */
.content-area--shorthands {
  gap: 16px;
}

.shorthand-intro {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.7;
  padding: 12px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.shorthand-intro code {
  color: var(--primary);
  background: rgba(66, 184, 131, 0.1);
  padding: 1px 4px;
  border-radius: 3px;
}

.shorthand-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  transition: border-color 0.2s;
}

.shorthand-card:hover {
  border-color: var(--primary);
}

.shorthand-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.shorthand-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.shorthand-code {
  font-size: 15px;
  font-weight: 700;
  color: var(--primary);
  background: rgba(66, 184, 131, 0.1);
  padding: 2px 8px;
  border-radius: 4px;
}

.shorthand-eq {
  color: var(--text-muted);
  font-size: 14px;
}

.shorthand-expanded {
  font-size: 13px;
  color: var(--text-muted);
}

.shorthand-label {
  font-size: 12px;
  color: var(--text-muted);
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}

.shorthand-desc {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.6;
  margin-bottom: 12px;
}

.shorthand-preview {
  display: flex;
  width: 100%;
  max-width: 600px;
  min-height: 52px;
  border: 1px dashed rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 8px;
  gap: 8px;
  background: rgba(0, 0, 0, 0.2);
}

.shorthand-item {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  padding: 8px 10px;
  min-width: 40px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  white-space: nowrap;
}

.shorthand-css {
  margin-top: 10px;
  background: #111;
  border-radius: 6px;
  padding: 10px 14px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.5;
}

.shorthand-css code {
  color: #abb2bf;
}

/* ================================================================ */
/* 各缩写示例的 flex 值（写在 CSS 中，非内联）                      */
/* ================================================================ */
.preview--flex-1 .shorthand-item      { flex: 1; }
.preview--flex-auto .shorthand-item   { flex: auto; }
.preview--flex-none .shorthand-item   { flex: none; }
.preview--flex-0 .shorthand-item      { flex: 0; }
.preview--flex-fixed .shorthand-item  { flex: 0 0 100px; }
.preview--flex-grow-fixed .shorthand-item { flex: 1 0 200px; }
.preview--flex-shrink-fixed .shorthand-item { flex: 0 1 200px; }
</style>
