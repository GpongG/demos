<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useMonopolyGame } from '../../composables/useMonopolyGame'

const game = useMonopolyGame()

// 每个 cell 在 6×6 网格中的 grid-row / grid-column
const cellPositions: Record<number, { row: number; col: number }> = {
  0:  { row: 1, col: 1 },
  1:  { row: 1, col: 2 },
  2:  { row: 1, col: 3 },
  3:  { row: 1, col: 4 },
  4:  { row: 1, col: 5 },
  5:  { row: 1, col: 6 },
  6:  { row: 2, col: 6 },
  7:  { row: 3, col: 6 },
  8:  { row: 4, col: 6 },
  9:  { row: 5, col: 6 },
  10: { row: 6, col: 6 },
  11: { row: 6, col: 5 },
  12: { row: 6, col: 4 },
  13: { row: 6, col: 3 },
  14: { row: 6, col: 2 },
  15: { row: 6, col: 1 },
  16: { row: 5, col: 1 },
  17: { row: 4, col: 1 },
  18: { row: 3, col: 1 },
  19: { row: 2, col: 1 },
}

// 格子颜色映射
const cellColorMap: Record<string, string> = {
  start: 'linear-gradient(135deg, #f6d365, #fda085)',
  reward: 'linear-gradient(135deg, #a18cd1, #fbc2eb)',
  backward: 'linear-gradient(135deg, #4facfe, #00f2fe)',
  return: 'linear-gradient(135deg, #f093fb, #f5576c)',
  normal: 'linear-gradient(135deg, #2d2d2d, #3d3d3d)',
}

const cellBorderMap: Record<string, string> = {
  start: '#f6d365',
  reward: '#c084fc',
  backward: '#60a5fa',
  return: '#f472b6',
  normal: '#3d3d3d',
}

const multiRollProgressText = computed(() => {
  if (!game.isMultiRolling.value) return ''
  return `${game.multiRollProgress.value}/${game.multiRollTotal.value}`
})

function handleRoll() {
  game.takeTurn(false)
}

function handleMultiRoll() {
  game.takeMultiTurns(10)
}

function handleCloseReward() {
  game.closeRewardModal()
}

function handleCloseSummary() {
  game.closeMultiRollSummary()
}

function handleRestart() {
  game.startGame()
}

onMounted(() => {
  game.startGame()
})
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>大富翁小游戏</h1>
    </header>

    <div class="game-layout">
      <!-- ======== 棋盘区 ======== -->
      <div class="board-wrapper">
        <div class="board">
          <!-- 中心装饰 -->
          <div class="board-center">
            <div class="center-icon">🎲</div>
            <div class="center-text">大富翁</div>
          </div>

          <!-- 外围格子 -->
          <div
            v-for="cell in game.cells"
            :key="cell.id"
            class="cell"
            :class="[
              `cell-${cell.type}`,
              { 'is-player-here': game.playerPosition.value === cell.id },
            ]"
            :style="{
              gridRow: cellPositions[cell.id].row,
              gridColumn: cellPositions[cell.id].col,
              background: cellColorMap[cell.type],
              borderColor: cellBorderMap[cell.type],
            }"
          >
            <div class="cell-emoji">{{ cell.emoji }}</div>
            <div class="cell-name">{{ cell.name }}</div>
            <!-- 后退步数标签 -->
            <div v-if="cell.type === 'backward'" class="cell-badge">-{{ cell.steps }}</div>
            <!-- 玩家棋子 -->
            <div v-if="game.playerPosition.value === cell.id" class="player-piece">🧑</div>
          </div>
        </div>
      </div>

      <!-- ======== 右侧面板 ======== -->
      <div class="side-panel">
        <!-- 骰子区域 -->
        <div class="panel dice-panel">
          <div class="dice-display">
            <div class="dice-icon" :class="{ 'dice-rolling': game.isRolling.value }">
              {{ game.diceEmoji.value }}
            </div>
            <div class="dice-value">{{ game.diceValue.value }} 点</div>
          </div>

          <div class="btn-group">
            <button
              class="btn btn-primary btn-lg"
              :disabled="!game.canRoll.value"
              @click="handleRoll"
            >
              🎲 掷骰子
            </button>
            <button
              class="btn btn-ghost btn-lg"
              :disabled="!game.canRoll.value"
              @click="handleMultiRoll"
            >
              <template v-if="game.isMultiRolling.value">
                ⏳ 进行中 ({{ multiRollProgressText }})
              </template>
              <template v-else>
                ⚡ 一键10连
              </template>
            </button>
          </div>
        </div>

        <!-- 当前位置 -->
        <div class="panel info-panel">
          <div class="info-label">📍 当前位置</div>
          <div class="info-cell">
            <span class="info-emoji">{{ game.currentCell.value.emoji }}</span>
            <span class="info-name">{{ game.currentCell.value.name }}</span>
          </div>
          <div class="info-type">{{ game.currentCell.value.type === 'start' ? '起点' : game.currentCell.value.type === 'normal' ? '普通' : game.currentCell.value.type === 'reward' ? '奖励' : game.currentCell.value.type === 'backward' ? '后退' : '返回' }}</div>
        </div>

        <!-- 游戏记录 -->
        <div class="panel log-panel">
          <div class="log-header">📋 游戏记录</div>
          <div class="log-list">
            <div
              v-for="(msg, i) in game.moveHistory.value"
              :key="i"
              class="log-item"
            >
              {{ msg }}
            </div>
            <div v-if="game.moveHistory.value.length === 0" class="log-empty">
              暂无记录
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ======== 奖励弹窗 ======== -->
    <Teleport to="body">
      <div
        v-if="game.rewardModal.value?.visible"
        class="modal-overlay"
        @click.self="handleCloseReward"
      >
        <div class="reward-modal">
          <div class="reward-emoji">{{ game.rewardModal.value.emoji }}</div>
          <div class="reward-text">{{ game.rewardModal.value.text }}</div>
          <button class="btn btn-primary btn-lg" @click="handleCloseReward">
            太好了！🎉
          </button>
        </div>
      </div>
    </Teleport>

    <!-- ======== 10连结果汇总 ======== -->
    <Teleport to="body">
      <div
        v-if="game.multiRollSummary.value"
        class="modal-overlay"
        @click.self="handleCloseSummary"
      >
        <div class="summary-modal">
          <div class="summary-title">⚡ 10连结果汇总</div>
          <div class="summary-stats">
            <div class="stat-item">
              <span class="stat-icon">🎲</span>
              <span class="stat-label">掷骰次数</span>
              <span class="stat-value">{{ game.multiRollSummary.value.totalTurns }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-icon">🎁</span>
              <span class="stat-label">获得奖励</span>
              <span class="stat-value highlight-gold">{{ game.multiRollSummary.value.rewardCount }} 次</span>
            </div>
            <div class="stat-item">
              <span class="stat-icon">⏪</span>
              <span class="stat-label">被后退</span>
              <span class="stat-value highlight-blue">{{ game.multiRollSummary.value.backwardCount }} 次</span>
            </div>
            <div class="stat-item">
              <span class="stat-icon">🔙</span>
              <span class="stat-label">返回原点</span>
              <span class="stat-value highlight-pink">{{ game.multiRollSummary.value.returnCount }} 次</span>
            </div>
            <div class="stat-item final">
              <span class="stat-icon">📍</span>
              <span class="stat-label">最终位置</span>
              <span class="stat-value">{{ game.cells[game.multiRollSummary.value.finalPosition]?.emoji }} {{ game.cells[game.multiRollSummary.value.finalPosition]?.name }}</span>
            </div>
          </div>
          <div class="summary-logs">
            <div
              v-for="(log, i) in game.multiRollSummary.value.logs"
              :key="i"
              class="summary-log-item"
            >
              {{ log }}
            </div>
          </div>
          <button class="btn btn-primary btn-lg" @click="handleCloseSummary">
            知道了
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
/* ============================
   布局
   ============================ */
.game-layout {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}

/* ============================
   棋盘
   ============================ */
.board-wrapper {
  flex-shrink: 0;
}

.board {
  display: grid;
  grid-template-columns: repeat(6, 80px);
  grid-template-rows: repeat(6, 80px);
  gap: 3px;
  background: var(--border);
  border: 3px solid var(--border);
  border-radius: var(--radius);
  position: relative;
}

.board-center {
  grid-row: 2 / 6;
  grid-column: 2 / 6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--surface);
  border-radius: 4px;
  gap: 8px;
}

.center-icon {
  font-size: 40px;
}

.center-text {
  font-size: 20px;
  font-weight: 700;
  color: var(--primary);
  letter-spacing: 4px;
}

/* ============================
   格子
   ============================ */
.cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  border: 2px solid;
  position: relative;
  cursor: default;
  transition: transform 0.15s, box-shadow 0.15s;
  min-width: 0;
  overflow: hidden;
  gap: 2px;
  padding: 2px;
}

.cell:hover {
  transform: scale(1.05);
  z-index: 2;
}

.cell.is-player-here {
  box-shadow: 0 0 12px 4px rgba(66, 184, 131, 0.6);
  transform: scale(1.08);
  z-index: 3;
}

.cell-emoji {
  font-size: 22px;
  line-height: 1;
}

.cell-name {
  font-size: 10px;
  color: #1a1a1a;
  font-weight: 600;
  text-align: center;
  line-height: 1.2;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 起点/奖励格文字用深色背景时反白 */
.cell-start .cell-name,
.cell-reward .cell-name,
.cell-return .cell-name {
  color: #fff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
}

.cell-backward .cell-name {
  color: #1a1a1a;
}

.cell-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 4px;
}

.player-piece {
  position: absolute;
  bottom: -2px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 18px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.5));
  animation: bounce 1s ease-in-out infinite;
}

@keyframes bounce {
  0%, 100% { transform: translateX(-50%) translateY(0); }
  50% { transform: translateX(-50%) translateY(-4px); }
}

/* ============================
   左侧面板
   ============================ */
.side-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 220px;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}

/* ============================
   骰子
   ============================ */
.dice-panel {
  text-align: center;
}

.dice-display {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 16px;
}

.dice-icon {
  font-size: 56px;
  line-height: 1;
  transition: transform 0.1s;
}

.dice-rolling {
  animation: diceShake 0.5s ease-in-out;
}

@keyframes diceShake {
  0%, 100% { transform: rotate(0deg) scale(1); }
  25% { transform: rotate(20deg) scale(1.1); }
  50% { transform: rotate(-15deg) scale(1.15); }
  75% { transform: rotate(10deg) scale(1.1); }
}

.dice-value {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-muted);
}

.btn-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.btn-group .btn {
  width: 100%;
}

/* ============================
   当前位置
   ============================ */
.info-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-label {
  font-size: 13px;
  color: var(--text-muted);
}

.info-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.info-emoji {
  font-size: 28px;
}

.info-name {
  font-size: 16px;
  font-weight: 600;
}

.info-type {
  font-size: 12px;
  color: var(--text-muted);
  background: var(--border);
  padding: 2px 8px;
  border-radius: 4px;
  align-self: flex-start;
}

/* ============================
   游戏记录
   ============================ */
.log-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  max-height: 280px;
}

.log-header {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
  color: var(--text-muted);
}

.log-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.log-list::-webkit-scrollbar {
  width: 4px;
}

.log-list::-webkit-scrollbar-thumb {
  background: var(--border);
  border-radius: 2px;
}

.log-item {
  font-size: 12px;
  color: var(--text-muted);
  padding: 4px 6px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 4px;
  line-height: 1.4;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
}

.log-empty {
  color: var(--text-muted);
  font-size: 13px;
  text-align: center;
  padding: 16px;
}

/* ============================
   弹窗
   ============================ */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  animation: fadeIn 0.2s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* 奖励弹窗 */
.reward-modal {
  background: var(--surface);
  border: 2px solid var(--primary);
  border-radius: 16px;
  padding: 40px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
  animation: scaleIn 0.3s ease-out;
  min-width: 280px;
}

@keyframes scaleIn {
  from { transform: scale(0.5); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}

.reward-emoji {
  font-size: 72px;
  animation: rewardBounce 0.6s ease-in-out infinite;
}

@keyframes rewardBounce {
  0%, 100% { transform: scale(1) rotate(0deg); }
  25% { transform: scale(1.15) rotate(-5deg); }
  75% { transform: scale(1.15) rotate(5deg); }
}

.reward-text {
  font-size: 22px;
  font-weight: 700;
  color: var(--text);
}

/* 汇总弹窗 */
.summary-modal {
  background: var(--surface);
  border: 2px solid var(--primary);
  border-radius: 16px;
  padding: 32px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  animation: scaleIn 0.3s ease-out;
  min-width: 320px;
  max-width: 420px;
  max-height: 80vh;
}

.summary-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--primary);
}

.summary-stats {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 8px;
}

.stat-item.final {
  background: rgba(66, 184, 131, 0.1);
  border: 1px solid rgba(66, 184, 131, 0.3);
}

.stat-icon {
  font-size: 20px;
  width: 28px;
  text-align: center;
}

.stat-label {
  flex: 1;
  text-align: left;
  font-size: 14px;
  color: var(--text-muted);
}

.stat-value {
  font-size: 16px;
  font-weight: 700;
  color: var(--text);
}

.stat-value.highlight-gold {
  color: #f6d365;
}

.stat-value.highlight-blue {
  color: #60a5fa;
}

.stat-value.highlight-pink {
  color: #f472b6;
}

.summary-logs {
  width: 100%;
  max-height: 160px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
}

.summary-logs::-webkit-scrollbar {
  width: 4px;
}

.summary-logs::-webkit-scrollbar-thumb {
  background: var(--border);
  border-radius: 2px;
}

.summary-log-item {
  font-size: 11px;
  color: var(--text-muted);
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  padding: 2px 4px;
}

/* ============================
   通用按钮
   ============================ */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 14px;
  font-weight: 600;
  border-radius: var(--radius);
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}

.btn-primary:hover:not(:disabled) {
  background: #3aa876;
}

.btn-ghost {
  background: transparent;
  color: var(--primary);
  border-color: var(--primary);
}

.btn-ghost:hover:not(:disabled) {
  background: rgba(66, 184, 131, 0.1);
}

.btn-lg {
  padding: 12px 24px;
  font-size: 16px;
}

/* ============================
   响应式
   ============================ */
@media (max-width: 768px) {
  .game-layout {
    flex-direction: column;
    align-items: center;
  }

  .board {
    grid-template-columns: repeat(6, 60px);
    grid-template-rows: repeat(6, 60px);
  }

  .cell-emoji {
    font-size: 16px;
  }

  .cell-name {
    font-size: 8px;
  }

  .center-icon {
    font-size: 28px;
  }

  .center-text {
    font-size: 16px;
  }

  .side-panel {
    width: 100%;
    min-width: unset;
  }
}
</style>
