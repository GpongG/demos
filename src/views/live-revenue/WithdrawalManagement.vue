<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { get, post } from '../../utils/http'

interface Withdrawal {
  id: number
  streamerId: number
  streamerName: string
  amount: number
  bankName: string
  bankAccount: string
  accountHolder: string
  applyTime: string
  status: 'pending' | 'approved' | 'rejected'
  remark?: string
}

interface Stats {
  total: number
  pending: number
  approved: number
  rejected: number
  pendingAmount: number
}

const list = ref<Withdrawal[]>([])
const stats = ref<Stats | null>(null)
const loading = ref(false)
const actionLoading = ref(false)
const msg = ref('')
const filterStatus = ref<'all' | 'pending' | 'approved' | 'rejected'>('all')

// ============================================================
// 格式化
// ============================================================

function fmt(v: number): string {
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function fmtTime(t: string): string {
  return t.replace('T', ' ').replace(/\.\d+Z$/, '').replace(/Z$/, '')
}

const statusLabels: Record<string, string> = {
  pending: '待审批',
  approved: '已通过',
  rejected: '已驳回',
}

const statusColors: Record<string, string> = {
  pending: '#e5c07b',
  approved: '#42b883',
  rejected: '#e06c75',
}

// ============================================================
// 数据加载
// ============================================================

async function loadData() {
  loading.value = true
  try {
    const res = await get('/live-revenue/withdrawals')
    list.value = res.data.list as Withdrawal[]
    stats.value = res.data.stats as Stats
  } finally {
    loading.value = false
  }
}

const computedList = computed(() => {
  if (filterStatus.value === 'all') return list.value
  return list.value.filter((w) => w.status === filterStatus.value)
})

// ============================================================
// 审批操作
// ============================================================

async function approve(id: number) {
  actionLoading.value = true
  try {
    const res = await post(`/live-revenue/withdrawals/${id}/approve`)
    if (res.code === 0) {
      msg.value = `✅ ${res.message}`
      await loadData()
    }
  } catch (e: any) {
    msg.value = `❌ ${e.message || '操作失败'}`
  } finally {
    actionLoading.value = false
    setTimeout(() => { msg.value = '' }, 3000)
  }
}

const rejectReason = ref('')
const rejectTarget = ref<number | null>(null)

async function confirmReject() {
  if (rejectTarget.value === null) return
  actionLoading.value = true
  try {
    const res = await post(`/live-revenue/withdrawals/${rejectTarget.value}/reject`, {
      remark: rejectReason.value || '审批未通过',
    })
    if (res.code === 0) {
      msg.value = `✅ ${res.message}`
      rejectTarget.value = null
      rejectReason.value = ''
      await loadData()
    }
  } catch (e: any) {
    msg.value = `❌ ${e.message || '操作失败'}`
  } finally {
    actionLoading.value = false
    setTimeout(() => { msg.value = '' }, 3000)
  }
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="withdrawals">
    <!-- 汇总统计 -->
    <div v-if="stats" class="stats-bar">
      <div class="stat-item">
        <span class="stat-label">总申请</span>
        <span class="stat-value">{{ stats.total }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">待审批</span>
        <span class="stat-value warning">{{ stats.pending }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">待审批金额</span>
        <span class="stat-value warning">¥{{ fmt(stats.pendingAmount) }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">已通过</span>
        <span class="stat-value primary">{{ stats.approved }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">已驳回</span>
        <span class="stat-value danger">{{ stats.rejected }}</span>
      </div>
    </div>

    <!-- 操作栏 + 消息 -->
    <div class="action-bar">
      <div class="filter-tabs">
        <button
          :class="['filter-btn', { active: filterStatus === 'all' }]"
          @click="filterStatus = 'all'"
        >全部</button>
        <button
          :class="['filter-btn', { active: filterStatus === 'pending' }]"
          @click="filterStatus = 'pending'"
        >待审批</button>
        <button
          :class="['filter-btn', { active: filterStatus === 'approved' }]"
          @click="filterStatus = 'approved'"
        >已通过</button>
        <button
          :class="['filter-btn', { active: filterStatus === 'rejected' }]"
          @click="filterStatus = 'rejected'"
        >已驳回</button>
      </div>
      <span v-if="msg" class="action-msg">{{ msg }}</span>
    </div>

    <!-- 列表 -->
    <div class="card-list">
      <div
        v-for="item in computedList"
        :key="item.id"
        class="withdrawal-card"
      >
        <div class="card-top">
          <div class="card-streamer">
            <div class="streamer-avatar">{{ item.streamerName.charAt(0) }}</div>
            <div>
              <div class="streamer-name">{{ item.streamerName }}</div>
              <div class="streamer-meta">{{ item.bankName }} | {{ item.bankAccount }}</div>
            </div>
          </div>
          <div class="card-amount">
            <span class="amount-value">¥{{ fmt(item.amount) }}</span>
          </div>
        </div>
        <div class="card-bottom">
          <div class="card-info">
            <span>户名：{{ item.accountHolder }}</span>
            <span class="info-divider">|</span>
            <span>申请时间：{{ fmtTime(item.applyTime) }}</span>
            <span v-if="item.remark" class="info-divider">|</span>
            <span v-if="item.remark" class="remark-text">{{ item.remark }}</span>
          </div>
          <div class="card-actions">
            <span
              v-if="item.status !== 'pending'"
              :class="['status-badge']"
              :style="{ color: statusColors[item.status], borderColor: statusColors[item.status] }"
            >
              {{ statusLabels[item.status] }}
            </span>
            <template v-if="item.status === 'pending'">
              <button
                class="btn btn-success"
                @click="approve(item.id)"
                :disabled="actionLoading"
              >✅ 通过</button>
              <button
                class="btn btn-danger"
                @click="rejectTarget = item.id"
                :disabled="actionLoading"
              >❌ 驳回</button>
            </template>
          </div>
        </div>
      </div>

      <div v-if="computedList.length === 0" class="empty-state">
        暂无提现申请
      </div>
    </div>

    <!-- 驳回弹窗 -->
    <Teleport to="body">
      <div v-if="rejectTarget !== null" class="modal-overlay" @click.self="rejectTarget = null">
        <div class="modal-box">
          <h3>驳回提现申请</h3>
          <p class="modal-desc">请输入驳回原因（选填）：</p>
          <textarea
            v-model="rejectReason"
            placeholder="请输入驳回原因..."
            class="modal-textarea"
            rows="3"
          ></textarea>
          <div class="modal-actions">
            <button class="btn btn-ghost" @click="rejectTarget = null">取消</button>
            <button class="btn btn-danger" @click="confirmReject" :disabled="actionLoading">
              {{ actionLoading ? '处理中...' : '确认驳回' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* ============ Stats ============ */
.stats-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.stat-item {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 100px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-muted);
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
  font-family: 'JetBrains Mono', monospace;
}

.stat-value.warning {
  color: var(--warning);
}

.stat-value.primary {
  color: var(--primary);
}

.stat-value.danger {
  color: var(--danger);
}

/* ============ Action Bar ============ */
.action-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.filter-tabs {
  display: flex;
  gap: 4px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 3px;
}

.filter-btn {
  padding: 6px 14px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.filter-btn.active {
  background: var(--primary);
  color: #fff;
}

.filter-btn:hover:not(.active) {
  color: var(--text);
}

.action-msg {
  font-size: 13px;
  animation: fadeIn 0.3s ease;
}

/* ============ Card List ============ */
.card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.withdrawal-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  transition: border-color 0.15s;
}

.withdrawal-card:hover {
  border-color: rgba(255, 255, 255, 0.1);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.card-streamer {
  display: flex;
  align-items: center;
  gap: 10px;
}

.streamer-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--primary-dim);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
}

.streamer-name {
  font-weight: 600;
  font-size: 14px;
}

.streamer-meta {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.card-amount {
  text-align: right;
}

.amount-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--warning);
  font-family: 'JetBrains Mono', monospace;
}

.card-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-info {
  font-size: 12px;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.info-divider {
  color: var(--border);
}

.remark-text {
  color: var(--danger);
}

.card-actions {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-shrink: 0;
}

.status-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 10px;
  font-size: 12px;
  border: 1px solid;
  font-weight: 500;
}

.empty-state {
  text-align: center;
  padding: 48px;
  color: var(--text-muted);
}

/* ============ Buttons ============ */
.btn {
  padding: 6px 14px;
  border-radius: var(--radius);
  font-size: 12px;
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

.btn-success {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
  border-color: var(--primary);
}

.btn-success:hover:not(:disabled) {
  background: rgba(66, 184, 131, 0.25);
}

.btn-danger {
  background: rgba(224, 108, 117, 0.15);
  color: var(--danger);
  border-color: var(--danger);
}

.btn-danger:hover:not(:disabled) {
  background: rgba(224, 108, 117, 0.25);
}

.btn-ghost:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.05);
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
  margin-bottom: 16px;
}

.modal-textarea {
  width: 100%;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 14px;
  outline: none;
  resize: vertical;
  margin-bottom: 20px;
  font-family: inherit;
}

.modal-textarea:focus {
  border-color: var(--primary);
}

.modal-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
