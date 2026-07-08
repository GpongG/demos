<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { get, post } from '../../utils/http'

interface SettlementRecord {
  id: number
  settleNo: string
  streamerId: number
  streamerName: string
  periodStart: string
  periodEnd: string
  totalIncome: number
  commission: number
  netAmount: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  applyTime: string
  completeTime?: string
}

interface Summary {
  pendingCount: number
  completedCount: number
  totalSettled: number
  pendingAmount: number
}

const list = ref<SettlementRecord[]>([])
const summary = ref<Summary | null>(null)
const loading = ref(false)
const settling = ref(false)
const settleMsg = ref('')

// ============================================================
// 格式化
// ============================================================

function fmt(v: number): string {
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtTime(t: string): string {
  return t.replace('T', ' ').replace(/\.\d+Z$/, '').replace(/Z$/, '')
}

function fmtPeriod(start: string, end: string): string {
  return `${start} ~ ${end}`
}

const statusLabels: Record<string, string> = {
  pending: '待结算',
  processing: '结算中',
  completed: '已完成',
  failed: '结算失败',
}

const statusColors: Record<string, string> = {
  pending: '#e5c07b',
  processing: '#61afef',
  completed: '#42b883',
  failed: '#e06c75',
}

// ============================================================
// 数据加载
// ============================================================

async function loadData() {
  loading.value = true
  try {
    const res = await get('/live-revenue/settlements')
    list.value = res.data.list as SettlementRecord[]
    summary.value = res.data.summary as Summary
  } finally {
    loading.value = false
  }
}

// ============================================================
// 发起结算
// ============================================================

const showSettleModal = ref(false)
const settleStreamerId = ref(1)

async function handleSettle() {
  settling.value = true
  settleMsg.value = ''
  try {
    const res = await post('/live-revenue/settle', { streamerId: settleStreamerId.value })
    if (res.code === 0) {
      settleMsg.value = `✅ ${res.message}`
      showSettleModal.value = false
      await loadData()
    } else {
      settleMsg.value = `❌ ${res.message}`
    }
  } catch (e: any) {
    settleMsg.value = `❌ ${e.message || '请求失败'}`
  } finally {
    settling.value = false
    setTimeout(() => { settleMsg.value = '' }, 3000)
  }
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="settlements">
    <!-- 汇总条 -->
    <div v-if="summary" class="summary-bar">
      <div class="summary-item">
        <span class="summary-label">待结算</span>
        <span class="summary-value warning">{{ summary.pendingCount }} 笔</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">待结算金额</span>
        <span class="summary-value warning">¥{{ fmt(summary.pendingAmount) }}</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">已结算</span>
        <span class="summary-value primary">{{ summary.completedCount }} 笔</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">累计结算</span>
        <span class="summary-value">¥{{ fmt(summary.totalSettled) }}</span>
      </div>
    </div>

    <!-- 操作栏 -->
    <div class="action-bar">
      <button class="btn btn-primary" @click="showSettleModal = true">
        📄 发起结算
      </button>
      <span v-if="settleMsg" class="settle-msg">{{ settleMsg }}</span>
    </div>

    <!-- 表格 -->
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>结算单号</th>
            <th>主播</th>
            <th>结算周期</th>
            <th>总收入</th>
            <th>平台抽成</th>
            <th>实付金额</th>
            <th>状态</th>
            <th>申请时间</th>
            <th>完成时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in list" :key="item.id">
            <td class="col-mono">{{ item.settleNo }}</td>
            <td>{{ item.streamerName }}</td>
            <td class="col-period">{{ fmtPeriod(item.periodStart, item.periodEnd) }}</td>
            <td class="col-mono">¥{{ fmt(item.totalIncome) }}</td>
            <td class="col-mono">¥{{ fmt(item.commission) }}</td>
            <td class="col-mono col-primary">¥{{ fmt(item.netAmount) }}</td>
            <td>
              <span :class="['status-tag']" :style="{ color: statusColors[item.status], borderColor: statusColors[item.status] }">
                {{ statusLabels[item.status] }}
              </span>
            </td>
            <td class="col-mono col-time">{{ fmtTime(item.applyTime) }}</td>
            <td class="col-mono col-time">{{ item.completeTime ? fmtTime(item.completeTime) : '-' }}</td>
          </tr>
          <tr v-if="list.length === 0">
            <td colspan="9" class="empty-row">暂无数据</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 发起结算弹窗 -->
    <Teleport to="body">
      <div v-if="showSettleModal" class="modal-overlay" @click.self="showSettleModal = false">
        <div class="modal-box">
          <h3>发起结算</h3>
          <p class="modal-desc">选择要结算的主播，系统将自动计算该主播当前周期的收益。</p>
          <div class="modal-form">
            <label>主播ID</label>
            <input v-model.number="settleStreamerId" type="number" min="1" max="20" class="modal-input" />
          </div>
          <div class="modal-actions">
            <button class="btn btn-ghost" @click="showSettleModal = false">取消</button>
            <button class="btn btn-primary" @click="handleSettle" :disabled="settling">
              {{ settling ? '提交中...' : '确认结算' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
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

.summary-value.warning {
  color: var(--warning);
}

.summary-value.primary {
  color: var(--primary);
}

.action-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.settle-msg {
  font-size: 13px;
  animation: fadeIn 0.3s ease;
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
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  font-size: 13px;
}

.data-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.02);
}

.col-mono {
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
}

.col-primary {
  color: var(--primary);
  font-weight: 600;
}

.col-period {
  font-size: 12px;
  white-space: nowrap;
}

.col-time {
  font-size: 11px;
  color: var(--text-muted);
}

.empty-row {
  text-align: center;
  padding: 40px !important;
  color: var(--text-muted);
}

.status-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  border: 1px solid;
}

/* ============ Modal ============ */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 28px;
  width: 400px;
  animation: fadeIn 0.2s ease;
}

.modal-box h3 {
  font-size: 18px;
  margin-bottom: 8px;
}

.modal-desc {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 20px;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;
}

.modal-form label {
  font-size: 13px;
  color: var(--text-muted);
}

.modal-input {
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 14px;
  outline: none;
}

.modal-input:focus {
  border-color: var(--primary);
}

.modal-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

/* ============ Shared ============ */
.btn {
  padding: 8px 16px;
  border-radius: var(--radius);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.2s;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.9;
}

.btn-ghost:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.05);
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
