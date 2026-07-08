import { ref, computed, readonly } from 'vue'

/** 报告章节定义 */
export interface ReportSection {
  id: number
  type: 'cover' | 'stats' | 'quiz' | 'summary'
  title: string
}

const SECTIONS: readonly ReportSection[] = [
  { id: 0, type: 'cover', title: '2025 · 开发者年度报告' },
  { id: 1, type: 'stats', title: '你的年度数据' },
  { id: 2, type: 'quiz', title: '趣味问答' },
  { id: 3, type: 'summary', title: '你的年度成就' },
]

/**
 * 年度报告流程管理 composable
 * - 管理 4 个章节的翻页流程
 * - 支持前进、答题自动前进、重新开始
 * - 提供进度百分比、动画锁定等状态
 */
export function useAnnualReport() {
  const currentStep = ref(0)
  const isAnimating = ref(false)
  const quizAnswers = ref<Record<string, string>>({})
  /** 已解锁的章节数（未解锁的章节不在 DOM 中） */
  const unlockedSteps = ref(1)

  const totalSteps = computed(() => SECTIONS.length)
  const hasPrev = computed(() => currentStep.value > 0)
  const hasNext = computed(() => currentStep.value < unlockedSteps.value - 1)
  const progress = computed(() =>
    totalSteps.value > 1 ? (currentStep.value / (totalSteps.value - 1)) * 100 : 0,
  )
  const isFirstStep = computed(() => currentStep.value === 0)
  const isLastStep = computed(() => currentStep.value >= totalSteps.value - 1)
  const currentSection = computed(() => SECTIONS[currentStep.value])

  /** 前进到下一章节（状态更新，滚动由 UI 层处理） */
  function next() {
    if (currentStep.value >= totalSteps.value - 1) return
    currentStep.value++
  }

  /** 后退到上一章节（仅限已解锁的章节） */
  function prev() {
    if (currentStep.value <= 0) return
    currentStep.value--
  }

  /** 记录答题答案 */
  function answerQuiz(id: string, answer: string) {
    quizAnswers.value = { ...quizAnswers.value, [id]: answer }
  }

  /** 重置回到封面 */
  function restart() {
    currentStep.value = 0
    quizAnswers.value = {}
    isAnimating.value = false
    unlockedSteps.value = 1
  }

  /** 解锁下一章节（使其出现在 DOM 中） */
  function revealNext() {
    if (unlockedSteps.value < totalSteps.value) {
      unlockedSteps.value++
    }
  }

  return {
    /** 章节定义列表（只读） */
    sections: readonly(SECTIONS),
    /** 当前步骤索引（0-based） */
    currentStep: readonly(currentStep),
    /** 动画进行中标识 */
    isAnimating: readonly(isAnimating),
    /** 问答记录 */
    quizAnswers: readonly(quizAnswers),
    /** 已解锁章节数 */
    unlockedSteps: readonly(unlockedSteps),
    /** 总章节数 */
    totalSteps,
    /** 进度百分比 0~100 */
    progress,
    /** 是否第一步 */
    isFirstStep,
    /** 是否最后一步 */
    isLastStep,
    /** 是否有上一章节 */
    hasPrev,
    /** 当前章节信息 */
    currentSection,
    /** 前进到下一章节 */
    next,
    /** 后退到上一章节 */
    prev,
    /** 解锁下一章节 */
    revealNext,
    /** 记录答案并自动前进 */
    answerQuiz,
    /** 重新开始 */
    restart,
  }
}
