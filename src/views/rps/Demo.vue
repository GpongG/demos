<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRPSGame, CHOICE_LABEL, CHOICE_EMOJI, type Choice } from '../../composables/useRPSGame'

const phaseLabelMap: Record<string, string> = {
  idle: '等待开始',
  matching: '匹配中',
  countdown: '准备中',
  choosing: '出拳中',
  result: '结果',
  gameOver: '游戏结束',
}

const game = useRPSGame()
const playerNameInput = ref('')

const phaseLabel = computed(() => {
  return phaseLabelMap[game.phase.value] || '未知'
})

const wsStatusText = computed(() => {
  const map: Record<string, string> = {
    connecting: '连接中',
    connected: '已连接',
    disconnected: '已断开',
    reconnecting: '重连中',
  }
  return map[game.wsStatus.value] || game.wsStatus.value
})

const wsStatusColor = computed(() => {
  const map: Record<string, string> = {
    connecting: '#e5c07b',
    connected: '#42b883',
    disconnected: '#e06c75',
    reconnecting: '#e5c07b',
  }
  return map[game.wsStatus.value] || '#888'
})

const choices: Choice[] = ['rock', 'paper', 'scissors']

const choiceEmojiLarge: Record<Choice, string> = {
  rock: '🪨',
  paper: '📄',
  scissors: '✂️',
}

const canSubmitChoice = computed(() => game.phase.value === 'choosing')

function handleJoin() {
  if (!playerNameInput.value.trim()) return
  game.joinQueue(playerNameInput.value)
}

function handleLeave() {
  game.leaveQueue()
}

function handleChoice(choice: Choice) {
  game.submitChoice(choice)
}

function handleRestart() {
  game.requestRestart()
}

function handleQuit() {
  game.quitGame()
  playerNameInput.value = ''
}

function formatTime() {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <div class="container demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>剪刀石头布实时对战</h1>
    </header>

    <!-- 连接状态 -->
    <div class="status-bar">
      <div class="status-dot" :style="{ background: wsStatusColor }" />
      <span :style="{ color: wsStatusColor, fontWeight: 600 }">
        {{ wsStatusText }}
      </span>
      <span class="phase-badge" :class="game.phase.value">
        {{ phaseLabel }}
      </span>
    </div>

    <!-- ======== 匹配面板 ======== -->
    <div v-if="game.phase.value === 'idle'" class="panel match-panel">
      <div class="match-form">
        <h2>🎮 开始对战</h2>
        <p class="match-desc">输入昵称后点击"开始匹配"，系统将自动为你寻找对手</p>
        <div class="input-row">
          <input
            v-model="playerNameInput"
            placeholder="输入你的昵称..."
            maxlength="12"
            @keydown.enter="handleJoin"
          />
          <button
            class="btn btn-primary btn-lg"
            :disabled="!playerNameInput.trim()"
            @click="handleJoin"
          >
            开始匹配
          </button>
        </div>
      </div>
    </div>

    <!-- ======== 匹配等待面板 ======== -->
    <div v-if="game.phase.value === 'matching'" class="panel matching-panel">
      <div class="matching-content">
        <div class="spinner" />
        <h2>正在匹配对手...</h2>
        <p class="player-name">以 <strong>{{ game.playerName.value }}</strong> 身份加入</p>
        <button class="btn btn-danger" @click="handleLeave">取消匹配</button>
      </div>
    </div>

    <!-- ======== 对战面板 ======== -->
    <div
      v-if="
        game.phase.value === 'countdown' ||
        game.phase.value === 'choosing' ||
        game.phase.value === 'result'
      "
      class="panel battle-panel"
    >
      <!-- 计分板 -->
      <div class="scoreboard">
        <div class="player-info me">
          <span class="player-name">{{ game.playerName.value }}</span>
          <span class="score">{{ game.scores.value[0] }}</span>
        </div>
        <div class="vs">VS</div>
        <div class="player-info opponent">
          <span class="score">{{ game.scores.value[1] }}</span>
          <span class="player-name">{{ game.opponentName.value }}</span>
        </div>
      </div>

      <!-- 回合信息 -->
      <div class="round-info">第 {{ game.currentRound.value }} 回合</div>

      <!-- 倒计时 -->
      <div v-if="game.phase.value === 'countdown'" class="countdown-section">
        <div class="countdown-number" :class="{ pulse: game.countdown.value <= 3 }">
          {{ game.countdown.value }}
        </div>
        <div class="countdown-label">准备...</div>
      </div>

      <!-- 出拳区域 -->
      <div v-if="game.phase.value === 'choosing'" class="choose-section">
        <div class="choose-hint">✊ 请出拳！</div>
        <div class="choice-buttons">
          <button
            v-for="c in choices"
            :key="c"
            class="choice-btn"
            :class="{ selected: game.myChoice.value === c }"
            :disabled="!canSubmitChoice"
            @click="handleChoice(c)"
          >
            <span class="choice-emoji">{{ choiceEmojiLarge[c] }}</span>
            <span class="choice-label">{{ CHOICE_LABEL[c] }}</span>
          </button>
        </div>
      </div>

      <!-- 结果区域 -->
      <div v-if="game.phase.value === 'result'" class="result-section">
        <div class="result-showdown">
          <div class="showdown-player">
            <div class="showdown-emoji">{{ game.myChoice.value ? CHOICE_EMOJI[game.myChoice.value] : '❌' }}</div>
            <div class="showdown-label">{{ game.myChoice.value ? CHOICE_LABEL[game.myChoice.value] : '超时' }}</div>
            <div class="showdown-name">{{ game.playerName.value }}</div>
          </div>
          <div class="showdown-vs">⚔️</div>
          <div class="showdown-player">
            <div class="showdown-emoji">{{ game.opponentChoice.value ? CHOICE_EMOJI[game.opponentChoice.value] : '❌' }}</div>
            <div class="showdown-label">{{ game.opponentChoice.value ? CHOICE_LABEL[game.opponentChoice.value] : '超时' }}</div>
            <div class="showdown-name">{{ game.opponentName.value }}</div>
          </div>
        </div>
        <div class="result-text" :class="game.roundResult.value || ''">
          {{ game.resultText.value }}
        </div>
      </div>
    </div>

    <!-- ======== 游戏结束面板 ======== -->
    <div v-if="game.phase.value === 'gameOver'" class="panel gameover-panel">
      <div class="gameover-content">
        <div class="gameover-icon">
          {{ game.gameResult.value === 'win' ? '🏆' : game.gameResult.value === 'lose' ? '💪' : '🤝' }}
        </div>
        <h2>{{ game.gameResultText.value }}</h2>
        <div class="final-scores">
          <div class="final-score-item">
            <span class="final-name">{{ game.playerName.value }}</span>
            <span class="final-score">{{ game.scores.value[0] }}</span>
          </div>
          <span class="final-colon">:</span>
          <div class="final-score-item">
            <span class="final-score">{{ game.scores.value[1] }}</span>
            <span class="final-name">{{ game.opponentName.value }}</span>
          </div>
        </div>
        <p class="total-rounds">共 {{ game.totalRounds.value }} 回合</p>
        <div class="gameover-actions">
          <button class="btn btn-primary btn-lg" @click="handleRestart">再来一局</button>
          <button class="btn btn-ghost btn-lg" @click="handleQuit">退出</button>
        </div>
      </div>
    </div>

    <!-- ======== 消息日志 ======== -->
    <div class="panel log-panel">
      <h3>对战日志</h3>
      <div class="log-list">
        <div v-if="game.messages.value.length === 0" class="log-empty">
          暂无日志，开始对战吧！
        </div>
        <div
          v-for="(msg, i) in game.messages.value"
          :key="i"
          class="log-item"
        >
          <span class="log-time">{{ formatTime() }}</span>
          <span class="log-msg">{{ msg }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ---- 基础布局 ---- */

.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 24px 0;
}

.demo-header h1 {
  font-size: 24px;
}

.back {
  color: var(--text-muted);
  font-size: 14px;
  transition: color 0.2s;
}

.back:hover {
  color: var(--primary);
}

/* ---- 状态栏 ---- */

.status-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin-bottom: 16px;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.phase-badge {
  margin-left: auto;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  background: var(--primary-dim);
  color: var(--primary);
}

.phase-badge.matching {
  background: #35495e;
  color: #e5c07b;
}

.phase-badge.countdown,
.phase-badge.choosing {
  background: #35495e;
  color: #42b883;
}

.phase-badge.result {
  background: #35495e;
  color: #61afef;
}

.phase-badge.gameOver {
  background: #3e2a2a;
  color: #e06c75;
}

/* ---- 通用面板 ---- */

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  margin-bottom: 16px;
}

/* ---- 匹配面板 ---- */

.match-form {
  text-align: center;
  padding: 40px 20px;
}

.match-form h2 {
  font-size: 28px;
  margin-bottom: 12px;
}

.match-desc {
  color: var(--text-muted);
  margin-bottom: 24px;
  font-size: 14px;
}

.input-row {
  display: flex;
  gap: 12px;
  max-width: 420px;
  margin: 0 auto;
}

.input-row input {
  flex: 1;
  padding: 12px 16px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text);
  font-size: 16px;
  font-family: inherit;
  outline: none;
}

.input-row input:focus {
  border-color: var(--primary);
}

.btn-lg {
  padding: 12px 28px;
  font-size: 16px;
}

/* ---- 匹配等待面板 ---- */

.matching-panel {
  text-align: center;
  padding: 60px 20px;
}

.matching-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.matching-content h2 {
  font-size: 24px;
  color: var(--text);
}

.player-name {
  color: var(--text-muted);
  font-size: 14px;
  margin-bottom: 8px;
}

.spinner {
  width: 48px;
  height: 48px;
  border: 4px solid var(--border);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* ---- 对战面板 ---- */

.battle-panel {
  text-align: center;
}

/* 计分板 */
.scoreboard {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 24px;
  margin-bottom: 16px;
}

.player-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.player-info .player-name {
  font-size: 14px;
  color: var(--text-muted);
}

.player-info .score {
  font-size: 42px;
  font-weight: 800;
  color: var(--text);
}

.player-info.me .score {
  color: var(--primary);
}

.player-info.opponent .score {
  color: var(--danger);
}

.vs {
  font-size: 20px;
  font-weight: 800;
  color: var(--text-muted);
}

/* 回合信息 */
.round-info {
  color: var(--text-muted);
  font-size: 14px;
  margin-bottom: 16px;
}

/* 倒计时 */
.countdown-section {
  padding: 40px 0;
}

.countdown-number {
  font-size: 96px;
  font-weight: 800;
  color: var(--primary);
  line-height: 1;
  transition: transform 0.2s;
}

.countdown-number.pulse {
  animation: countPulse 0.5s ease-in-out;
  color: var(--warning);
}

@keyframes countPulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.15); }
  100% { transform: scale(1); }
}

.countdown-label {
  margin-top: 12px;
  color: var(--text-muted);
  font-size: 16px;
}

/* 出拳按钮 */
.choose-section {
  padding: 20px 0;
}

.choose-hint {
  font-size: 20px;
  margin-bottom: 24px;
  color: var(--text);
}

.choice-buttons {
  display: flex;
  justify-content: center;
  gap: 20px;
}

.choice-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px 28px;
  background: var(--bg);
  border: 2px solid var(--border);
  border-radius: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.choice-btn:hover:not(:disabled) {
  border-color: var(--primary);
  background: var(--surface);
  transform: translateY(-4px);
}

.choice-btn.selected {
  border-color: var(--primary);
  background: var(--primary-dim);
}

.choice-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.choice-emoji {
  font-size: 52px;
  line-height: 1;
}

.choice-label {
  font-size: 14px;
  color: var(--text-muted);
}

/* 结果展示 */
.result-section {
  padding: 20px 0;
}

.result-showdown {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 32px;
  margin-bottom: 20px;
}

.showdown-player {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.showdown-emoji {
  font-size: 72px;
  line-height: 1;
  animation: reveal 0.4s ease-out;
}

@keyframes reveal {
  0% { transform: scale(0.3); opacity: 0; }
  100% { transform: scale(1); opacity: 1; }
}

.showdown-label {
  font-size: 16px;
  color: var(--text-muted);
}

.showdown-name {
  font-size: 13px;
  color: var(--text-muted);
  opacity: 0.7;
}

.showdown-vs {
  font-size: 28px;
  color: var(--text-muted);
}

.result-text {
  font-size: 22px;
  font-weight: 700;
  margin-top: 8px;
}

.result-text.win {
  color: var(--primary);
}

.result-text.lose {
  color: var(--danger);
}

.result-text.draw {
  color: var(--warning);
}

/* ---- 游戏结束面板 ---- */

.gameover-panel {
  text-align: center;
  padding: 48px 24px;
}

.gameover-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.gameover-icon {
  font-size: 72px;
  animation: bounce 0.6s ease-out;
}

@keyframes bounce {
  0% { transform: scale(0.2); }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); }
}

.gameover-content h2 {
  font-size: 28px;
}

.final-scores {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 20px;
}

.final-score-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.final-score {
  font-size: 48px;
  font-weight: 800;
  color: var(--text);
}

.final-name {
  font-size: 14px;
  color: var(--text-muted);
}

.final-colon {
  font-size: 36px;
  font-weight: 800;
  color: var(--text-muted);
}

.total-rounds {
  color: var(--text-muted);
  font-size: 14px;
}

.gameover-actions {
  display: flex;
  gap: 12px;
  margin-top: 8px;
}

/* ---- 日志面板 ---- */

.log-panel h3 {
  font-size: 15px;
  margin-bottom: 12px;
  color: var(--text-muted);
}

.log-list {
  max-height: 200px;
  overflow-y: auto;
}

.log-empty {
  color: var(--text-muted);
  font-size: 13px;
  font-style: italic;
}

.log-item {
  display: flex;
  gap: 10px;
  padding: 5px 0;
  font-size: 13px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.log-time {
  color: var(--text-muted);
  flex-shrink: 0;
  min-width: 70px;
}

.log-msg {
  color: var(--text);
}

/* ---- 按钮样式 ---- */

.btn {
  cursor: pointer;
  border: none;
  border-radius: var(--radius);
  padding: 8px 16px;
  font-size: 14px;
  font-family: inherit;
  transition: background 0.2s, opacity 0.2s;
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary {
  background: var(--primary);
  color: #000;
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-danger {
  background: var(--danger);
  color: #fff;
}

.btn-danger:hover:not(:disabled) {
  opacity: 0.85;
}

.btn-ghost {
  background: transparent;
  border: 1px solid var(--border);
  color: var(--text-muted);
}

.btn-ghost:hover {
  border-color: var(--text-muted);
}
</style>
