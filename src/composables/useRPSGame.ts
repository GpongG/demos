/**
 * useRPSGame — 剪刀石头布实时对战组合式函数
 *
 * 内部封装 useWebSocket，通过 JSON 消息与服务端 RPS 游戏引擎通信。
 * 管理完整的客户端游戏状态机：idle → matching → countdown → choosing → result → gameOver
 */

import { ref, computed, readonly } from 'vue'
import { useWebSocket } from './useWebSocket'

// ============================================================
// 类型定义
// ============================================================

export type Choice = 'rock' | 'paper' | 'scissors'
export type GamePhase = 'idle' | 'matching' | 'countdown' | 'choosing' | 'result' | 'gameOver'
export type RoundResult = 'win' | 'lose' | 'draw'

export interface RoundRecord {
  myChoice: Choice | null
  opponentChoice: Choice | null
  result: RoundResult
  round: number
}

export interface GameState {
  phase: GamePhase
  playerName: string
  opponentName: string
  countdown: number
  myChoice: Choice | null
  opponentChoice: Choice | null
  currentRound: number
  scores: [number, number]
  roundResult: RoundResult | null
  gameResult: 'win' | 'lose' | 'draw' | null
  messages: string[]
  totalRounds: number
}

const CHOICE_LABEL: Record<Choice, string> = {
  rock: '石头',
  paper: '布',
  scissors: '剪刀',
}

const CHOICE_EMOJI: Record<Choice, string> = {
  rock: '🪨',
  paper: '📄',
  scissors: '✂️',
}

// ============================================================
// Composable
// ============================================================

export function useRPSGame() {
  // --- 响应式状态 ---
  const phase = ref<GamePhase>('idle')
  const playerName = ref('')
  const opponentName = ref('')
  const countdown = ref(5)
  const myChoice = ref<Choice | null>(null)
  const opponentChoice = ref<Choice | null>(null)
  const currentRound = ref(1)
  const scores = ref<[number, number]>([0, 0])
  const roundResult = ref<RoundResult | null>(null)
  const gameResult = ref<'win' | 'lose' | 'draw' | null>(null)
  const messages = ref<string[]>([])
  const totalRounds = ref(0)

  // --- 计算属性 ---
  const resultText = computed(() => {
    if (roundResult.value === 'win') return '🎉 你赢了这一回合！'
    if (roundResult.value === 'lose') return '😅 你输了这一回合！'
    if (roundResult.value === 'draw') return '🤝 平局！'
    return ''
  })

  const gameResultText = computed(() => {
    if (gameResult.value === 'win') return '🏆 恭喜你获得胜利！'
    if (gameResult.value === 'lose') return '💪 不要气馁，下次加油！'
    if (gameResult.value === 'draw') return '🤝 平局！旗鼓相当！'
    return ''
  })

  const myScoreText = computed(() => {
    const emoji = myChoice.value ? CHOICE_EMOJI[myChoice.value] : '❓'
    return `${emoji} ${scores.value[0]}`
  })

  const opponentScoreText = computed(() => {
    const emoji = opponentChoice.value ? CHOICE_EMOJI[opponentChoice.value] : '❓'
    return `${scores.value[1]} ${emoji}`
  })

  // --- WebSocket 连接 ---
  const ws = useWebSocket({
    url: `ws://${location.host}/ws`,
    onMessage(data) {
      handleServerMessage(data)
    },
  })

  // --- 消息处理 ---
  function handleServerMessage(raw: string) {
    let parsed: { type: string; payload: Record<string, unknown> }
    try {
      parsed = JSON.parse(raw)
    } catch {
      return
    }

    const { type, payload } = parsed

    switch (type) {
      case 'rps:waiting':
        phase.value = 'matching'
        addMessage('⏳ 正在匹配对手...')
        break

      case 'rps:matched':
        phase.value = 'countdown'
        opponentName.value = (payload.opponent as { name: string })?.name || '对手'
        currentRound.value = (payload.round as number) || 1
        scores.value = [0, 0]
        myChoice.value = null
        opponentChoice.value = null
        roundResult.value = null
        gameResult.value = null
        addMessage(`🎮 匹配成功！对手: ${opponentName.value}`)
        break

      case 'rps:countdown':
        phase.value = 'countdown'
        countdown.value = payload.remaining as number
        break

      case 'rps:choose':
        phase.value = 'choosing'
        currentRound.value = (payload.round as number) || currentRound.value
        myChoice.value = null
        opponentChoice.value = null
        roundResult.value = null
        addMessage(`✊ 第 ${currentRound.value} 回合开始，请出拳！`)
        break

      case 'rps:opponent_ready':
        addMessage('👀 对手已出拳，等待结果...')
        break

      case 'rps:round_result': {
        phase.value = 'result'
        myChoice.value = (payload.myChoice as Choice) || null
        opponentChoice.value = (payload.opponentChoice as Choice) || null
        roundResult.value = payload.result as RoundResult
        scores.value = payload.scores as [number, number]

        const myLabel = myChoice.value ? CHOICE_LABEL[myChoice.value] : '超时'
        const oppLabel = opponentChoice.value ? CHOICE_LABEL[opponentChoice.value] : '超时'
        const resultLabel =
          payload.result === 'win' ? '✅ 胜' : payload.result === 'lose' ? '❌ 负' : '🤝 平'
        addMessage(
          `第 ${payload.round as number} 回合：你 ${myLabel} vs ${oppLabel} ${resultLabel} (${scores.value[0]}:${scores.value[1]})`
        )
        break
      }

      case 'rps:game_over':
        phase.value = 'gameOver'
        gameResult.value = payload.winner as 'win' | 'lose' | 'draw'
        totalRounds.value = payload.rounds as number
        addMessage(
          `🏁 游戏结束！最终比分 ${gameResult.value === 'win' ? '🏆' : gameResult.value === 'lose' ? '💪' : '🤝'}`
        )
        break

      case 'rps:restarted':
        phase.value = 'countdown'
        scores.value = [0, 0]
        currentRound.value = 1
        myChoice.value = null
        opponentChoice.value = null
        roundResult.value = null
        gameResult.value = null
        addMessage('🔄 新的一局开始！')
        break

      case 'rps:opponent_left':
        phase.value = 'gameOver'
        gameResult.value = 'win'
        addMessage(`👋 ${(payload.message as string) || '对手已离开'}`)
        break

      case 'rps:error':
        addMessage(`⚠️ ${(payload.message as string) || '发生错误'}`)
        break
    }
  }

  function addMessage(msg: string) {
    messages.value.push(msg)
    if (messages.value.length > 50) messages.value.shift()
  }

  // --- 公开方法 ---

  /**
   * 加入匹配队列
   */
  function joinQueue(name: string) {
    const finalName = name.trim().slice(0, 12) || '匿名玩家'
    playerName.value = finalName
    ws.connect()
    ws.send(JSON.stringify({ type: 'rps:join', payload: { name: finalName } }))
    addMessage(`🎯 以 "${finalName}" 加入匹配...`)
  }

  /**
   * 退出匹配队列
   */
  function leaveQueue() {
    ws.send(JSON.stringify({ type: 'rps:leave', payload: {} }))
    ws.disconnect()
    phase.value = 'idle'
    addMessage('已取消匹配')
  }

  /**
   * 提交出拳
   */
  function submitChoice(choice: Choice) {
    if (phase.value !== 'choosing') return
    myChoice.value = choice
    ws.send(JSON.stringify({ type: 'rps:choice', payload: { choice } }))
    addMessage(`✋ 你出了 ${CHOICE_LABEL[choice]} ${CHOICE_EMOJI[choice]}`)
  }

  /**
   * 请求再来一局
   */
  function requestRestart() {
    ws.send(JSON.stringify({ type: 'rps:restart', payload: {} }))
    addMessage('🔄 请求再来一局，等待对手确认...')
  }

  /**
   * 退出当前游戏
   */
  function quitGame() {
    ws.send(JSON.stringify({ type: 'rps:quit', payload: {} }))
    ws.disconnect()
    resetState()
    addMessage('已退出游戏')
  }

  /**
   * 重置所有状态
   */
  function resetState() {
    phase.value = 'idle'
    playerName.value = ''
    opponentName.value = ''
    countdown.value = 5
    myChoice.value = null
    opponentChoice.value = null
    currentRound.value = 1
    scores.value = [0, 0]
    roundResult.value = null
    gameResult.value = null
    totalRounds.value = 0
    messages.value = []
  }

  // --- 返回 ---
  return {
    // 状态
    phase: readonly(phase),
    playerName: readonly(playerName),
    opponentName: readonly(opponentName),
    countdown: readonly(countdown),
    myChoice: readonly(myChoice),
    opponentChoice: readonly(opponentChoice),
    currentRound: readonly(currentRound),
    scores: readonly(scores),
    roundResult: readonly(roundResult),
    gameResult: readonly(gameResult),
    messages: readonly(messages),
    totalRounds: readonly(totalRounds),
    // 计算属性
    resultText,
    gameResultText,
    myScoreText,
    opponentScoreText,
    wsStatus: ws.status,
    // 方法
    joinQueue,
    leaveQueue,
    submitChoice,
    requestRestart,
    quitGame,
    resetState,
  }
}

export { CHOICE_LABEL, CHOICE_EMOJI }
