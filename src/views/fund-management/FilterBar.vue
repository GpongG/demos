<script setup lang="ts">
import type { FilterState } from '../../composables/useTransactions'

const props = defineProps<{
  filters: FilterState
  loading?: boolean
}>()

const emit = defineEmits<{
  search: []
  reset: []
  'update:filters': [filters: FilterState]
}>()

function updateField<K extends keyof FilterState>(key: K, value: FilterState[K]) {
  const updated = { ...props.filters, [key]: value }
  emit('update:filters', updated)
}

function onSearch() {
  emit('search')
}

function onReset() {
  emit('reset')
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter') onSearch()
}

const presetRanges = [
  { label: '今天', getRange: () => {
    const d = new Date()
    const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { from: s, to: s }
  }},
  { label: '近7天', getRange: () => {
    const now = new Date()
    const from = new Date(now); from.setDate(from.getDate() - 7)
    return { from: fmt(from), to: fmt(now) }
  }},
  { label: '近30天', getRange: () => {
    const now = new Date()
    const from = new Date(now); from.setDate(from.getDate() - 30)
    return { from: fmt(from), to: fmt(now) }
  }},
]

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function applyPreset(preset: typeof presetRanges[number]) {
  const { from, to } = preset.getRange()
  updateField('dateFrom', from)
  updateField('dateTo', to)
}
</script>

<template>
  <div class="filter-bar">
    <!-- 第一行：日期 + 预设 -->
    <div class="filter-row">
      <div class="filter-group">
        <label>日期范围</label>
        <div class="preset-group">
          <button
            v-for="preset in presetRanges"
            :key="preset.label"
            class="preset-btn"
            :class="{ active: filters.dateFrom === preset.getRange().from && filters.dateTo === preset.getRange().to }"
            @click="applyPreset(preset)"
          >
            {{ preset.label }}
          </button>
        </div>
      </div>
      <div class="filter-group">
        <label>起始</label>
        <input v-model="filters.dateFrom" type="date" class="filter-input" @input="updateField('dateFrom', filters.dateFrom)" />
      </div>
      <div class="filter-group">
        <label>截止</label>
        <input v-model="filters.dateTo" type="date" class="filter-input" @input="updateField('dateTo', filters.dateTo)" />
      </div>
    </div>

    <!-- 第二行：类型 + 状态 + 金额 + 搜索 -->
    <div class="filter-row">
      <div class="filter-group">
        <label>交易类型</label>
        <select v-model="filters.tradeType" class="filter-select" @change="updateField('tradeType', filters.tradeType)">
          <option value="all">全部</option>
          <option value="income">收款</option>
          <option value="expense">付款</option>
          <option value="transfer">转账</option>
        </select>
      </div>
      <div class="filter-group">
        <label>状态</label>
        <select v-model="filters.status" class="filter-select" @change="updateField('status', filters.status)">
          <option value="all">全部</option>
          <option value="success">成功</option>
          <option value="processing">处理中</option>
          <option value="failed">失败</option>
        </select>
      </div>
      <div class="filter-group">
        <label>最小金额</label>
        <input v-model="filters.minAmount" type="number" placeholder="0" class="filter-input" @input="updateField('minAmount', filters.minAmount)" />
      </div>
      <div class="filter-group">
        <label>最大金额</label>
        <input v-model="filters.maxAmount" type="number" placeholder="不限" class="filter-input" @input="updateField('maxAmount', filters.maxAmount)" />
      </div>
      <div class="filter-group grow">
        <label>关键词</label>
        <input
          v-model="filters.keyword"
          type="text"
          placeholder="交易单号/对方/备注..."
          class="filter-input"
          @input="updateField('keyword', filters.keyword)"
          @keydown="onKeydown"
        />
      </div>
    </div>

    <!-- 第三行：操作按钮 -->
    <div class="filter-actions">
      <button class="btn btn-primary" :disabled="loading" @click="onSearch">
        {{ loading ? '查询中...' : '🔍 查询' }}
      </button>
      <button class="btn btn-ghost" @click="onReset">🔄 重置</button>
    </div>
  </div>
</template>

<style scoped>
.filter-bar {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.filter-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.filter-group.grow {
  flex: 1;
  min-width: 160px;
}

.filter-group label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
}

.filter-input,
.filter-select {
  padding: 6px 10px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  font-size: 13px;
  outline: none;
  min-width: 100px;
  transition: border-color 0.2s;
}

.filter-input:focus,
.filter-select:focus {
  border-color: var(--primary);
}

.filter-select {
  cursor: pointer;
}

.filter-select option {
  background: var(--surface);
  color: var(--text);
}

.preset-group {
  display: flex;
  gap: 2px;
  background: var(--bg);
  padding: 2px;
  border-radius: 6px;
}

.preset-btn {
  padding: 4px 10px;
  font-size: 12px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 5px;
  cursor: pointer;
  transition: all 0.15s;
}

.preset-btn:hover {
  color: var(--text);
}

.preset-btn.active {
  background: var(--primary);
  color: #000;
  font-weight: 600;
}

.filter-actions {
  display: flex;
  gap: 8px;
  padding-top: 4px;
}

.btn {
  padding: 6px 16px;
  font-size: 13px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.15s;
}

.btn-primary {
  background: var(--primary);
  color: #000;
  border-color: var(--primary);
  font-weight: 600;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--text-muted);
}

.btn-ghost:hover {
  color: var(--text);
  background: rgba(128, 128, 128, 0.1);
}
</style>
