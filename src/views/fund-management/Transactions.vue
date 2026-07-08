<script setup lang="ts">
import { onMounted, onUnmounted, watch, ref, computed } from 'vue'
import { useTransactions } from '../../composables/useTransactions'
import { useExcelExport } from '../../composables/useExcelExport'
import { usePermissions } from '../../composables/usePermissions'
import FilterBar from './FilterBar.vue'

const {
  filters,
  pagination,
  loading,
  scrollTop,
  scrollConfig,
  allData,
  fetchTransactions,
  applyFilter,
  resetFilter,
  onPageChange,
  onScroll,
  getVisibleData,
  getTotalHeight,
  getOffsetY,
} = useTransactions()

const { can } = usePermissions()
const { startExport, showModal, openModal } = useExcelExport()
const containerRef = ref<HTMLElement>()

// 响应式计算可见数据（依赖 allData 和 scrollTop）
const visibleData = computed(() => getVisibleData())
const totalHeight = computed(() => getTotalHeight())
const offsetY = computed(() => getOffsetY())

function typeIcon(type: string): string {
  const map: Record<string, string> = { income: '📥', expense: '📤', transfer: '🔄' }
  return map[type] || '💳'
}

function typeLabel(type: string): string {
  const map: Record<string, string> = { income: '收款', expense: '付款', transfer: '转账' }
  return map[type] || type
}

function statusLabel(status: string): string {
  const map: Record<string, string> = { success: '成功', processing: '处理中', failed: '失败' }
  return map[status] || status
}

function statusColor(status: string): string {
  const map: Record<string, string> = { success: '#42b883', processing: '#e5c07b', failed: '#e06c75' }
  return map[status] || '#888'
}

function formatTime(time: string): string {
  const d = new Date(time)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function formatMoney(val: number): string {
  return '¥' + val.toLocaleString('zh-CN', { minimumFractionDigits: 2 })
}

// 初始加载
onMounted(() => {
  fetchTransactions()
})
</script>

<template>
  <div class="transactions-page">
    <!-- 筛选栏 -->
    <FilterBar
      :filters="filters"
      :loading="loading"
      @search="applyFilter"
      @reset="resetFilter"
      @update:filters="(v) => Object.assign(filters, v)"
    />

    <!-- 统计和操作栏 -->
    <div class="tx-bar">
      <div class="tx-stats">
        <span>共 <strong>{{ pagination.total }}</strong> 条交易记录</span>
        <span v-if="allData.length" class="stat-detail">
          虚拟滚动 {{ allData.length }} 条
        </span>
      </div>
      <div class="tx-actions">
        <button
          v-permission:disabled="'fund:transaction:export'"
          class="btn btn-ghost"
          @click="startExport()"
        >
          📥 导出 Excel
        </button>
      </div>
    </div>

    <!-- 虚拟滚动列表 -->
    <div class="virtual-scroll-container" ref="containerRef" @scroll="onScroll">
      <div class="virtual-scroll-phantom" :style="{ height: totalHeight + 'px' }">
        <div class="virtual-scroll-content" :style="{ transform: 'translateY(' + offsetY + 'px)' }">
          <table class="tx-table" v-if="visibleData.length">
            <thead>
              <tr>
                <th>时间</th>
                <th>交易单号</th>
                <th>类型</th>
                <th>金额</th>
                <th>对方</th>
                <th>状态</th>
                <th>备注</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="tx in visibleData" :key="tx.id" class="tx-row">
                <td class="tx-time">{{ formatTime(tx.tradeTime) }}</td>
                <td><code class="tx-no">{{ tx.tradeNo }}</code></td>
                <td>
                  <span class="tx-type" :class="tx.tradeType">
                    {{ typeIcon(tx.tradeType) }} {{ typeLabel(tx.tradeType) }}
                  </span>
                </td>
                <td class="tx-amount" :class="tx.tradeType === 'income' ? 'income' : 'expense'">
                  {{ tx.tradeType === 'income' ? '+' : '-' }}{{ formatMoney(tx.amount) }}
                </td>
                <td class="tx-party">{{ tx.counterparty }}</td>
                <td>
                  <span class="tx-status" :style="{ color: statusColor(tx.status) }">
                    {{ statusLabel(tx.status) }}
                  </span>
                </td>
                <td class="tx-remark">{{ tx.remark }}</td>
              </tr>
            </tbody>
          </table>

          <div v-else-if="!loading" class="empty-state">
            <p>暂无交易记录</p>
          </div>
        </div>
      </div>

      <!-- 加载中 -->
      <div v-if="loading" class="loading-overlay">
        <div class="spinner"></div>
        <span>加载中...</span>
      </div>
    </div>

    <!-- 分页 -->
    <div class="pagination" v-if="pagination.totalPages > 1">
      <button
        class="page-btn"
        :disabled="pagination.page <= 1"
        @click="onPageChange(pagination.page - 1)"
      >
        ‹
      </button>
      <template v-for="p in pagination.totalPages" :key="p">
        <button
          v-if="Math.abs(p - pagination.page) <= 2 || p === 1 || p === pagination.totalPages"
          :class="['page-btn', { active: p === pagination.page }]"
          @click="onPageChange(p)"
        >
          {{ p }}
        </button>
        <span v-else-if="p === pagination.page - 3 || p === pagination.page + 3" class="page-ellipsis">…</span>
      </template>
      <button
        class="page-btn"
        :disabled="pagination.page >= pagination.totalPages"
        @click="onPageChange(pagination.page + 1)"
      >
        ›
      </button>
      <span class="page-info">第 {{ pagination.page }} / {{ pagination.totalPages }} 页</span>
    </div>
  </div>
</template>

<style scoped>
.transactions-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 1200px;
}

/* Stats bar */
.tx-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
}

.tx-stats {
  font-size: 13px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-detail {
  font-size: 11px;
  background: var(--surface);
  border: 1px solid var(--border);
  padding: 2px 8px;
  border-radius: 4px;
}

.tx-actions {
  display: flex;
  gap: 8px;
}

/* Virtual Scroll Container */
.virtual-scroll-container {
  height: v-bind('scrollConfig.containerHeight + "px"');
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  position: relative;
}

.virtual-scroll-phantom {
  position: relative;
}

.virtual-scroll-content {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
}

/* Transaction Table */
.tx-table {
  width: 100%;
  border-collapse: collapse;
}

.tx-table th {
  padding: 8px 14px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  text-align: left;
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  background: var(--surface);
  z-index: 1;
}

.tx-row td {
  padding: 12px 14px;
  font-size: 13px;
  border-bottom: 1px solid var(--border);
  transition: background 0.1s;
}

.tx-row:hover td {
  background: rgba(66, 184, 131, 0.03);
}

.tx-row:last-child td {
  border-bottom: none;
}

.tx-time {
  white-space: nowrap;
  font-size: 12px;
  color: var(--text-muted);
}

.tx-no {
  font-size: 11px;
  color: var(--text-muted);
  font-family: 'SF Mono', monospace;
}

.tx-type {
  font-size: 12px;
  white-space: nowrap;
}

.tx-amount {
  font-family: 'SF Mono', monospace;
  font-weight: 600;
  white-space: nowrap;
}

.tx-amount.income {
  color: var(--primary);
}

.tx-amount.expense {
  color: var(--danger);
}

.tx-party {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}

.tx-status {
  font-size: 12px;
  font-weight: 500;
}

.tx-remark {
  font-size: 12px;
  color: var(--text-muted);
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Loading overlay */
.loading-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 15, 15, 0.7);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: 13px;
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Empty state */
.empty-state {
  padding: 60px 20px;
  text-align: center;
  color: var(--text-muted);
}

/* Pagination */
.pagination {
  display: flex;
  align-items: center;
  gap: 4px;
  justify-content: center;
  padding: 8px 0;
}

.page-btn {
  padding: 4px 10px;
  font-size: 13px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  transition: all 0.15s;
  min-width: 32px;
  text-align: center;
}

.page-btn:hover:not(:disabled):not(.active) {
  border-color: var(--primary);
}

.page-btn.active {
  background: var(--primary);
  color: #000;
  border-color: var(--primary);
  font-weight: 600;
}

.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-ellipsis {
  color: var(--text-muted);
  font-size: 13px;
  padding: 0 2px;
}

.page-info {
  margin-left: 8px;
  font-size: 12px;
  color: var(--text-muted);
}
</style>
