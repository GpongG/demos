/**
 * =============================================================================
 * useCSSWheel — 纯 CSS 2D 转盘抽奖核心 Composable
 * =============================================================================
 *
 * ## 与 Canvas 版的对比
 *
 * 此 Composable 与 useWheel2D.ts（Canvas 版）共享同一套后端 API（POST /api/lottery/spin），
 * 但渲染方案完全不同：
 *
 *   - Canvas 版：每帧调用 clearRect() + 重绘整个转盘（CPU 位图渲染）
 *   - CSS 版：    只更新 transform: rotate(Ndeg) 属性，浏览器合成器完成渲染（GPU 合成）
 *
 * ## 动画策略
 *
 * 本实现采用"全 RAF 驱动"策略，而非 CSS transition：
 *
 *   1. 使用 requestAnimationFrame 每一帧计算角度插值
 *   2. 将计算结果写入 angle.value，模板通过 :style="transform: rotate(Ndeg)" 绑定
 *   3. 为什么不使用 CSS transition？
 *      - 等待服务器阶段需要持续匀速旋转——transition 只能从 A→B，无法中途保持
 *      - CSS animation 无限旋转 + 切换到 transition 存在闪跳
 *      - RAF 可精确控制每一帧的角度值，缓动曲线完全可预测
 *
 * ## 状态机
 *
 *   idle → spinning(加速+匀速) → stopping(cubic ease-out) → idle
 *
 * @module useCSSWheel
 */

import { ref, readonly } from 'vue'
import { post } from '../utils/http'

// =============================================================================
// 类型定义
// =============================================================================

/**
 * 抽奖记录条目，存储在 history 数组中
 * @property id    - 唯一标识（使用 Date.now() 生成）
 * @property prize - 奖品名称（含 emoji，如 "🎁 一等奖"）
 * @property time  - 抽奖时间
 */
export interface LotteryRecord {
  id: number
  prize: string
  time: Date
}

// =============================================================================
// 常量
// =============================================================================

/** 8 个奖品的名称及对应 emoji，索引 0~7 */
export const PRIZES = [
  '🎁 一等奖', '🎉 二等奖', '🌟 三等奖', '🎈 四等奖',
  '💫 五等奖', '🍀 幸运奖', '👑 特等奖', '💎 钻石奖',
]

/**
 * 8 个扇区的颜色（与 PRIZES 按索引一一对应）
 * 选取饱和度/明度适中的颜色，确保深色主题下文字（白色）清晰可辨
 */
export const COLORS = [
  '#e06c75', '#e5c07b', '#42b883', '#61afef',
  '#c678dd', '#56b6c2', '#f97583', '#79b8ff',
]

/** 扇区数量（8 个） */
export const SEGMENTS = PRIZES.length

/**
 * 每个扇区的角度（度）
 * ARC = 360 / 8 = 45deg
 * conic-gradient 中每个颜色占 45deg
 */
export const ARC = 360 / SEGMENTS

// =============================================================================
// Composable
// =============================================================================

export function useCSSWheel() {
  // ===========================================================================
  // 响应式状态（暴露给组件模板使用）
  // ===========================================================================

  /**
   * 是否正在旋转（包含 spinning 和 stopping 两个阶段）
   * 组件用此值控制按钮 disabled 状态和旋转动画的显示
   */
  const spinning = ref(false)

  /**
   * 是否正在等待服务器响应
   * true  = 已发出 POST 请求但尚未收到响应——转盘匀速旋转，显示脉冲光环
   * false = 已收到响应或未在抽奖
   */
  const waitingForServer = ref(false)

  /** 本次抽奖结果名称，弹窗显示用（null = 尚未抽奖或已重置） */
  const result = ref<string | null>(null)

  /** 本次中奖扇区的索引（-1 = 尚未抽奖或已重置） */
  const prizeIndex = ref(-1)

  /** 历史记录数组，按时间倒序排列（最新一条在索引 0） */
  const history = ref<LotteryRecord[]>([])

  /** 累计抽奖次数 */
  const playCount = ref(0)

  /**
   * 模拟服务器延迟（毫秒），通过滑块组件配置
   * 范围：500ms ~ 8000ms，步长 100ms
   */
  const serverDelay = ref(2000)

  /**
   * 当前旋转角度（度），绑定到 CSS transform: rotate()
   * 这是驱动转盘旋转的唯一变量——动画循环每一帧更新此值，
   * Vue 响应式系统自动将新值同步到 DOM 的 style 属性。
   * 注意：此值会持续增长（累加额外圈数），不模 360，
   * 因为 CSS transform 接受任意数值，且累加值可用于角度计算。
   */
  const angle = ref(0)

  // ===========================================================================
  // 内部状态（非响应式，仅在动画循环中使用）
  // ===========================================================================

  /**
   * 动画阶段
   * - 'idle':     闲置，转盘静止，等待用户点击
   * - 'spinning':  旋转中，包含两个子阶段：
   *                 ① 加速（前 400ms，cubic ease-out 0→maxSpeed）
   *                 ② 匀速（保持 maxSpeed，等待服务器响应）
   * - 'stopping':  减速中，收到服务器响应后，cubic ease-out 缓动至目标角度
   */
  let phase: 'idle' | 'spinning' | 'stopping' = 'idle'

  /** requestAnimationFrame 的返回值，用于 cancelAnimationFrame 清理 */
  let rafId: number | null = null

  /** 上一帧的时间戳（ms），用于计算帧间隔 dt */
  let lastTimestamp = 0

  // ── Spinning 阶段状态 ──
  /** spin() 调用时的时间戳，用于计算已旋转时长 */
  let spinStartTime = 0

  /**
   * 当前角速度（度/秒）
   * 加速阶段从 0 增长到 maxSpinSpeed，匀速阶段保持 maxSpinSpeed
   */
  let spinSpeed = 0

  /**
   * 最大角速度：2.5 圈/秒 = 900 deg/s
   * 这是一个视觉上令人舒适的转速——足够快以显得有动感，
   * 又不会快到看不清扇区颜色和文字
   */
  const maxSpinSpeed = 360 * 2.5

  /**
   * 加速阶段时长：400ms
   * 从点击到达到 maxSpeed 的时间。太短则启动突兀，太长则响应感不足。
   * 配合 cubic ease-out 曲线，前快后慢，模拟物理加速的渐进感。
   */
  const spinAccelDuration = 400

  // ── Stopping 阶段状态 ──
  /** 进入 stopping 阶段时的瞬时角度，作为缓动起始值 */
  let stopStartAngle = 0

  /** 减速停止的目标角度 */
  let stopTargetAngle = 0

  /** 进入 stopping 阶段的时间戳 */
  let stopStartTime = 0

  /**
   * 减速持续时长（ms）
   * 范围 2500~4000ms，每次随机生成，避免每次停止节奏一致
   */
  let stopDuration = 0

  // ===========================================================================
  // 动画循环 animate()
  // ===========================================================================

  /**
   * RAF 动画循环——每一帧计算角度值并更新 angle ref
   *
   * 这是整个转盘的核心引擎。rafId 形成调用链：
   *   requestAnimationFrame(animate)
   *     → animate(timestamp)
   *       → 更新 angle.value
   *       → requestAnimationFrame(animate)  ← 递归，形成持续循环
   *
   * 停止条件：stopping 阶段 progress >= 1 时 return（不继续注册下一帧）
   *
   * @param timestamp - requestAnimationFrame 回调传入的高精度时间戳（ms）
   */
  function animate(timestamp: number) {
    // ── 计算帧间隔 dt ──
    // 首次调用时 lastTimestamp 为 0，用当前时间戳初始化
    if (!lastTimestamp) lastTimestamp = timestamp

    // 帧间隔 = (当前时间 - 上一帧时间) / 1000，单位：秒
    // 上限 0.05s（20fps），防止切后台后 dt 突增导致角度跳跃
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05)
    lastTimestamp = timestamp

    // ======================================================================
    // Phase: spinning
    // ======================================================================
    if (phase === 'spinning') {
      const elapsed = Date.now() - spinStartTime

      if (elapsed < spinAccelDuration) {
        // ── 加速阶段 ──
        // t ∈ [0, 1)，表示加速进度
        const t = elapsed / spinAccelDuration
        // cubic ease-out: 1 - (1 - t)³
        // 速度从 0 开始快速增长，然后逐渐趋近 maxSpeed
        // 这种曲线模拟了"启动时有力、加速后平滑"的物理感
        const eased = 1 - Math.pow(1 - t, 3)
        spinSpeed = maxSpinSpeed * eased
      } else {
        // ── 匀速等待阶段 ──
        // 已超过加速时长，保持最大速度匀速旋转
        // 在此阶段，转盘持续旋转直到 POST 请求返回
        // 如果服务器延迟 8s，转盘会旋转约 2.5 * 8 = 20 圈
        spinSpeed = maxSpinSpeed
      }

      // 角度累加：新角度 = 旧角度 + 角速度 × 时间间隔
      angle.value += spinSpeed * dt

      // 防止 angle.value 无限增长导致浮点精度问题
      // 当值超过 360000（1000 圈）时回退，保留最后几圈的角度
      if (angle.value > 360000) angle.value -= 360000
    }

    // ======================================================================
    // Phase: stopping
    // ======================================================================
    if (phase === 'stopping') {
      const elapsed = Date.now() - stopStartTime

      // progress ∈ [0, 1]，0 = 开始减速，1 = 停止完成
      const progress = Math.min(elapsed / stopDuration, 1)

      // cubic ease-out 缓动函数
      // 与加速阶段相同曲线，但方向相反——速度从 max 逐渐减到 0
      // 模拟转盘受摩擦力自然减速的效果
      const eased = 1 - Math.pow(1 - progress, 3)

      // 线性插值：当前角度 = 起始角度 + (目标角度 - 起始角度) × 缓动值
      // 应用 eased 后，实际角度变化是"开始快、结束慢"的减速效果
      angle.value = stopStartAngle + (stopTargetAngle - stopStartAngle) * eased

      if (progress >= 1) {
        // ── 停止完成 ──
        // 精确对齐到目标角度（消除浮点误差）
        angle.value = stopTargetAngle

        // 重置状态机
        phase = 'idle'
        spinning.value = false
        waitingForServer.value = false

        // 更新统计和记录
        playCount.value++
        history.value.unshift({
          id: Date.now(),
          prize: PRIZES[prizeIndex.value],
          time: new Date(),
        })

        // 停止动画循环——不再注册下一帧
        cancelAnimationFrame(rafId!)
        rafId = null
        return // ← 关键：不执行下方的 requestAnimationFrame
      }
    }

    // ── 注册下一帧 ──
    // 只要未 return（即 phase 仍为 spinning 或 stopping），就持续调用
    rafId = requestAnimationFrame(animate)
  }

  // ===========================================================================
  // spin() — 执行抽奖：启动旋转 → 请求服务器 → 减速停止
  // ===========================================================================

  /**
   * 执行一次完整的抽奖流程
   *
   * 流程：
   *   1. 立即启动转盘旋转（加速 → 匀速）
   *   2. 异步发起 POST /api/lottery/spin 请求
   *   3. 收到响应 → 计算目标角度 → 切换至 stopping 阶段
   *   4. 减速完成 → 更新 history
   *
   * 如果服务器请求失败（网络错误、超时、500 等），
   * catch 块会降级到本地随机抽奖，确保功能不中断。
   */
  async function spin() {
    // 幂等保护：已在旋转中则不重复触发
    if (phase === 'spinning' || phase === 'stopping') return

    // ── 启动旋转（同步操作，不等待服务器） ──
    // 用户点击后转盘立即开始转，给用户即时的操作反馈
    phase = 'spinning'
    spinning.value = true
    waitingForServer.value = true
    prizeIndex.value = -1
    result.value = null
    spinStartTime = Date.now()
    lastTimestamp = 0       // 重置时间戳，避免 dt 异常
    rafId = requestAnimationFrame(animate)

    try {
      // ── 调用服务器 API（异步，可能耗时 N 秒） ──
      // 请求体中的 delay 参数告诉服务器等待多久再返回，
      // 用于模拟慢响应场景
      interface SpinResponse {
        code: number
        message: string
        data: { prizeIndex: number }
      }
      const res = await post<SpinResponse>('/lottery/spin', {
        delay: serverDelay.value,
      })

      // 服务器返回了中奖索引
      const winner = res.data.prizeIndex
      prizeIndex.value = winner
      result.value = PRIZES[winner]
      waitingForServer.value = false // 关闭等待状态

      // ── 计算减速目标角度 ──
      //
      // 【坐标系说明】
      //   - 指针固定在容器顶部（0° / 12 点钟方向）
      //   - conic-gradient 默认从顶部（0°）开始，顺时针排列
      //   - 扇区 0 占据 0°~45°，扇区 1 占据 45°~90°，以此类推
      //
      // 【公式推导】
      //   转盘顺时针旋转 R 度后，原本在 0° 位置的扇区边界移动到 R°。
      //   扇区 i 的中心（在转盘本地坐标中）位于 (i + 0.5) * ARC 度。
      //   旋转 R 度后，该中心在全局坐标系中的位置为：
      //     globalAngle = (i + 0.5) * ARC + R
      //
      //   要让指针（固定在全局 0°）指向扇区 winner 的中心：
      //     (winner + 0.5) * ARC + R ≡ 0 (mod 360)
      //     → R = -(winner + 0.5) * ARC (mod 360)
      //
      //   加上随机偏移 randOffset，使指针停在扇区内任意位置而非正中心，
      //   增加真实感：
      //     R = -(winner + 0.5) * ARC + randOffset (mod 360)

      // 随机偏移量：扇区宽度的 ±40%，使指针能停在扇区内任意连续角度
      const randOffset = (Math.random() - 0.5) * ARC * 0.8

      // 目标扇区中心角度（含偏移），单位：度
      const sectorCenter = (winner + 0.5) * ARC + randOffset

      // 目标旋转角（归一化到 0~360 范围）
      let finalAngle = (-sectorCenter % 360 + 360) % 360

      // 额外旋转 5~8 圈，确保转盘至少转 5 圈才停下
      // 随机范围让每次停止的圈数不同，避免视觉单调
      const extraSpins = (5 + Math.floor(Math.random() * 4)) * 360

      // ── 计算从当前位置到目标的总旋转量 delta ──
      // 关键约束：delta 必须为正（顺时针向前旋转），且 ≥ extraSpins
      const currentMod = ((angle.value % 360) + 360) % 360
      let delta = finalAngle - currentMod
      if (delta <= 0) delta += 360   // 确保向前（顺时针）
      delta += 0.01                   // 微偏移，避免浮点误差导致停在边界线上
      delta += extraSpins             // 叠加额外圈数

      // 初始化 stopping 阶段参数
      stopStartAngle = angle.value
      stopTargetAngle = angle.value + delta
      stopDuration = 2500 + Math.random() * 1500 // 2.5~4 秒
      stopStartTime = Date.now()
      phase = 'stopping'

    } catch {
      // ── 降级处理：服务器请求失败 ──
      // 无论什么原因（网络断开、服务器 500、超时等），
      // 都在前端本地随机一个结果，保证用户体验不中断
      waitingForServer.value = false

      const winner = Math.floor(Math.random() * SEGMENTS)
      prizeIndex.value = winner
      result.value = PRIZES[winner]

      // 以下角度计算逻辑与 try 块完全一致
      const randOffset = (Math.random() - 0.5) * ARC * 0.8
      const sectorCenter = (winner + 0.5) * ARC + randOffset
      let finalAngle = (-sectorCenter % 360 + 360) % 360
      const extraSpins = (5 + Math.floor(Math.random() * 4)) * 360
      const currentMod = ((angle.value % 360) + 360) % 360
      let delta = finalAngle - currentMod
      if (delta <= 0) delta += 360
      delta += 0.01
      delta += extraSpins

      stopStartAngle = angle.value
      stopTargetAngle = angle.value + delta
      stopDuration = 2500 + Math.random() * 1500
      stopStartTime = Date.now()
      phase = 'stopping'

      // 注意：没有抛出错误——调用方不需要 try-catch
    }
  }

  // ===========================================================================
  // reset() / dispose() — 工具函数
  // ===========================================================================

  /**
   * 重置本次抽奖结果（不清除历史记录）
   * 点击弹窗"继续抽奖"按钮时调用
   */
  function reset() {
    result.value = null
    prizeIndex.value = -1
  }

  /**
   * 组件卸载时清理资源
   * 取消 RAF 动画循环，防止组件卸载后仍继续更新状态
   * 由组件的 onUnmounted 生命周期钩子调用
   */
  function dispose() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  // ===========================================================================
  // 返回值
  // ===========================================================================

  return {
    // readonly 包装：防止组件直接修改状态，保证单向数据流
    // 组件通过调用 spin()/reset()/dispose() 间接改变状态
    spinning: readonly(spinning),
    waitingForServer: readonly(waitingForServer),
    result: readonly(result),
    prizeIndex: readonly(prizeIndex),
    history: readonly(history),
    playCount: readonly(playCount),

    // serverDelay 和 angle 使用双向绑定（v-model / :style），
    // 所以返回原始 ref 而非 readonly
    serverDelay,
    angle,

    // 方法
    spin,
    reset,
    dispose,
  }
}
