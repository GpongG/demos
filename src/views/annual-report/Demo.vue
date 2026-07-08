<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue'
import { useAnnualReport } from '../../composables/useAnnualReport'
import { useAnimatedCounter } from '../../composables/useAnimatedCounter'

const report = useAnnualReport()

// 内容始终可见，翻页动效仅依赖 scroll-wrapper 的 CSS transition

/** 先解锁下一章节（加入 DOM），再平滑滚动过去 */
async function handleNext() {
  if (report.isAnimating.value) return
  const nextStep = report.currentStep.value + 1
  if (nextStep >= report.totalSteps.value) return
  // Step 1: 解锁下一章节（v-if 使其进入 DOM）
  report.revealNext()
  // Step 2: 等 Vue 渲染 + 浏览器排版
  await nextTick()
  await new Promise((r) => setTimeout(r, 20))
  // Step 3: 记录步骤（进度条更新用）
  report.next()
  // Step 4: 平滑滚动到目标 section
  const sections = document.querySelectorAll('.report-section')
  const target = sections[nextStep]
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

// ── 动画数字（数据页） ──
const linesOfCode = useAnimatedCounter(1234567, 2000)
const codingDays = useAnimatedCounter(365, 1500)
const commits = useAnimatedCounter(847, 1500)

watch(
  () => report.currentStep.value,
  (step) => {
    if (step === 1) {
      linesOfCode.start()
      codingDays.start()
      commits.start()
    }
  },
)

// ── 柱状图（数据页） ──
const barData = [
  { label: 'JavaScript', value: 42, color: '#f7df1e' },
  { label: 'TypeScript', value: 28, color: '#3178c6' },
  { label: 'Python', value: 15, color: '#3572a5' },
  { label: 'CSS', value: 10, color: '#563d7c' },
  { label: '其他', value: 5, color: '#888' },
]
const barVisible = ref(false)

watch(
  () => report.currentStep.value,
  (step) => {
    if (step === 1) {
      nextTick(() => {
        barVisible.value = true
      })
    }
  },
)

// ── 问答选项 ──
const quizOptions = [
  { value: 'frontend', emoji: '🎨', label: '前端魔法师', desc: 'CSS 艺术家，UI 细节控' },
  { value: 'backend', emoji: '⚙️', label: '后端架构师', desc: 'API 设计者，性能优化大师' },
  { value: 'fullstack', emoji: '🦄', label: '全栈工程师', desc: '前后通吃，一人成军' },
  { value: 'algorithm', emoji: '🧮', label: '算法达人', desc: 'LeetCode 刷题王，竞赛选手' },
]

const selectedQuiz = ref<string | null>(null)

function handleQuizAnswer(value: string) {
  if (selectedQuiz.value) return
  selectedQuiz.value = value
  // 解锁总结页，稍后自动滚动过去
  report.revealNext()
  report.answerQuiz('dev-type', value)
  // 延迟后滚动到总结页
  setTimeout(async () => {
    report.next()
    await nextTick()
    const sections = document.querySelectorAll('.report-section')
    const target = sections[report.currentStep.value]
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, 1200)
}

// ── 成就系统 ──
const badgeMap: Record<string, { badge: string; comment: string }> = {
  frontend: {
    badge: '🎨',
    comment:
      '你是一位像素级完美的前端魔法师，今年你用代码绘制了无数精美的界面！每个像素都凝结着你的匠心。',
  },
  backend: {
    badge: '⚙️',
    comment:
      '你是一位沉稳可靠的后端架构师，默默地支撑着整个系统的运转，你是团队最坚实的后盾！',
  },
  fullstack: {
    badge: '🦄',
    comment:
      '你是全能的全栈工程师，前端后端信手拈来，一人扛起整个项目，无所不能！',
  },
  algorithm: {
    badge: '🧮',
    comment:
      '你是思维敏捷的算法达人，再复杂的题目也难不倒你，你就是团队里的解题高手！',
  },
}

const achievement = computed(() => {
  const answer = report.quizAnswers.value['dev-type']
  if (answer && badgeMap[answer]) {
    return badgeMap[answer]
  }
  return {
    badge: '🌟',
    comment: '你是独一无二的开发者！你的代码之旅还在继续，明年更加精彩！',
  }
})

// ── 工具函数 ──
function formatNum(n: number): string {
  return n.toLocaleString()
}
</script>

<template>
  <div class="container demo">
    <!-- 顶部栏 -->
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>📊 2025 开发者年度报告</h1>
    </header>

    <!-- 进度条 -->
    <div class="progress-bar">
      <div class="progress-track">
        <div class="progress-fill" :style="{ width: report.progress.value + '%' }"></div>
      </div>
      <span class="progress-text">{{ Math.round(report.progress.value) }}%</span>
    </div>

    <!-- 滚动视口 -->
    <div class="scroll-viewport">
      <div class="scroll-wrapper">
        <!-- ════════════ 封面页 ════════════ -->
        <section v-if="0 < report.unlockedSteps.value" class="report-section cover">
          <div class="cover-content">
            <div class="cover-year">2025</div>
            <div class="cover-title">开发者年度报告</div>
            <div class="cover-sub">Your Developer Year in Review</div>
            <div class="cover-decoration">
              <span>{ }</span>
              <span>&lt;/&gt;</span>
              <span>()</span>
              <span>[]</span>
            </div>
            <button
              v-if="report.isFirstStep.value"
              class="btn btn-primary btn-lg cover-btn"
              @click="handleNext"
            >
              🎯 开始回顾
            </button>
          </div>
        </section>

        <!-- ════════════ 数据页 ════════════ -->
        <section v-if="1 < report.unlockedSteps.value" class="report-section stats">
          <div class="section-inner">
            <div class="section-header">
              <h2 class="section-title">📊 你的年度数据</h2>
              <p class="section-desc">过去一年，你创造了这些数字</p>
            </div>
            <div class="section-body">
              <div class="stats-grid">
              <div class="stat-card">
                <div class="stat-number">{{ formatNum(linesOfCode.value.value) }}</div>
                <div class="stat-label">行代码</div>
                <div class="stat-unit">累计编写</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">{{ formatNum(codingDays.value.value) }}</div>
                <div class="stat-label">天</div>
                <div class="stat-unit">持续编码</div>
              </div>
              <div class="stat-card">
                <div class="stat-number">{{ formatNum(commits.value.value) }}</div>
                <div class="stat-label">次提交</div>
                <div class="stat-unit">Git 提交</div>
              </div>
            </div>

            <!-- CSS 柱状图 -->
            <div class="chart-section">
              <h3 class="chart-title">语言使用分布</h3>
              <div class="bar-chart">
                <div v-for="item in barData" :key="item.label" class="bar-item">
                  <span class="bar-label">{{ item.label }}</span>
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      :style="{
                        width: barVisible ? item.value + '%' : '0%',
                        background: item.color,
                      }"
                    ></div>
                  </div>
                  <span class="bar-value">{{ item.value }}%</span>
                </div>
              </div>
            </div>
            </div>

            <div class="nav-buttons">
              <button class="btn btn-primary" @click="handleNext">
                下一步 →
              </button>
            </div>
          </div>
        </section>

        <!-- ════════════ 问答页 ════════════ -->
        <section v-if="2 < report.unlockedSteps.value" class="report-section quiz">
          <div class="section-inner">
            <div class="section-header">
              <h2 class="section-title">❓ 趣味问答</h2>
              <p class="section-desc">你觉得自己属于哪种开发者？</p>
            </div>
            <div class="section-body">
              <div class="quiz-options">
              <div
                v-for="opt in quizOptions"
                :key="opt.value"
                class="quiz-option"
                :class="{
                  selected: selectedQuiz === opt.value,
                  disabled: selectedQuiz !== null,
                }"
                @click="handleQuizAnswer(opt.value)"
              >
                <div class="quiz-option-emoji">{{ opt.emoji }}</div>
                <div class="quiz-option-label">{{ opt.label }}</div>
                <div class="quiz-option-desc">{{ opt.desc }}</div>
              </div>
            </div>
          </div>
          </div>
        </section>

        <!-- ════════════ 总结页 ════════════ -->
        <section v-if="3 < report.unlockedSteps.value" class="report-section summary">
          <div class="section-inner">
            <div class="section-header">
              <h2 class="section-title">🏆 你的年度成就</h2>
            </div>
            <div class="section-body">
              <div class="achievement-badge">{{ achievement.badge }}</div>
              <p class="achievement-comment">{{ achievement.comment }}</p>

              <div class="summary-stats">
                <div class="summary-stat">
                  <span class="summary-stat-value">{{ formatNum(linesOfCode.value.value) }}</span>
                  <span class="summary-stat-label">行代码</span>
                </div>
                <div class="summary-stat">
                  <span class="summary-stat-value">{{ formatNum(codingDays.value.value) }}</span>
                  <span class="summary-stat-label">天</span>
                </div>
                <div class="summary-stat">
                  <span class="summary-stat-value">{{ formatNum(commits.value.value) }}</span>
                  <span class="summary-stat-label">次提交</span>
                </div>
              </div>
            </div>

            <div class="nav-buttons">
              <button class="btn btn-ghost" @click="report.restart">
                🔄 重新开始
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ════════════════════
   布局
   ════════════════════ */
.demo {
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px 0;
  flex-shrink: 0;
}

.demo-header h1 {
  font-size: 20px;
  font-weight: 600;
}

.back {
  color: var(--text-muted);
  font-size: 14px;
  text-decoration: none;
}

.back:hover {
  color: var(--primary);
}

/* ════════════════════
   进度条
   ════════════════════ */
.progress-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 24px;
  flex-shrink: 0;
}

.progress-track {
  flex: 1;
  height: 4px;
  background: var(--border);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--primary), #5ce0a0);
  border-radius: 2px;
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.progress-text {
  font-size: 12px;
  color: var(--text-muted);
  min-width: 32px;
  text-align: right;
  font-family: 'JetBrains Mono', monospace;
}

/* ════════════════════
   滚动容器
   ════════════════════ */
.scroll-viewport {
  flex: 1;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  position: relative;
}

.scroll-wrapper {
  display: flex;
  flex-direction: column;
}

/* ════════════════════
   报告章节基类
   ════════════════════ */
.report-section {
  height: 100vh;
  scroll-snap-align: start;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 24px 32px;
  overflow-y: auto;
  box-sizing: border-box;
}

.section-inner {
  max-width: 640px;
  width: 100%;
  text-align: center;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.section-header {
  flex-shrink: 0;
}

.section-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 100%;
}

.section-title {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 4px;
}

.section-desc {
  color: var(--text-muted);
  font-size: 16px;
  margin-bottom: 24px;
}

/* ════════════════════
   导航按钮组 - 自动推到底部
   ════════════════════ */
.nav-buttons {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin-top: auto;
  padding-top: 24px;
}

/* ════════════════════
   无进场动画 — 内容始终可见
   视觉动效仅依赖 scroll-wrapper 的 CSS transition
   ════════════════════ */

/* ════════════════════
   封面页
   ════════════════════ */
.cover {
  background: linear-gradient(135deg, #0f0f0f 0%, #1a2332 50%, #0f0f0f 100%);
}

.cover-content {
  text-align: center;
}

.cover-year {
  font-size: 96px;
  font-weight: 800;
  background: linear-gradient(135deg, var(--primary), #5ce0a0, #7ee8c0);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  line-height: 1;
  letter-spacing: -3px;
}

.cover-title {
  font-size: 36px;
  font-weight: 700;
  margin-top: 8px;
}

.cover-sub {
  font-size: 16px;
  color: var(--text-muted);
  margin-top: 12px;
  letter-spacing: 1px;
}

.cover-decoration {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 24px;
  font-size: 24px;
  color: var(--text-muted);
  opacity: 0.4;
  font-family: 'JetBrains Mono', monospace;
}

.cover-btn {
  margin-top: 48px;
  padding: 14px 48px;
  font-size: 18px;
}

/* ════════════════════
   数据页
   ════════════════════ */
.stats {
  background: linear-gradient(135deg, #0f0f0f 0%, #1a1a2e 50%, #0f0f0f 100%);
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 40px;
}

.stat-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px 16px;
  text-align: center;
}

.stat-number {
  font-size: 36px;
  font-weight: 800;
  color: var(--primary);
  font-family: 'JetBrains Mono', monospace;
  line-height: 1.1;
}

.stat-label {
  font-size: 16px;
  font-weight: 600;
  margin-top: 8px;
}

.stat-unit {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 4px;
}

/* ── CSS 柱状图 ── */
.chart-section {
  margin-bottom: 40px;
}

.chart-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 20px;
  text-align: center;
}

.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 480px;
  margin: 0 auto;
}

.bar-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bar-label {
  width: 100px;
  text-align: right;
  font-size: 13px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.bar-track {
  flex: 1;
  height: 20px;
  background: var(--border);
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 1s cubic-bezier(0.4, 0, 0.2, 1);
}

.bar-value {
  width: 44px;
  font-size: 13px;
  color: var(--text-muted);
  font-family: 'JetBrains Mono', monospace;
  flex-shrink: 0;
}

/* ════════════════════
   问答页
   ════════════════════ */
.quiz {
  background: linear-gradient(135deg, #0f0f0f 0%, #1a2a1a 50%, #0f0f0f 100%);
}

.quiz-options {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  max-width: 560px;
  margin: 0 auto;
}

.quiz-option {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: var(--radius);
  padding: 24px 16px;
  text-align: center;
  cursor: pointer;
  transition: all 0.25s ease;
}

.quiz-option:hover:not(.disabled) {
  border-color: var(--primary);
  transform: translateY(-3px);
  box-shadow: 0 4px 16px rgba(66, 184, 131, 0.15);
}

.quiz-option.selected {
  border-color: var(--primary);
  background: rgba(66, 184, 131, 0.1);
  transform: translateY(-3px);
  box-shadow: 0 4px 16px rgba(66, 184, 131, 0.2);
}

.quiz-option.disabled:not(.selected) {
  cursor: default;
  opacity: 0.5;
  transform: none;
}

.quiz-option-emoji {
  font-size: 40px;
  margin-bottom: 8px;
}

.quiz-option-label {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 4px;
}

.quiz-option-desc {
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.4;
}

/* ════════════════════
   总结页
   ════════════════════ */
.summary {
  background: linear-gradient(135deg, #0f0f0f 0%, #1a2a2a 50%, #0f0f0f 100%);
}

.achievement-badge {
  font-size: 96px;
  margin-bottom: 24px;
  animation: badgeBounce 2s ease-in-out infinite;
}

@keyframes badgeBounce {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-10px) scale(1.05);
  }
}

.achievement-comment {
  font-size: 18px;
  line-height: 1.6;
  color: var(--text);
  max-width: 480px;
  margin: 0 auto 40px;
}

.summary-stats {
  display: flex;
  justify-content: center;
  gap: 32px;
  margin-bottom: 40px;
}

.summary-stat {
  text-align: center;
}

.summary-stat-value {
  display: block;
  font-size: 28px;
  font-weight: 800;
  color: var(--primary);
  font-family: 'JetBrains Mono', monospace;
}

.summary-stat-label {
  display: block;
  font-size: 13px;
  color: var(--text-muted);
  margin-top: 4px;
}
</style>
