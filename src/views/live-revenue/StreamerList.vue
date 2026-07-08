<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { get } from '../../utils/http'

interface Streamer {
  id: number
  name: string
  roomId: string
  followers: number
  giftIncome: number
  subscriptionIncome: number
  adIncome: number
  otherIncome: number
  totalIncome: number
  commissionRate: number
  commission: number
  netPayable: number
  status: 'active' | 'inactive'
  joinDate: string
}

interface Summary {
  totalStreamers: number
  activeCount: number
  totalIncome: number
  totalCommission: number
  totalPayable: number
}

const list = ref<Streamer[]>([])
const summary = ref<Summary | null>(null)
const loading = ref(false)
const keyword = ref('')

// ============================================================
// 格式化
// ============================================================

function fmt(v: number): string {
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtFollowers(v: number): string {
  if (v >= 10000) return (v / 10000).toFixed(1) + '万'
  return v.toLocaleString()
}

// ============================================================
// 数据加载
// ============================================================

async function loadData() {
  loading.value = true
  try {
    const params: Record<string, string> = {}
    if (keyword.value.trim()) params.keyword = keyword.value.trim()
    const res = await get('/live-revenue/streamers', params)
    list.value = res.data.list as Streamer[]
    summary.value = res.data.summary as Summary
  } finally {
    loading.value = false
  }
}

function onSearch() {
  loadData()
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="streamer-list">
    <!-- 汇总条 -->
    <div v-if="summary" class="summary-bar">
      <div class="summary-item">
        <span class="summary-label">主播总数</span>
        <span class="summary-value">{{ summary.totalStreamers }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">活跃</span>
        <span class="summary-value active">{{ summary.activeCount }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">总收入</span>
        <span class="summary-value">¥{{ fmt(summary.totalIncome) }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">平台抽成</span>
        <span class="summary-value">¥{{ fmt(summary.totalCommission) }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">应付总额</span>
        <span class="summary-value primary">¥{{ fmt(summary.totalPayable) }}</span>
      </div>
    </div>

    <!-- 搜索栏 -->
    <div class="search-bar">
      <input
        v-model="keyword"
        placeholder="搜索主播名称..."
        class="search-input"
        @keyup.enter="onSearch"
      />
      <button class="btn btn-primary" @click="onSearch" :disabled="loading">
        {{ loading ? '搜索中...' : '🔍 搜索' }}
      </button>
    </div>

    <!-- 表格 -->
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>主播</th>
            <th>粉丝数</th>
            <th>礼物收入</th>
            <th>订阅收入</th>
            <th>广告分成</th>
            <th>总收入</th>
            <th>抽成比例</th>
            <th>平台抽成</th>
            <th>实付金额</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in list" :key="item.id">
            <td>
              <div class="streamer-cell">
                <div class="streamer-avatar">{{ item.name.charAt(0) }}</div>
                <div>
                  <div class="streamer-name">{{ item.name }}</div>
                  <div class="streamer-room">{{ item.roomId }}</div>
                </div>
              </div>
            </td>
            <td>{{ fmtFollowers(item.followers) }}</td>
            <td>¥{{ fmt(item.giftIncome) }}</td>
            <td>¥{{ fmt(item.subscriptionIncome) }}</td>
            <td>¥{{ fmt(item.adIncome) }}</td>
            <td class="col-strong">¥{{ fmt(item.totalIncome) }}</td>
            <td>{{ (item.commissionRate * 100).toFixed(0) }}%</td>
            <td>¥{{ fmt(item.commission) }}</td>
            <td class="col-primary">¥{{ fmt(item.netPayable) }}</td>
            <td>
              <span :class="['status-tag', item.status]">
                {{ item.status === 'active' ? '直播中' : '离线' }}
              </span>
            </td>
          </tr>
          <tr v-if="list.length === 0">
            <td colspan="10" class="empty-row">暂无数据</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
/* ============ Summary Bar ============ */
.summary-bar {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.summary-item {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 120px;
}

.summary-label {
  font-size: 12px;
  color: var(--text-muted);
}

.summary-value {
  font-size: 18px;
  font-weight: 700;
  font-family: 'JetBrains Mono', monospace;
}

.summary-value.active {
  color: var(--primary);
}

.summary-value.primary {
  color: var(--primary);
}

/* ============ Search Bar ============ */
.search-bar {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.search-input {
  flex: 1;
  max-width: 300px;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 14px;
  outline: none;
  transition: border-color 0.2s;
}

.search-input:focus {
  border-color: var(--primary);
}

/* ============ Table ============ */
.table-wrapper {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.data-table th {
  text-align: left;
  padding: 10px 12px;
  background: var(--surface);
  color: var(--text-muted);
  font-weight: 500;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
  position: sticky;
  top: 0;
  z-index: 1;
}

.data-table td {
  padding: 12px;
  border-bottom: 1px solid var(--border);
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
}

.data-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.02);
}

.col-strong {
  font-weight: 600;
  color: var(--warning);
}

.col-primary {
  color: var(--primary);
  font-weight: 600;
}

.empty-row {
  text-align: center;
  padding: 40px !important;
  color: var(--text-muted);
  font-family: inherit !important;
}

.streamer-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: inherit;
}

.streamer-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--primary-dim);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 600;
  font-family: inherit;
}

.streamer-name {
  font-weight: 600;
  font-family: inherit;
  white-space: nowrap;
}

.streamer-room {
  font-size: 11px;
  color: var(--text-muted);
  font-family: inherit;
}

.status-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 11px;
  font-family: inherit;
}

.status-tag.active {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
}

.status-tag.inactive {
  background: rgba(136, 136, 136, 0.15);
  color: var(--text-muted);
}
</style>
