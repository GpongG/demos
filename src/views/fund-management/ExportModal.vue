<script setup lang="ts">
import { useExcelExport } from '../../composables/useExcelExport'

const { tasks, showModal, closeModal, cancelExport, removeTask, clearCompleted } = useExcelExport()

function statusLabel(status: string): string {
  const map: Record<string, string> = { pending: '等待中', exporting: '导出中', completed: '已完成', failed: '失败' }
  return map[status] || status
}

function statusColor(status: string): string {
  const map: Record<string, string> = { pending: '#888', exporting: '#e5c07b', completed: '#42b883', failed: '#e06c75' }
  return map[status] || '#888'
}
</script>

<template>
  <Teleport to="body">
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-box">
        <div class="modal-header">
          <h2>📥 导出任务</h2>
          <button class="btn-close" @click="closeModal">✕</button>
        </div>

        <div class="modal-body">
          <!-- 空状态 -->
          <div v-if="tasks.length === 0" class="empty-state">
            <p>暂无导出任务</p>
          </div>

          <!-- 任务列表 -->
          <div v-for="task in tasks" :key="task.id" class="export-task">
            <div class="task-info">
              <span class="task-name">{{ task.fileName }}</span>
              <span class="task-status" :style="{ color: statusColor(task.status) }">
                {{ statusLabel(task.status) }}
              </span>
            </div>

            <!-- 进度条 -->
            <div class="progress-bar">
              <div
                class="progress-fill"
                :class="task.status"
                :style="{ width: task.progress + '%' }"
              ></div>
            </div>

            <div class="task-bottom">
              <span class="task-progress">{{ task.progress }}%</span>
              <div class="task-actions">
                <!-- 可取消：只对正在进行的任务 -->
                <button
                  v-if="task.status === 'exporting' || task.status === 'pending'"
                  class="btn-cancel"
                  @click="cancelExport(task.id)"
                >
                  取消
                </button>
                <!-- 可移除：已完成或失败 -->
                <button
                  v-if="task.status === 'completed' || task.status === 'failed'"
                  class="btn-remove"
                  @click="removeTask(task.id)"
                >
                  移除
                </button>
              </div>
            </div>

            <!-- 错误信息 -->
            <p v-if="task.error" class="task-error">{{ task.error }}</p>
          </div>
        </div>

        <!-- 底部操作 -->
        <div class="modal-footer">
          <button class="btn btn-ghost" @click="clearCompleted" :disabled="!tasks.some(t => t.status === 'completed' || t.status === 'failed')">
            清除已完成
          </button>
          <button class="btn btn-primary" @click="closeModal">关闭</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px;
  animation: fadeIn 0.2s ease;
}

.modal-box {
  width: 480px;
  max-height: 80vh;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  display: flex;
  flex-direction: column;
  animation: scaleIn 0.2s ease;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);
}

.modal-header h2 {
  font-size: 17px;
  font-weight: 600;
}

.btn-close {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 16px;
  cursor: pointer;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.btn-close:hover {
  background: rgba(128, 128, 128, 0.1);
  color: var(--text);
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-state {
  text-align: center;
  padding: 30px 0;
  color: var(--text-muted);
}

/* Export Task */
.export-task {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 14px;
}

.task-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.task-name {
  font-size: 13px;
  font-weight: 500;
  word-break: break-all;
}

.task-status {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

/* Progress Bar */
.progress-bar {
  height: 6px;
  background: var(--border);
  border-radius: 3px;
  overflow: hidden;
  margin-bottom: 6px;
}

.progress-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.progress-fill.exporting {
  background: linear-gradient(90deg, var(--primary), #5ddb9a);
}

.progress-fill.completed {
  background: var(--primary);
}

.progress-fill.failed {
  background: var(--danger);
}

.task-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.task-progress {
  font-size: 11px;
  color: var(--text-muted);
  font-family: 'SF Mono', monospace;
}

.task-actions {
  display: flex;
  gap: 6px;
}

.btn-cancel,
.btn-remove {
  padding: 2px 8px;
  font-size: 11px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s;
}

.btn-cancel:hover {
  border-color: var(--danger);
  color: var(--danger);
}

.btn-remove:hover {
  border-color: var(--text-muted);
  color: var(--text);
}

.task-error {
  margin-top: 6px;
  font-size: 12px;
  color: var(--danger);
}

/* Footer */
.modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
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

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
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

.btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--text-muted);
}

.btn-ghost:hover:not(:disabled) {
  color: var(--text);
  background: rgba(128, 128, 128, 0.1);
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
