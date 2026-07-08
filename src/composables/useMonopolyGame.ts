/**
 * useMonopolyGame — 大富翁小游戏组合式函数
 *
 * 简化版大富翁：单玩家掷骰走棋盘，格子触发不同效果
 * - 🎁 奖励格 → 弹窗显示奖励内容
 * - ⏪ 后退格 → 后退 N 步
 * - 🔙 返回原点 → 回到起点
 * - ⚡ 一键10连 → 快速连续执行 10 回合 + 汇总
 */

import { ref, computed, readonly } from 'vue'

// ============================================================
// 类型定义
// ============================================================

export type CellType = 'start' | 'normal' | 'reward' | 'backward' | 'return'

export interface Cell {
  id: number
  type: CellType
  name: string
  emoji: string
  /** 奖励内容（reward 类型） */
  rewardText?: string
  rewardEmoji?: string
  /** 后退步数（backward 类型） */
  steps?: number
}

export type GamePhase = 'ready' | 'rolling' | 'moving' | 'result'

export interface TurnResult {
  dice: number
  from: number
  to: number
  cell: Cell
  triggeredBackward: boolean
  triggeredReturn: boolean
  triggeredReward: boolean
}

export interface MultiRollSummary {
  totalTurns: number
  rewardCount: number
  backwardCount: number
  returnCount: number
  finalPosition: number
  logs: string[]
}

// ============================================================
// 棋盘数据
// ============================================================

const CELLS: Cell[] = [
  { id: 0,  type: 'start',    name: '起点',          emoji: '🏁' },
  { id: 1,  type: 'normal',   name: '便利商店',      emoji: '🏪' },
  { id: 2,  type: 'reward',   name: '奖金红包',      emoji: '🎁', rewardText: '获得奖金 $200',   rewardEmoji: '💰' },
  { id: 3,  type: 'backward', name: '时光倒流',      emoji: '⏪', steps: 2 },
  { id: 4,  type: 'normal',   name: '果汁店',        emoji: '🧃' },
  { id: 5,  type: 'reward',   name: '嘉年华',        emoji: '🎪', rewardText: '免费游玩一次',    rewardEmoji: '🎠' },
  { id: 6,  type: 'normal',   name: '书店',          emoji: '📚' },
  { id: 7,  type: 'return',   name: '返回原点',      emoji: '🔙' },
  { id: 8,  type: 'normal',   name: '咖啡厅',        emoji: '☕' },
  { id: 9,  type: 'reward',   name: '幸运抽奖',      emoji: '🎊', rewardText: '抽中大奖 $500',   rewardEmoji: '🏆' },
  { id: 10, type: 'normal',   name: '花店',          emoji: '💐' },
  { id: 11, type: 'backward', name: '时光倒流',      emoji: '⏪', steps: 3 },
  { id: 12, type: 'normal',   name: '面包店',        emoji: '🍞' },
  { id: 13, type: 'reward',   name: '神秘礼物',      emoji: '🎁', rewardText: '获得神秘礼品',    rewardEmoji: '🎀' },
  { id: 14, type: 'normal',   name: '电影院',        emoji: '🎬' },
  { id: 15, type: 'reward',   name: '命运转盘',      emoji: '🎡', rewardText: '恭喜获得 $300',   rewardEmoji: '🪙' },
  { id: 16, type: 'normal',   name: '健身房',        emoji: '🏋️' },
  { id: 17, type: 'return',   name: '返回原点',      emoji: '🔙' },
  { id: 18, type: 'normal',   name: '游戏厅',        emoji: '🕹️' },
  { id: 19, type: 'reward',   name: '终极大奖',      emoji: '🎊', rewardText: '终极大奖 $888',   rewardEmoji: '👑' },
]

const TOTAL_CELLS = CELLS.length

// ============================================================
// Composable
// ============================================================

export function useMonopolyGame() {
  // --- 响应式状态 ---
  const playerPosition = ref(0)
  const phase = ref<GamePhase>('ready')
  const diceValue = ref(1)
  const isRolling = ref(false)
  const moveHistory = ref<string[]>([])
  const lastMessage = ref('点击「掷骰子」开始游戏')

  // 奖励弹窗
  const rewardModal = ref<{ visible: boolean; text: string; emoji: string } | null>(null)

  // 多连状态
  const isMultiRolling = ref(false)
  const multiRollProgress = ref(0)   // 已完成次数
  const multiRollTotal = ref(0)      // 总次数
  const multiRollSummary = ref<MultiRollSummary | null>(null)

  // --- 计算属性 ---
  const currentCell = computed(() => CELLS[playerPosition.value])
  const diceEmoji = computed(() => ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][diceValue.value - 1])
  const canRoll = computed(() => !isRolling.value && !isMultiRolling.value && phase.value !== 'moving')

  // --- 工具函数 ---
  function formatLog(msg: string) {
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    return `[${time}] ${msg}`
  }

  function addLog(msg: string) {
    moveHistory.value.unshift(formatLog(msg))
    if (moveHistory.value.length > 50) moveHistory.value.pop()
    lastMessage.value = msg
  }

  function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  // --- 核心方法 ---

  /** 重置游戏 */
  function startGame() {
    playerPosition.value = 0
    phase.value = 'ready'
    diceValue.value = 1
    isRolling.value = false
    moveHistory.value = []
    lastMessage.value = '点击「掷骰子」开始游戏'
    rewardModal.value = null
    isMultiRolling.value = false
    multiRollProgress.value = 0
    multiRollTotal.value = 0
    multiRollSummary.value = null
    addLog('游戏开始，从起点出发！')
  }

  /** 掷骰子动画 + 返回点数 */
  async function rollDice(): Promise<number> {
    isRolling.value = true
    phase.value = 'rolling'

    // 骰子快速跳动动画
    const animFrames = 8
    for (let i = 0; i < animFrames; i++) {
      diceValue.value = Math.floor(Math.random() * 6) + 1
      await delay(60)
    }

    const result = Math.floor(Math.random() * 6) + 1
    diceValue.value = result
    isRolling.value = false
    addLog(`掷出了 ${result} 点 ${diceEmoji.value}`)
    return result
  }

  /** 快速掷骰（用于多连，更快） */
  async function rollDiceFast(): Promise<number> {
    const result = Math.floor(Math.random() * 6) + 1
    diceValue.value = result
    await delay(150)
    return result
  }

  /** 前进 N 步（循环），返回最终位置 */
  async function moveForward(steps: number, fast = false): Promise<number> {
    phase.value = 'moving'
    const stepDelay = fast ? 60 : 150

    for (let i = 0; i < steps; i++) {
      playerPosition.value = (playerPosition.value + 1) % TOTAL_CELLS
      // 经过起点提示
      if (playerPosition.value === 0) {
        addLog('经过起点 🔄')
      }
      await delay(stepDelay)
    }

    phase.value = 'result'
    return playerPosition.value
  }

  /** 后退 N 步（循环），返回最终位置 */
  async function moveBackward(steps: number, fast = false): Promise<number> {
    phase.value = 'moving'
    const stepDelay = fast ? 80 : 200

    for (let i = 0; i < steps; i++) {
      playerPosition.value = (playerPosition.value - 1 + TOTAL_CELLS) % TOTAL_CELLS
      await delay(stepDelay)
    }

    phase.value = 'result'
    addLog(`被后退了 ${steps} 步，到达 ${currentCell.value.emoji} ${currentCell.value.name}`)
    return playerPosition.value
  }

  /** 回到起点 */
  async function returnToStart(fast = false): Promise<void> {
    phase.value = 'moving'
    const delayMs = fast ? 80 : 200

    // 逐格退回起点
    while (playerPosition.value !== 0) {
      playerPosition.value = (playerPosition.value - 1 + TOTAL_CELLS) % TOTAL_CELLS
      await delay(delayMs)
    }

    phase.value = 'result'
    addLog('被送回起点 🔙')
  }

  /** 处理落地逻辑 */
  function handleLanding(cellIndex: number): TurnResult {
    const cell = CELLS[cellIndex]
    const result: TurnResult = {
      dice: diceValue.value,
      from: (cellIndex - diceValue.value + TOTAL_CELLS * 10) % TOTAL_CELLS,
      to: cellIndex,
      cell,
      triggeredBackward: false,
      triggeredReturn: false,
      triggeredReward: false,
    }

    addLog(`到达 ${cell.emoji} ${cell.name}`)

    switch (cell.type) {
      case 'reward':
        result.triggeredReward = true
        rewardModal.value = {
          visible: true,
          text: cell.rewardText || '恭喜获得奖励！',
          emoji: cell.rewardEmoji || '🎉',
        }
        break
      case 'backward':
        result.triggeredBackward = true
        break
      case 'return':
        result.triggeredReturn = true
        break
    }

    return result
  }

  /** 处理落地逻辑（多连模式 — 不弹窗，仅记录） */
  function handleLandingMulti(cellIndex: number): TurnResult {
    const result = handleLanding(cellIndex)
    // 多连模式不弹奖励窗
    if (result.triggeredReward) {
      rewardModal.value = null
    }
    return result
  }

  /** 关闭奖励弹窗 */
  function closeRewardModal() {
    if (rewardModal.value) {
      rewardModal.value.visible = false
      rewardModal.value = null
    }
  }

  /** 单次完整回合 */
  async function takeTurn(fast = false): Promise<TurnResult> {
    const dice = fast ? await rollDiceFast() : await rollDice()
    await moveForward(dice, fast)

    // 处理落地
    const result = fast ? handleLandingMulti(playerPosition.value) : handleLanding(playerPosition.value)

    // 处理特殊格子效果
    if (result.triggeredBackward) {
      const steps = result.cell.steps || 2
      await moveBackward(steps, fast)
      // 后退后再次检查落地（递归处理）
      const cell = CELLS[playerPosition.value]
      if (cell.type === 'reward' && !fast) {
        rewardModal.value = {
          visible: true,
          text: cell.rewardText || '恭喜获得奖励！',
          emoji: cell.rewardEmoji || '🎉',
        }
      }
    }

    if (result.triggeredReturn) {
      await returnToStart(fast)
    }

    return result
  }

  /** 一键多连 */
  async function takeMultiTurns(count: number) {
    isMultiRolling.value = true
    multiRollTotal.value = count
    multiRollProgress.value = 0

    const summary: MultiRollSummary = {
      totalTurns: count,
      rewardCount: 0,
      backwardCount: 0,
      returnCount: 0,
      finalPosition: 0,
      logs: [],
    }

    addLog(`⚡ 开始 ${count} 连掷！`)

    for (let i = 0; i < count; i++) {
      multiRollProgress.value = i + 1
      const dice = await rollDiceFast()
      await moveForward(dice, true)
      const result = handleLandingMulti(playerPosition.value)

      if (result.triggeredReward) summary.rewardCount++
      if (result.triggeredBackward) {
        summary.backwardCount++
        const steps = result.cell.steps || 2
        await moveBackward(steps, true)
      }
      if (result.triggeredReturn) {
        summary.returnCount++
        await returnToStart(true)
      }

      summary.logs.push(`第${i + 1}回: 掷出${dice}点 → ${result.cell.emoji}${result.cell.name}`)
    }

    summary.finalPosition = playerPosition.value
    multiRollSummary.value = summary
    isMultiRolling.value = false

    addLog(`⚡ ${count} 连掷结束！最终在 ${currentCell.value.emoji} ${currentCell.value.name}`)
  }

  /** 关闭多连汇总 */
  function closeMultiRollSummary() {
    multiRollSummary.value = null
  }

  return {
    // 状态
    playerPosition: readonly(playerPosition),
    phase: readonly(phase),
    diceValue: readonly(diceValue),
    isRolling: readonly(isRolling),
    moveHistory: readonly(moveHistory),
    lastMessage: readonly(lastMessage),
    rewardModal,
    isMultiRolling: readonly(isMultiRolling),
    multiRollProgress: readonly(multiRollProgress),
    multiRollTotal: readonly(multiRollTotal),
    multiRollSummary,

    // 计算属性
    currentCell,
    diceEmoji,
    canRoll,

    // 常量
    cells: CELLS,
    totalCells: TOTAL_CELLS,

    // 方法
    startGame,
    rollDice,
    moveForward,
    moveBackward,
    returnToStart,
    handleLanding,
    closeRewardModal,
    takeTurn,
    takeMultiTurns,
    closeMultiRollSummary,
  }
}
