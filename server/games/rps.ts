/**
 * RPS Game Engine — 剪刀石头布实时对战游戏管理器
 *
 * 功能：
 *  - 玩家匹配队列管理
 *  - 游戏房间创建与状态管理（三局两胜制）
 *  - 回合裁决（rock > scissors > paper > rock）
 *  - 出拳超时处理（10 秒/回合）
 *  - 玩家断线处理
 */

import { WebSocket } from 'ws'

// ============================================================
// 类型定义
// ============================================================

export type Choice = 'rock' | 'paper' | 'scissors'
export type RoundResult = 'win' | 'lose' | 'draw'
export type GameResult = 'win' | 'lose' | 'draw'
export type GamePhase = 'playing' | 'finished'

export interface RPSMessage {
  type: string
  payload: Record<string, unknown>
}

interface Player {
  ws: WebSocket
  name: string
  choice: Choice | null
  roundScore: number
}

interface Round {
  choices: [Choice | null, Choice | null]
  result: RoundResult | 'pending'
  winnerIndex: number | null
}

interface RPSRoom {
  id: string
  players: [Player, Player]
  currentRound: number
  rounds: Round[]
  state: GamePhase
  roundTimer: ReturnType<typeof setTimeout> | null
  countdownInterval: ReturnType<typeof setInterval> | null
  countdownValue: number
}

// ============================================================
// 工具函数
// ============================================================

const CHOICE_EMOJI: Record<Choice, string> = {
  rock: '🪨',
  paper: '📄',
  scissors: '✂️',
}

function generateRoomId(): string {
  return Math.random().toString(36).substring(2, 8)
}

function determineWinner(c1: Choice, c2: Choice): 'p1' | 'p2' | 'draw' {
  if (c1 === c2) return 'draw'
  if (
    (c1 === 'rock' && c2 === 'scissors') ||
    (c1 === 'scissors' && c2 === 'paper') ||
    (c1 === 'paper' && c2 === 'rock')
  ) {
    return 'p1'
  }
  return 'p2'
}

function sendJSON(ws: WebSocket, type: string, payload: Record<string, unknown> = {}) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }))
  }
}

function sendToPlayer(player: Player, type: string, payload: Record<string, unknown> = {}) {
  sendJSON(player.ws, type, payload)
}

function sendToBoth(room: RPSRoom, type: string, makePayload: (index: number) => Record<string, unknown>) {
  room.players.forEach((player, i) => {
    sendToPlayer(player, type, makePayload(i))
  })
}

// ============================================================
// RPS 游戏管理器
// ============================================================

export class RPSGameManager {
  private matchingQueue: WebSocket[] = []
  private rooms = new Map<string, RPSRoom>()
  private wsToPlayer = new Map<WebSocket, { roomId: string; index: number }>()
  private wsToName = new Map<WebSocket, string>()

  /**
   * 处理来自客户端的 RPS 消息
   */
  handleMessage(ws: WebSocket, message: RPSMessage) {
    switch (message.type) {
      case 'rps:join':
        this.handleJoin(ws, message.payload as { name: string })
        break
      case 'rps:leave':
        this.handleLeave(ws)
        break
      case 'rps:choice':
        this.handleChoice(ws, message.payload as { choice: Choice })
        break
      case 'rps:restart':
        this.handleRestart(ws)
        break
      case 'rps:quit':
        this.handleQuit(ws)
        break
      default:
        sendJSON(ws, 'rps:error', { message: `Unknown message type: ${message.type}` })
    }
  }

  /**
   * 处理 WebSocket 断开连接，清理房间/队列
   */
  onDisconnect(ws: WebSocket) {
    // 从匹配队列中移除
    const queueIndex = this.matchingQueue.indexOf(ws)
    if (queueIndex !== -1) {
      this.matchingQueue.splice(queueIndex, 1)
      this.wsToName.delete(ws)
      return
    }

    // 从游戏中移除
    const playerInfo = this.wsToPlayer.get(ws)
    if (!playerInfo) return

    const room = this.rooms.get(playerInfo.roomId)
    if (!room) return

    const otherIndex = playerInfo.index === 0 ? 1 : 0
    const otherPlayer = room.players[otherIndex]

    // 清理定时器
    this.clearRoomTimers(room)

    // 通知对手
    sendToPlayer(otherPlayer, 'rps:opponent_left', {
      message: `${room.players[playerInfo.index].name} 已断开连接，你获得胜利！`,
    })

    // 清理房间
    this.cleanupRoom(room.id)
  }

  // ----------------------------------------------------------
  // 消息处理实现
  // ----------------------------------------------------------

  private handleJoin(ws: WebSocket, payload: { name: string }) {
    const name = (payload.name || '匿名玩家').trim().slice(0, 12)

    // 已在游戏中
    if (this.wsToPlayer.has(ws)) {
      sendJSON(ws, 'rps:error', { message: '已在游戏中' })
      return
    }

    // 已在队列中
    if (this.matchingQueue.includes(ws)) {
      sendJSON(ws, 'rps:error', { message: '已在匹配队列中' })
      return
    }

    this.wsToName.set(ws, name)
    this.matchingQueue.push(ws)

    sendJSON(ws, 'rps:waiting', { message: '正在匹配对手...' })

    // 检查是否有两个玩家匹配
    this.tryMatch()
  }

  private handleLeave(ws: WebSocket) {
    const queueIndex = this.matchingQueue.indexOf(ws)
    if (queueIndex !== -1) {
      this.matchingQueue.splice(queueIndex, 1)
      this.wsToName.delete(ws)
    }
  }

  private handleChoice(ws: WebSocket, payload: { choice: Choice }) {
    const playerInfo = this.wsToPlayer.get(ws)
    if (!playerInfo) {
      sendJSON(ws, 'rps:error', { message: '不在游戏中' })
      return
    }

    const room = this.rooms.get(playerInfo.roomId)
    if (!room || room.state === 'finished') return

    const player = room.players[playerInfo.index]
    const { choice } = payload

    if (!['rock', 'paper', 'scissors'].includes(choice)) {
      sendJSON(ws, 'rps:error', { message: '无效的出拳' })
      return
    }

    if (player.choice !== null) {
      sendJSON(ws, 'rps:error', { message: '已出拳，等待对手' })
      return
    }

    // 记录出拳
    player.choice = choice

    // 通知对手
    const otherIndex = playerInfo.index === 0 ? 1 : 0
    sendToPlayer(room.players[otherIndex], 'rps:opponent_ready', {})

    // 检查双方是否都出拳了
    const bothChosen = room.players[0].choice !== null && room.players[1].choice !== null
    if (bothChosen) {
      this.resolveRound(room)
    }
  }

  private handleRestart(ws: WebSocket) {
    const playerInfo = this.wsToPlayer.get(ws)
    if (!playerInfo) return

    const room = this.rooms.get(playerInfo.roomId)
    if (!room) return

    // 标记该玩家准备重新开始
    const player = room.players[playerInfo.index]
    // 使用一个临时属性标记
    ;(player as unknown as Record<string, unknown>)._restartReady = true

    const allReady = room.players.every(
      (p) => (p as unknown as Record<string, unknown>)._restartReady
    )

    if (allReady) {
      this.resetRoom(room)
    }
  }

  private handleQuit(ws: WebSocket) {
    const playerInfo = this.wsToPlayer.get(ws)
    if (!playerInfo) return

    const room = this.rooms.get(playerInfo.roomId)
    if (!room) return

    const otherIndex = playerInfo.index === 0 ? 1 : 0
    const otherPlayer = room.players[otherIndex]

    this.clearRoomTimers(room)

    sendToPlayer(otherPlayer, 'rps:opponent_left', {
      message: `${room.players[playerInfo.index].name} 已退出游戏`,
    })

    this.cleanupRoom(room.id)
    this.wsToName.delete(ws)
    this.wsToPlayer.delete(ws)
  }

  // ----------------------------------------------------------
  // 匹配逻辑
  // ----------------------------------------------------------

  private tryMatch() {
    while (this.matchingQueue.length >= 2) {
      const ws1 = this.matchingQueue.shift()!
      const ws2 = this.matchingQueue.shift()!

      const name1 = this.wsToName.get(ws1) || '玩家1'
      const name2 = this.wsToName.get(ws2) || '玩家2'

      const roomId = generateRoomId()

      const room: RPSRoom = {
        id: roomId,
        players: [
          { ws: ws1, name: name1, choice: null, roundScore: 0 },
          { ws: ws2, name: name2, choice: null, roundScore: 0 },
        ],
        currentRound: 1,
        rounds: [],
        state: 'playing',
        roundTimer: null,
        countdownInterval: null,
        countdownValue: 10,
      }

      this.rooms.set(roomId, room)
      this.wsToPlayer.set(ws1, { roomId, index: 0 })
      this.wsToPlayer.set(ws2, { roomId, index: 1 })

      // 通知双方匹配成功
      sendToPlayer(room.players[0], 'rps:matched', {
        roomId,
        round: 1,
        opponent: { name: name2 },
      })
      sendToPlayer(room.players[1], 'rps:matched', {
        roomId,
        round: 1,
        opponent: { name: name1 },
      })

      // 开始倒计时
      this.startCountdown(room)
    }
  }

  // ----------------------------------------------------------
  // 倒计时
  // ----------------------------------------------------------

  private startCountdown(room: RPSRoom) {
    room.countdownValue = 5

    // 先发送一次准备消息
    sendToBoth(room, 'rps:countdown', () => ({
      remaining: room.countdownValue,
    }))

    room.countdownInterval = setInterval(() => {
      room.countdownValue--

      sendToBoth(room, 'rps:countdown', () => ({
        remaining: room.countdownValue,
      }))

      if (room.countdownValue <= 0) {
        this.clearCountdown(room)
        // 倒计时结束，开始出拳阶段
        this.startChoicePhase(room)
      }
    }, 1000)
  }

  private clearCountdown(room: RPSRoom) {
    if (room.countdownInterval) {
      clearInterval(room.countdownInterval)
      room.countdownInterval = null
    }
  }

  // ----------------------------------------------------------
  // 出拳阶段
  // ----------------------------------------------------------

  private startChoicePhase(room: RPSRoom) {
    // 重置双方出拳
    room.players[0].choice = null
    room.players[1].choice = null

    sendToBoth(room, 'rps:choose', () => ({
      timeout: 10,
      message: '请出拳！',
      round: room.currentRound,
    }))

    // 设置 10 秒超时
    room.roundTimer = setTimeout(() => {
      this.handleRoundTimeout(room)
    }, 10000)
  }

  private handleRoundTimeout(room: RPSRoom) {
    const p1 = room.players[0]
    const p2 = room.players[1]

    // 未出拳的玩家自动判负
    const p1Choice = p1.choice
    const p2Choice = p2.choice

    if (p1Choice === null && p2Choice === null) {
      // 双方都没出拳，平局
      this.finalizeRound(room, null, null, 'draw')
    } else if (p1Choice === null) {
      // p1 超时，p2 获胜
      this.finalizeRound(room, null, p2Choice!, 'win', 1)
    } else if (p2Choice === null) {
      // p2 超时，p1 获胜
      this.finalizeRound(room, p1Choice!, null, 'win', 0)
    }
  }

  // ----------------------------------------------------------
  // 回合裁决
  // ----------------------------------------------------------

  private resolveRound(room: RPSRoom) {
    this.clearRoundTimer(room)

    const c1 = room.players[0].choice!
    const c2 = room.players[1].choice!

    const winner = determineWinner(c1, c2)

    if (winner === 'draw') {
      this.finalizeRound(room, c1, c2, 'draw')
    } else if (winner === 'p1') {
      room.players[0].roundScore++
      this.finalizeRound(room, c1, c2, 'win', 0)
    } else {
      room.players[1].roundScore++
      this.finalizeRound(room, c1, c2, 'win', 1)
    }
  }

  private finalizeRound(
    room: RPSRoom,
    c1: Choice | null,
    c2: Choice | null,
    result: RoundResult,
    winnerIndex?: number
  ) {
    // 记录回合
    const round: Round = {
      choices: [c1, c2],
      result,
      winnerIndex: winnerIndex ?? null,
    }
    room.rounds.push(round)

    // 发送本轮结果给双方
    const p1 = room.players[0]
    const p2 = room.players[1]

    const getResultForPlayer = (index: number): RoundResult => {
      if (result === 'draw') return 'draw'
      return winnerIndex === index ? 'win' : 'lose'
    }

    const p1Result = getResultForPlayer(0)
    const p2Result = getResultForPlayer(1)

    const makeRoundPayload = (index: number, myResult: RoundResult) => ({
      myChoice: room.players[index].choice,
      opponentChoice: room.players[1 - index].choice,
      result: myResult,
      scores: [p1.roundScore, p2.roundScore] as [number, number],
      round: room.currentRound,
    })

    sendToPlayer(p1, 'rps:round_result', makeRoundPayload(0, p1Result))
    sendToPlayer(p2, 'rps:round_result', makeRoundPayload(1, p2Result))

    // 检查是否有人达到 2 分
    if (p1.roundScore >= 2 || p2.roundScore >= 2) {
      this.endGame(room)
    } else {
      // 继续下一回合
      room.currentRound++
      // 短暂延迟后开始下一轮
      setTimeout(() => {
        if (room.state === 'playing') {
          this.startCountdown(room)
        }
      }, 1500)
    }
  }

  // ----------------------------------------------------------
  // 游戏结束
  // ----------------------------------------------------------

  private endGame(room: RPSRoom) {
    room.state = 'finished'
    this.clearRoundTimer(room)
    this.clearCountdown(room)

    const p1 = room.players[0]
    const p2 = room.players[1]

    let gameWinner: GameResult

    if (p1.roundScore > p2.roundScore) {
      gameWinner = 'win'
    } else if (p2.roundScore > p1.roundScore) {
      gameWinner = 'lose'
    } else {
      gameWinner = 'draw'
    }

    const getGameResultForPlayer = (index: number): GameResult => {
      const otherIndex = 1 - index
      if (room.players[index].roundScore > room.players[otherIndex].roundScore) return 'win'
      if (room.players[index].roundScore < room.players[otherIndex].roundScore) return 'lose'
      return 'draw'
    }

    sendToPlayer(p1, 'rps:game_over', {
      winner: getGameResultForPlayer(0),
      finalScores: [p1.roundScore, p2.roundScore] as [number, number],
      rounds: room.rounds.length,
    })

    sendToPlayer(p2, 'rps:game_over', {
      winner: getGameResultForPlayer(1),
      finalScores: [p2.roundScore, p1.roundScore] as [number, number],
      rounds: room.rounds.length,
    })

    // 清理 restart 标记
    ;(p1 as unknown as Record<string, unknown>)._restartReady = false
    ;(p2 as unknown as Record<string, unknown>)._restartReady = false
  }

  // ----------------------------------------------------------
  // 重置房间（再来一局）
  // ----------------------------------------------------------

  private resetRoom(room: RPSRoom) {
    room.players[0].choice = null
    room.players[1].choice = null
    room.players[0].roundScore = 0
    room.players[1].roundScore = 0
    room.currentRound = 1
    room.rounds = []
    room.state = 'playing'
    ;(room.players[0] as unknown as Record<string, unknown>)._restartReady = false
    ;(room.players[1] as unknown as Record<string, unknown>)._restartReady = false

    sendToBoth(room, 'rps:restarted', () => ({
      message: '新的一局开始！',
    }))

    this.startCountdown(room)
  }

  // ----------------------------------------------------------
  // 清理
  // ----------------------------------------------------------

  private clearRoundTimer(room: RPSRoom) {
    if (room.roundTimer) {
      clearTimeout(room.roundTimer)
      room.roundTimer = null
    }
  }

  private clearRoomTimers(room: RPSRoom) {
    this.clearRoundTimer(room)
    this.clearCountdown(room)
  }

  private cleanupRoom(roomId: string) {
    const room = this.rooms.get(roomId)
    if (!room) return

    this.clearRoomTimers(room)
    room.players.forEach((player) => {
      this.wsToPlayer.delete(player.ws)
      this.wsToName.delete(player.ws)
    })
    this.rooms.delete(roomId)
  }

  /**
   * 创建 RPS 消息处理器
   * 返回一个函数，接收 WebSocket 和解析后的消息对象
   */
  createHandler() {
    const manager = this
    return function handleRPSMessage(ws: WebSocket, message: RPSMessage) {
      manager.handleMessage(ws, message)
    }
  }
}
