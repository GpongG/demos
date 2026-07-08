<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { get, post } from '../../utils/http'
import { usePermissions } from '../../composables/usePermissions'

interface ApprovalItem {
  id: number
  applyNo: string
  applicant: string
  amount: number
  purpose: string
  applyTime: string
  status: 'pending' | 'approved' | 'rejected'
  approver?: string
  approveTime?: string
}

const approvals = ref<ApprovalItem[]>([])
const loading = ref(false)
const actionLoading = ref<Set<number>>(new Set())
const filterStatus = ref('pending')
const { can } = usePermissions()

const statusFilters = [
  { value: 'pending', label: '待审批' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'all', label: '全部' },
]

async function fetchApprovals() {
  loading.value = true
  try {
    const res: any = await get('/fund/approvals', { params: { status: filterStatus.value } })
    approvals.value = res.data.items || []
  } catch (err: any) {
    console.error('获取审批列表失败:', err)
  } finally {
    loading.value = false
  }
}

async function handleApprove(id: number) {
  actionLoading.value.add(id)
  try {
    await post(`/fund/approvals/${id}/approve`)
    await fetchApprovals()
  } catch (err: any) {
    console.error('审批通过失败:', err)
  } finally {
    actionLoading.value.delete(id)
  }
}

async function handleReject(id: number) {
  actionLoading.value.add(id)
  try {
    await post(`/fund/approvals/${id}/reject`)
    await fetchApprovals()
  } catch (err: any) {
    console.error('审批驳回失败:', err)
  } finally {
    actionLoading.value.delete(id)
  }
}

function formatMoney(val: number): string {
  return '¥' + val.toLocaleString('zh-CN', { minimumFractionDigits: 2 })
}

function formatTime(time: string): string {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function statusColor(status: string): string {
  const map: Record<string, string> = { pending: '#e5c07b', approved: '#42b883', rejected: '#e06c75' }
  return map[status] || '#888'
}

function statusLabel(status: string): string {
  const map: Record<string, string> = { pending: '待审批', approved: '已通过', rejected: '已驳回' }
  return map[status] || status
}

// 确认弹窗
const confirmModal = ref<{ show: boolean; type: 'approve' | 'reject'; id: number }>({ show: false, type: 'approve', id: 0 })

function openConfirm(type: 'approve' | 'reject', id: number) {
  confirmModal.value = { show: true, type, id }
}

function closeConfirm() {
  confirmModal.value = { show: false, type: 'approve', id: 0 }
}

async function doConfirm() {
  const { type, id } = confirmModal.value
  if (type === 'approve') await handleApprove(id)
  else await handleReject(id)
  closeConfirm()
}

watch(filterStatus, fetchApprovals)
onMounted(fetchApprovals)
</script>

<template>
  <div class="approval-page">
    <!-- 状态筛选 -->
    <div class="status-tabs">
      <button
        v-for="f in statusFilters"
        :key="f.value"
        :class="['status-tab', { active: filterStatus === f.value }]"
        @click="filterStatus = f.value"
      >
        {{ f.label }}
      </button>
    </div>

    <!-- 统计 -->
    <div class="approval-summary">
      <span>共 <strong>{{ approvals.length }}</strong> 条{{ filterStatus === 'pending' ? '待审批' : '' }}记录</span>
    </div>

    <!-- 审批列表 -->
    <div v-if="loading" class="loading-state">加载中...</div>

    <div v-else-if="approvals.length === 0" class="empty-state">
      <p>暂无审批记录</p>
    </div>

    <div v-else class="approval-list">
      <div v-for="item in approvals" :key="item.id" class="approval-card">
        <div class="card-top">
          <div class="card-info">
            <div class="card-title">
              <span class="card-id">{{ item.applyNo }}</span>
              <span class="card-purpose">{{ item.purpose }}</span>
            </div>
            <div class="card-meta">
              <span>申请人：{{ item.applicant }}</span>
              <span>申请时间：{{ formatTime(item.applyTime) }}</span>
              <span v-if="item.approver">审批人：{{ item.approver }}</span>
              <span v-if="item.approveTime">审批时间：{{ formatTime(item.approveTime) }}</span>
            </div>
          </div>
          <div class="card-amount">
            <span class="amount-value">{{ formatMoney(item.amount) }}</span>
            <span class="amount-status" :style="{ color: statusColor(item.status) }">{{ statusLabel(item.status) }}</span>
          </div>
        </div>

        <!-- 操作按钮：仅待审批状态显示 -->
        <div v-if="item.status === 'pending'" class="card-actions">
          <button
            v-permission:disabled="'fund:approval:approve'"
            class="btn btn-approve"
            :disabled="actionLoading.has(item.id)"
            @click="openConfirm('approve', item.id)"
          >
            {{ actionLoading.has(item.id) ? '处理中...' : '✅ 通过' }}
          </button>
          <button
            v-permission:disabled="'fund:approval:reject'"
            class="btn btn-reject"
            :disabled="actionLoading.has(item.id)"
            @click="openConfirm('reject', item.id)"
          >
            {{ actionLoading.has(item.id) ? '处理中...' : '❌ 驳回' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 确认弹窗 -->
    <Teleport to="body">
      <div v-if="confirmModal.show" class="modal-overlay" @click.self="closeConfirm">
        <div class="modal-box">
          <h3>{{ confirmModal.type === 'approve' ? '确认通过' : '确认驳回' }}</h3>
          <p>{{ confirmModal.type === 'approve' ? '确定要通过该审批申请吗？' : '确定要驳回该审批申请吗？' }}</p>
          <div class="modal-actions">
            <button class="btn btn-ghost" @click="closeConfirm">取消</button>
            <button
              :class="['btn', confirmModal.type === 'approve' ? 'btn-primary' : 'btn-danger']"
              @click="doConfirm"
            >
              确定
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.approval-page {
  max-width: 900px;
}

/* Status tabs */
.status-tabs {
  display: flex;
  gap: 2px;
  background: var(--bg);
  padding: 2px;
  border-radius: 8px;
  margin-bottom: 16px;
  width: fit-content;
}

.status-tab {
  padding: 6px 18px;
  font-size: 13px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s;
}

.status-tab:hover {
  color: var(--text);
}

.status-tab.active {
  background: var(--primary);
  color: #000;
  font-weight: 600;
}

/* Summary */
.approval-summary {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 12px;
}

/* Approval List */
.approval-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.approval-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  transition: border-color 0.2s;
}

.approval-card:hover {
  border-color: var(--primary);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.card-info {
  flex: 1;
}

.card-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.card-id {
  font-size: 12px;
  color: var(--text-muted);
  font-family: 'SF Mono', monospace;
}

.card-purpose {
  font-size: 15px;
  font-weight: 600;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12px;
  color: var(--text-muted);
}

.card-amount {
  text-align: right;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.amount-value {
  font-size: 20px;
  font-weight: 700;
  font-family: 'SF Mono', monospace;
}

.amount-status {
  font-size: 12px;
  font-weight: 500;
}

.card-actions {
  display: flex;
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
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
  background: var(--bg);
  color: var(--text);
}

.btn:hover:not(:disabled) {
  border-color: var(--primary);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-approve {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
  border-color: var(--primary);
}

.btn-approve:hover:not(:disabled) {
  background: rgba(66, 184, 131, 0.25);
}

.btn-reject {
  background: rgba(224, 108, 117, 0.15);
  color: var(--danger);
  border-color: var(--danger);
}

.btn-reject:hover:not(:disabled) {
  background: rgba(224, 108, 117, 0.25);
}

.btn-primary {
  background: var(--primary);
  color: #000;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-danger {
  background: var(--danger);
  color: #fff;
  border-color: var(--danger);
}

.btn-danger:hover:not(:disabled) {
  opacity: 0.85;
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

/* Loading & Empty */
.loading-state,
.empty-state {
  padding: 60px 20px;
  text-align: center;
  color: var(--text-muted);
}

/* Modal */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 0.2s ease;
}

.modal-box {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  width: 360px;
  animation: scaleIn 0.2s ease;
}

.modal-box h3 {
  font-size: 17px;
  margin-bottom: 8px;
}

.modal-box p {
  font-size: 14px;
  color: var(--text-muted);
  margin-bottom: 20px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}
</style>
