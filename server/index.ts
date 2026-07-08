/**
 * HTTP + WebSocket 混合服务器
 *
 * HTTP (Express):
 *  - RESTful API: /api/auth/login, /api/auth/refresh, /api/users/*
 *  - JWT 认证 + RBAC 权限控制
 *
 * WebSocket:
 *  - 接收客户端连接并维护心跳检测（ping/pong）
 *  - 支持简单的文本消息广播（除发送者外所有客户端）
 *  - 支持服务端主动断开连接（disconnect 指令）
 *  - 所有消息均会回显（echo）给发送者
 */

import { createServer } from 'http'
import express from 'express'
import cors from 'cors'
import { WebSocketServer, WebSocket } from 'ws'
import apiRouter from './api/index.js'
import { RPSGameManager, type RPSMessage } from './games/rps.js'

/** 服务监听端口 */
const PORT = 3002

// ---- Express HTTP ----
const app = express()
app.use(cors())
app.use(express.json())
app.use('/api', apiRouter)

// ---- HTTP Server (供 Express + WebSocket 共用) ----
const server = createServer(app)

// ---- WebSocket ----
const wss = new WebSocketServer({ server })

/**
 * 用于跟踪每个客户端连接的心跳存活状态
 *
 * 使用 WeakMap 而非 Map 的原因：
 *  - 当 WebSocket 连接关闭并被 GC 回收时，对应的 entry 也会自动被回收
 *  - 避免手动清理导致的内存泄漏风险
 *
 * value:
 *  - true:  上一次心跳周期内客户端有响应
 *  - false: 当前心跳周期内尚未收到响应（可能已断开）
 */
const aliveClients = new WeakMap<WebSocket, boolean>()

/** RPS 剪刀石头布游戏管理器 */
const rpsManager = new RPSGameManager()

console.log(`HTTP + WebSocket 服务已启动: http://localhost:${PORT}`)

// ============================================================
// 连接生命周期管理
// ============================================================

wss.on('connection', (ws, req) => {
  /** 客户端 IP 地址，用于日志追踪 */
  const ip = req.socket.remoteAddress
  console.log(`[+] 客户端连接: ${ip}`)

  // 标记新连接为存活状态
  aliveClients.set(ws, true)

  // ----------------------------------------------------------
  // 消息处理
  // ----------------------------------------------------------

  ws.on('message', (raw) => {
    const data = raw.toString()
    console.log(`[<] ${ip}: ${data}`)

    // ----- RPS 游戏消息 -----
    // 尝试解析 JSON，若 type 以 "rps:" 开头则转发给游戏管理器
    try {
      const parsed: RPSMessage = JSON.parse(data)
      if (parsed.type && parsed.type.startsWith('rps:')) {
        rpsManager.handleMessage(ws, parsed)
        return
      }
    } catch {
      // 非 JSON 消息，继续原有逻辑
    }

    // ----- 特殊指令：心跳请求 -----
    // 客户端可主动发送 ping 来测试连接是否正常
    if (data === 'ping') {
      ws.send('pong')
      return
    }

    // ----- 特殊指令：服务端主动断线 -----
    // 用于模拟服务端主动踢出客户端的场景
    if (data === 'disconnect') {
      console.log(`[!] 服务端主动断开: ${ip}`)
      ws.close()
      return
    }

    // ----- 常规消息：广播给其他客户端 -----
    // 遍历所有已连接的客户端，排除发送者自身和未处于 OPEN 状态的连接
    wss.clients.forEach((client) => {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(data)
      }
    })

    // ----- 回显消息给发送者 -----
    // 让发送者确认消息已被服务端接收并处理
    ws.send(`echo: ${data}`)
  })

  // ----------------------------------------------------------
  // 断开连接
  // ----------------------------------------------------------

  ws.on('close', () => {
    // 通知 RPS 游戏管理器清理房间/队列
    rpsManager.onDisconnect(ws)
    // 从心跳追踪中移除该连接，防止内存泄漏
    aliveClients.delete(ws)
    console.log(`[-] 客户端断开: ${ip}`)
  })

  // ----------------------------------------------------------
  // 错误处理
  // ----------------------------------------------------------

  ws.on('error', (err) => {
    console.error(`[x] 错误 ${ip}:`, err.message)
  })
})

// ============================================================
// 心跳检测机制
// ============================================================

/**
 * 每 30 秒执行一次心跳检测：
 *
 * 1. 检查所有客户端：若上一周期标记为 false（无响应），则 terminate() 强制断开
 * 2. 将存活标记重置为 false，等待客户端在下次 ping 前恢复为 true
 * 3. 向客户端发送 WebSocket 协议层的 ping 帧
 *
 * 注意：
 *  - `client.ping()` 发送的是 WebSocket 协议层的 ping 帧（不同于应用层 "ping" 消息）
 *  - 浏览器/ws 库会自动响应 pong 帧，该响应会触发 ws 内部机制
 *  - 但由于 ws 库不会自动回调更新我们的 WeakMap，
 *    真正将 aliveClients 置为 true 需要客户端显式发送 "ping" 消息
 */
const interval = setInterval(() => {
  wss.clients.forEach((client) => {
    // 上轮心跳未响应的客户端，强制断开
    if (!aliveClients.get(client)) {
      return client.terminate()
    }

    // 重置为本轮"未响应"状态
    aliveClients.set(client, false)

    // 发送协议层 ping，等待客户端 pong 回应
    client.ping()
  })
}, 30000)

// ============================================================
// 服务器关闭时清理定时器
// ============================================================

wss.on('close', () => {
  clearInterval(interval)
})

// ============================================================
// 操作提示
// ============================================================

console.log('操作说明:')
console.log('  - 发送 ping → 自动回复 pong (心跳)')
console.log('  - 发送 disconnect → 服务端主动断开连接 (模拟断线)')
console.log('  - 发送其他文本 → 回显 echo + 广播给其他客户端')

// ============================================================
// 启动 HTTP 服务
// ============================================================

server.listen(PORT, () => {
  console.log(`服务端已启动: http://localhost:${PORT}`)
})
