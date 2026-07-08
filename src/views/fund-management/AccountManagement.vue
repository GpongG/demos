<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { get, post } from '../../utils/http'
import { usePermissions } from '../../composables/usePermissions'

interface AccountItem {
  id: number
  accountNo: string
  accountName: string
  bankName: string
  balance: number
  freezeAmount: number
  status: 'active' | 'frozen' | 'closed'
  createdAt: string
}

interface AccountSummary {
  totalBalance: number
  totalFreeze: number
  totalCount: number
  activeCount: number
  frozenCount: number
}

const accounts = ref<AccountItem[]>([])
const summary = ref<AccountSummary>({
  totalBalance: 0,
  totalFreeze: 0,
  totalCount: 0,
  activeCount: 0,
  frozenCount: 0,
})
const loading = ref(false)
const { can } = usePermissions()

async function fetchAccounts() {
  loading.value = true
  try {
    const res: any = await get('/fund/accounts')
    accounts.value = res.data.accounts || []
    summary.value = res.data.summary
  } catch (err: any) {
    console.error('获取账户列表失败:', err)
  } finally {
    loading.value = false
  }
}

async function toggleFreeze(id: number) {
  try {
    await post(`/fund/accounts/${id}/freeze`)
    await fetchAccounts()
  } catch (err: any) {
    console.error('操作失败:', err)
  }
}

function formatMoney(val: number): string {
  return '¥' + val.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function statusLabel(status: string): string {
  const map: Record<string, string> = { active: '正常', frozen: '冻结', closed: '已销户' }
  return map[status] || status
}

function statusColor(status: string): string {
  const map: Record<string, string> = { active: '#42b883', frozen: '#e5c07b', closed: '#e06c75' }
  return map[status] || '#888'
}

onMounted(fetchAccounts)
</script>

<template>
  <div class="accounts-page">
    <!-- 概览卡片 -->
    <div class="summary-cards">
      <div class="summary-card">
        <div class="summary-icon">💰</div>
        <div class="summary-info">
          <span class="summary-label">总余额</span>
          <span class="summary-value primary">{{ formatMoney(summary.totalBalance) }}</span>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-icon">🔒</div>
        <div class="summary-info">
          <span class="summary-label">冻结金额</span>
          <span class="summary-value warning">{{ formatMoney(summary.totalFreeze) }}</span>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-icon">🏦</div>
        <div class="summary-info">
          <span class="summary-label">账户总数</span>
          <span class="summary-value">{{ summary.totalCount }}</span>
        </div>
      </div>
      <div class="summary-card">
        <div class="summary-icon">✅</div>
        <div class="summary-info">
          <span class="summary-label">正常 / 冻结</span>
          <span class="summary-value">{{ summary.activeCount }} / {{ summary.frozenCount }}</span>
        </div>
      </div>
    </div>

    <!-- 账户列表 -->
    <div class="table-card">
      <div class="table-card-header">
        <h3>企业账户列表</h3>
        <span class="table-count">共 {{ accounts.length }} 个账户</span>
      </div>
      <div v-if="loading" class="loading-state">加载中...</div>
      <table v-else class="data-table">
        <thead>
          <tr>
            <th>账号</th>
            <th>户名</th>
            <th>开户行</th>
            <th>余额</th>
            <th>冻结金额</th>
            <th>状态</th>
            <th>开户日期</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="acct in accounts" :key="acct.id">
            <td><code>{{ acct.accountNo }}</code></td>
            <td>{{ acct.accountName }}</td>
            <td>{{ acct.bankName }}</td>
            <td class="num">{{ formatMoney(acct.balance) }}</td>
            <td class="num">{{ acct.freezeAmount ? formatMoney(acct.freezeAmount) : '-' }}</td>
            <td>
              <span class="status-tag" :style="{ color: statusColor(acct.status), borderColor: statusColor(acct.status) }">
                {{ statusLabel(acct.status) }}
              </span>
            </td>
            <td>{{ acct.createdAt }}</td>
            <td>
              <button
                v-if="acct.status !== 'closed'"
                v-permission:disabled="'fund:account:freeze'"
                class="btn-action"
                :class="acct.status === 'frozen' ? 'btn-success' : 'btn-warning'"
                @click="toggleFreeze(acct.id)"
              >
                {{ acct.status === 'frozen' ? '解冻' : '冻结' }}
              </button>
              <span v-else class="text-muted">-</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.accounts-page {
  max-width: 1100px;
}

/* Summary Cards */
.summary-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

.summary-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  transition: border-color 0.2s;
}

.summary-card:hover {
  border-color: var(--primary);
}

.summary-icon {
  font-size: 28px;
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(66, 184, 131, 0.1);
  border-radius: 10px;
}

.summary-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.summary-label {
  font-size: 12px;
  color: var(--text-muted);
}

.summary-value {
  font-size: 20px;
  font-weight: 700;
}

.summary-value.primary {
  color: var(--primary);
}

.summary-value.warning {
  color: var(--warning);
}

/* Table Card */
.table-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}

.table-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
}

.table-card-header h3 {
  font-size: 15px;
  font-weight: 600;
}

.table-count {
  font-size: 12px;
  color: var(--text-muted);
}

.data-table {
  width: 100%;
  border-collapse: collapse;
}

.data-table th {
  padding: 10px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-align: left;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}

.data-table td {
  padding: 12px 14px;
  font-size: 13px;
  border-bottom: 1px solid var(--border);
}

.data-table tr:last-child td {
  border-bottom: none;
}

.data-table tr:hover td {
  background: rgba(66, 184, 131, 0.03);
}

.data-table td.num {
  font-family: 'SF Mono', monospace;
  text-align: right;
}

.data-table code {
  font-size: 12px;
  color: var(--text-muted);
}

.status-tag {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  border: 1px solid;
}

.btn-action {
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 12px;
  border: 1px solid;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-warning {
  background: rgba(229, 192, 123, 0.15);
  color: var(--warning);
  border-color: var(--warning);
}

.btn-warning:hover:not(:disabled) {
  background: rgba(229, 192, 123, 0.25);
}

.btn-success {
  background: rgba(66, 184, 131, 0.15);
  color: var(--primary);
  border-color: var(--primary);
}

.btn-success:hover:not(:disabled) {
  background: rgba(66, 184, 131, 0.25);
}

.btn-action:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.text-muted {
  color: var(--text-muted);
  font-size: 12px;
}

.loading-state {
  padding: 40px;
  text-align: center;
  color: var(--text-muted);
}
</style>
