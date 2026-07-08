/**
 * useExcelExport — 异步导出 Excel
 *
 * 功能：
 *  - 导出队列管理，支持多个导出任务
 *  - 轮询查询导出进度
 *  - 取消导出（模拟）
 *  - 导出完成通知
 */

import { ref, reactive, readonly, type Ref } from 'vue'
import { useTransactions } from './useTransactions'

// ============================================================
// 类型定义
// ============================================================

export interface ExportTask {
  id: string
  fileName: string
  status: 'pending' | 'exporting' | 'completed' | 'failed'
  progress: number
  error?: string
}

// ============================================================
// Composable
// ============================================================

export function useExcelExport() {
  const tasks = ref<ExportTask[]>([]) as Ref<ExportTask[]>
  const showModal = ref(false)
  const activeExportIds = new Set<string>()
  const pollTimers = new Map<string, ReturnType<typeof setInterval>>()

  // ---- 导出操作 ----

  async function startExport(fileName?: string) {
    const { exportExcel, queryExportProgress } = useTransactions()

    const task: ExportTask = {
      id: '',
      fileName: fileName || `导出_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '')}.xlsx`,
      status: 'pending',
      progress: 0,
    }

    try {
      const exportId = await exportExcel()
      task.id = exportId

      // 尝试从服务端获取文件名
      try {
        const initial = await queryExportProgress(exportId)
        if (initial.fileName) task.fileName = initial.fileName
      } catch {}

      tasks.value.unshift({ ...task })
      showModal.value = true

      // 更新为 exporting 状态
      const idx = tasks.value.findIndex((t) => t.id === exportId)
      if (idx !== -1) tasks.value[idx].status = 'exporting'

      // 开始轮询进度
      activeExportIds.add(exportId)
      pollProgress(exportId)
    } catch (err: any) {
      task.status = 'failed'
      task.error = err.message || '导出失败'
      tasks.value.unshift(task)
      showModal.value = true
    }
  }

  function pollProgress(exportId: string) {
    const { queryExportProgress } = useTransactions()

    const timer = setInterval(async () => {
      if (!activeExportIds.has(exportId)) {
        clearInterval(timer)
        pollTimers.delete(exportId)
        return
      }

      try {
        const result = await queryExportProgress(exportId)
        const idx = tasks.value.findIndex((t) => t.id === exportId)
        if (idx === -1) return

        tasks.value[idx].progress = result.progress
        tasks.value[idx].status = result.status as ExportTask['status']

        if (result.status === 'completed' || result.status === 'failed') {
          clearInterval(timer)
          pollTimers.delete(exportId)
          activeExportIds.delete(exportId)
          // 完成后再刷新一次显示 100%
          if (result.status === 'completed') {
            tasks.value[idx].progress = 100
          }
        }
      } catch {
        // 轮询出错忽略，继续尝试
      }
    }, 800)
  }

  function cancelExport(id: string) {
    activeExportIds.delete(id)
    const timer = pollTimers.get(id)
    if (timer) {
      clearInterval(timer)
      pollTimers.delete(id)
    }
    const idx = tasks.value.findIndex((t) => t.id === id)
    if (idx !== -1) {
      tasks.value[idx].status = 'failed'
      tasks.value[idx].error = '已取消'
    }
  }

  function removeTask(id: string) {
    const idx = tasks.value.findIndex((t) => t.id === id)
    if (idx !== -1) tasks.value.splice(idx, 1)
  }

  function clearCompleted() {
    tasks.value = tasks.value.filter((t) => t.status === 'pending' || t.status === 'exporting')
  }

  function openModal() {
    showModal.value = true
  }

  function closeModal() {
    showModal.value = false
  }

  return {
    /** 导出任务列表 */
    tasks: readonly(tasks) as Readonly<Ref<ExportTask[]>>,
    /** 导出弹窗显隐 */
    showModal,
    /** 发起导出 */
    startExport,
    /** 取消导出 */
    cancelExport,
    /** 移除单个任务 */
    removeTask,
    /** 清除已完成任务 */
    clearCompleted,
    /** 打开导出弹窗 */
    openModal,
    /** 关闭导出弹窗 */
    closeModal,
  }
}
