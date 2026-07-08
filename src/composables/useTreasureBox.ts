import { ref } from 'vue'
import * as THREE from 'three'

// ============================================================
// 3D 开宝箱抽奖 - Three.js 宝箱场景核心逻辑
// ============================================================
// 功能：构建 3D 木质宝箱、开箱/合盖动画、金光粒子特效、奖品展示
// 奖品：💎钻石 🪙金币 👑皇冠 🔮魔法石 💫星尘 🎀彩带
// ============================================================

/** 抽奖记录结构 */
export interface LotteryRecord {
  id: number
  prize: string
  time: Date
}

/** 奖品列表（带 emoji，显示在宝箱内的 Sprite 标签上） */
const PRIZES = ['💎 钻石', '🪙 金币', '👑 皇冠', '🔮 魔法石', '💫 星尘', '🎀 彩带']

/** 与奖品对应的颜色（用于发光球体的颜色） */
const COLORS = ['#56b6c2', '#e5c07b', '#e06c75', '#c678dd', '#61afef', '#42b883']

// ---- 材质颜色常量 ----
const WOOD_COLOR = 0x8B5A2B      // 箱体主色：深木色
const WOOD_LIGHT = 0xA0724E      // 箱盖颜色：浅木色
const GOLD_COLOR = 0xD4A843      // 金属包边/锁扣：金色
const DARK_INTERIOR = 0x1A0A00   // 内部暗壁：极深棕色

/**
 * useTreasureBox - 3D 宝箱抽奖 composable
 *
 * 暴露给视图层的方法和状态：
 * - opening / result / prizeIndex / history / playCount — 响应式状态
 * - init(container) — 初始化 Three.js 场景
 * - open() — 开箱
 * - close() — 合盖
 * - reset() / dispose() — 重置/清理
 */
export function useTreasureBox() {
  // ---- 响应式状态 ----
  const opening = ref(false)              // 是否正在开箱动画中
  const result = ref<string | null>(null) // 本次中奖文本
  const prizeIndex = ref(-1)              // 本次中奖索引
  const history = ref<LotteryRecord[]>([]) // 历史开箱记录
  const playCount = ref(0)                // 累计开箱次数

  // ---- Three.js 对象引用（不响应式，由 init/dispose 管理生命周期） ----
  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let renderer: THREE.WebGLRenderer | null = null
  let boxGroup: THREE.Group | null = null          // 宝箱整体分组
  let lidPivot: THREE.Group | null = null          // 箱盖枢纽（绕此旋转实现开合）
  let glowLight: THREE.PointLight | null = null    // 宝箱内金光
  let prizeGroup: THREE.Group | null = null        // 奖品展示组
  let glowRing: THREE.Mesh | null = null           // 奖品下方光环
  let ambientParticles: THREE.Points | null = null // 环境漂浮粒子
  let groundGlow: THREE.Mesh | null = null         // 地面光晕
  let winParticlesList: THREE.Points[] = []        // 开箱爆散粒子列表
  let animationId: number | null = null            // requestAnimationFrame ID
  let isOpen = false                                // 是否已打开
  let openingAnimating = false                      // 开箱动画进行中
  let closingAnimating = false                      // 合盖动画进行中
  let cleanupResize: (() => void) | null = null     // resize 事件清理函数

  // ---- 材质定义 ----
  /** 深木色 — 箱体主体 */
  const woodMat = new THREE.MeshStandardMaterial({
    color: WOOD_COLOR,
    roughness: 0.7,
    metalness: 0.05,
  })
  /** 浅木色 — 箱盖（与箱体区分层次） */
  const woodLightMat = new THREE.MeshStandardMaterial({
    color: WOOD_LIGHT,
    roughness: 0.6,
    metalness: 0.05,
  })
  /** 金色 — 金属包边、锁扣、铰链 */
  const goldMat = new THREE.MeshStandardMaterial({
    color: GOLD_COLOR,
    roughness: 0.3,
    metalness: 0.7,
  })
  /** 深色 — 内部暗壁 */
  const interiorMat = new THREE.MeshStandardMaterial({
    color: DARK_INTERIOR,
    roughness: 0.9,
    metalness: 0.0,
  })
  /** 深红色 — 内部绒布底板 */
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x4A0E0E,
    roughness: 0.95,
    metalness: 0.0,
  })

  /**
   * 初始化 Three.js 场景
   * @param container - 挂载 canvas 的 DOM 容器
   * @returns 清理函数（用于移除 resize 事件）
   */
  function init(container: HTMLElement) {
    const w = container.clientWidth
    const h = container.clientHeight

    // 1. 场景
    scene = new THREE.Scene()

    // 2. 透视相机：35° 视场角，从斜前方观看宝箱
    camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 100)
    camera.position.set(0, 0.8, 4.5)
    camera.lookAt(0, 0.2, 0)

    // 3. 渲染器：透明背景，开启阴影
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(w, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.appendChild(renderer.domElement)

    // 4. 灯光
    // 环境光 — 均匀照亮
    const ambient = new THREE.AmbientLight(0xffffff, 0.5)
    scene.add(ambient)
    // 主光源 — 暖色方向光，产生阴影
    const mainLight = new THREE.DirectionalLight(0xffeedd, 1.0)
    mainLight.position.set(3, 5, 4)
    mainLight.castShadow = true
    scene.add(mainLight)
    // 补光 — 从另一侧填充阴影
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.4)
    fillLight.position.set(-3, 2, -2)
    scene.add(fillLight)
    // 轮廓光 — 金色背光，突出宝箱轮廓
    const rimLight = new THREE.DirectionalLight(0xffd700, 0.3)
    rimLight.position.set(0, -1, -4)
    scene.add(rimLight)

    // 5. 构建场景元素
    createTreasureBox()
    createGroundGlow()
    createAmbientParticles()
    animate()

    // 6. 响应式 resize
    const onResize = () => {
      if (!camera || !renderer) return
      const cw = container.clientWidth
      const ch = container.clientHeight
      camera.aspect = cw / ch
      camera.updateProjectionMatrix()
      renderer.setSize(cw, ch)
    }
    window.addEventListener('resize', onResize)
    cleanupResize = () => window.removeEventListener('resize', onResize)

    return () => {
      cleanupResize?.()
    }
  }

  // ============================================================
  //  宝箱构建
  // ============================================================

  /**
   * 构建完整的 3D 宝箱
   * 包含：箱体、内饰、金属包边、锁扣、箱盖、铰链
   * 坐标说明：箱体中心在原点，正面朝 +Z，背面朝 -Z
   */
  function createTreasureBox() {
    boxGroup = new THREE.Group()
    scene!.add(boxGroup)

    // ---- 箱体 ----
    // 尺寸：宽2.2 × 高1.4 × 深1.8
    const bodyGeo = new THREE.BoxGeometry(2.2, 1.4, 1.8)
    const body = new THREE.Mesh(bodyGeo, woodMat)
    body.position.y = 0
    body.castShadow = true
    boxGroup.add(body)

    // ---- 内饰（开箱后可见） ----
    // 绒布底板 — 平放在箱体顶部下方
    const floorGeo = new THREE.PlaneGeometry(1.9, 1.5)
    const floor = new THREE.Mesh(floorGeo, velvetMat)
    floor.rotation.x = -Math.PI / 2
    floor.position.set(0, 0.69, 0)
    boxGroup.add(floor)
    // 内部后壁 — 遮挡箱体顶部后沿的木材断面
    const backWallGeo = new THREE.PlaneGeometry(1.9, 0.05)
    const backWall = new THREE.Mesh(backWallGeo, interiorMat)
    backWall.position.set(0, 0.69, -0.75)
    boxGroup.add(backWall)
    // 内部左壁
    const sideWallGeo = new THREE.PlaneGeometry(1.5, 0.05)
    const leftWall = new THREE.Mesh(sideWallGeo, interiorMat)
    leftWall.rotation.y = Math.PI / 2
    leftWall.position.set(-0.95, 0.69, 0)
    boxGroup.add(leftWall)
    // 内部右壁
    const rightWall = new THREE.Mesh(sideWallGeo, interiorMat)
    rightWall.rotation.y = -Math.PI / 2
    rightWall.position.set(0.95, 0.69, 0)
    boxGroup.add(rightWall)

    // ---- 金属包边 ----
    // 水平中箍 — 环绕箱体腰部
    const hBandGeo = new THREE.BoxGeometry(2.28, 0.08, 1.88)
    const hBand = new THREE.Mesh(hBandGeo, goldMat)
    hBand.position.set(0, 0, 0)
    boxGroup.add(hBand)
    // 正面竖条 — 左右对称
    const vBandGeo = new THREE.BoxGeometry(0.08, 1.48, 0.08)
    for (const x of [-0.7, 0.7]) {
      const band = new THREE.Mesh(vBandGeo, goldMat)
      band.position.set(x, 0, 0.94)
      boxGroup.add(band)
    }
    // 底角包角 — 四角各一个
    const bracketGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15)
    for (const x of [-1.05, 1.05]) {
      for (const z of [-0.85, 0.85]) {
        const bracket = new THREE.Mesh(bracketGeo, goldMat)
        bracket.position.set(x, -0.7, z)
        boxGroup.add(bracket)
      }
    }

    // ---- 正面锁扣 ----
    // 锁板 — 金色矩形
    const lockPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.25, 0.06),
      goldMat,
    )
    lockPlate.position.set(0, 0.35, 0.95)
    boxGroup.add(lockPlate)
    // 锁环 — 半圆环
    const lockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.03, 8, 12, Math.PI),
      goldMat,
    )
    lockRing.position.set(0, 0.5, 0.95)
    lockRing.rotation.x = Math.PI / 2
    boxGroup.add(lockRing)
    // 钥匙孔 — 小黑圆点
    const keyhole = new THREE.Mesh(
      new THREE.CircleGeometry(0.04, 8),
      new THREE.MeshStandardMaterial({ color: 0x000000 }),
    )
    keyhole.position.set(0, 0.35, 0.98)
    boxGroup.add(keyhole)

    // ---- 箱盖（委托给 createLid） ----
    createLid()

    // ---- 背面铰链 — 左右各一个 ----
    const hingeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8)
    for (const x of [-0.5, 0.5]) {
      const hinge = new THREE.Mesh(hingeGeo, goldMat)
      hinge.rotation.z = Math.PI / 2
      hinge.position.set(x, 0.7, -0.9)
      boxGroup.add(hinge)
    }
  }

  /**
   * 构建箱盖
   *
   * 箱盖放在 lidPivot Group 中，pivot 位于铰链线（箱体背面顶部边缘）。
   * 通过旋转 lidPivot.rotation.x 实现开合动画：
   *   - rotation.x = 0   → 闭合
   *   - rotation.x = -1.9 → 打开（约 -110°）
   *
   * 盖体使用 ExtrudeGeometry：正面看是拱形剖面，沿 Z 轴拉伸 1.8。
   * 由于 lidPivot 的世界坐标 z = -0.9，拉伸后的盖子正好覆盖箱体顶部。
   */
  function createLid() {
    // 箱盖枢轴 — 位于铰链线
    lidPivot = new THREE.Group()
    lidPivot.position.set(0, 0.7, -0.9)
    boxGroup!.add(lidPivot)

    // 拱形剖面：左弧 → 顶点 → 右弧
    const shape = new THREE.Shape()
    shape.moveTo(-1.1, 0)
    shape.quadraticCurveTo(-1.1, 0.55, 0, 0.65)
    shape.quadraticCurveTo(1.1, 0.55, 1.1, 0)
    shape.lineTo(-1.1, 0)

    const extrudeSettings = {
      depth: 1.8,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 6,
    }

    const lidGeo = new THREE.ExtrudeGeometry(shape, extrudeSettings)
    const lid = new THREE.Mesh(lidGeo, woodLightMat)
    lid.castShadow = true
    lidPivot.add(lid)

    // 前缘金色饰条 — 贴合盖沿的拱形曲线
    const trimShape = new THREE.Shape()
    trimShape.moveTo(-1.1, 0)
    trimShape.lineTo(-1.08, 0.02)
    trimShape.lineTo(-1.08, 0.55)
    trimShape.quadraticCurveTo(0, 0.65, 1.08, 0.55)
    trimShape.lineTo(1.08, 0.02)
    trimShape.lineTo(1.1, 0)
    trimShape.lineTo(-1.1, 0)

    const trimExtrude = {
      depth: 0.06,
      bevelEnabled: false,
    }
    const trimGeo = new THREE.ExtrudeGeometry(trimShape, trimExtrude)
    const trim = new THREE.Mesh(trimGeo, goldMat)
    trim.position.z = 1.74  // 放在盖体前端面 (1.8 - 0.06)
    lidPivot.add(trim)

    // 底部金带 — 沿箱盖底边环绕
    const lidBandGeo = new THREE.BoxGeometry(2.24, 0.06, 1.84)
    const lidBand = new THREE.Mesh(lidBandGeo, goldMat)
    lidBand.position.set(0, 0, 0.9)
    lidPivot.add(lidBand)
  }

  // ============================================================
  //  环境装饰
  // ============================================================

  /** 创建地面金色光晕环（在宝箱底部，正弦波脉动） */
  function createGroundGlow() {
    const geo = new THREE.RingGeometry(0.5, 2.0, 32)
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd4a843,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    groundGlow = new THREE.Mesh(geo, mat)
    groundGlow.rotation.x = -Math.PI / 2
    groundGlow.position.y = -0.72  // 箱体底部
    scene!.add(groundGlow)
  }

  /**
   * 创建环境漂浮粒子
   * 120 个金色/白色粒子分布在宝箱周围的半球空间，缓慢旋转营造氛围
   */
  function createAmbientParticles() {
    const count = 120
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      // 半球分布：半径 2.5~5.0，只取上半球 (y ≥ 0)
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 2 - 1)
      const r = 2.5 + Math.random() * 2.5
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 0.3
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)

      // 颜色：金色 → 白色渐变
      const gold = new THREE.Color(GOLD_COLOR)
      const c = gold.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.4)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.PointsMaterial({
      size: 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    ambientParticles = new THREE.Points(geo, mat)
    scene!.add(ambientParticles)
  }

  // ============================================================
  //  奖品展示（开箱后浮现在宝箱内部）
  // ============================================================

  /**
   * 创建奖品展示组
   * 包含：金色点光源、光环、发光球体、文本标签、环绕 sparkle 粒子
   * 初始透明度为 0，开箱动画结束后渐入
   * @param prizeIdx - 奖品索引，决定球体颜色和文本
   */
  function createPrize(prizeIdx: number) {
    if (!scene) return

    // 奖品组位于宝箱内部中心
    prizeGroup = new THREE.Group()
    prizeGroup.position.set(0, 0.7, 0)
    scene.add(prizeGroup)

    // 金色点光源 — 从内部照亮奖品
    glowLight = new THREE.PointLight(0xffd700, 0, 2.5)
    glowLight.position.set(0, 0.3, 0)
    prizeGroup.add(glowLight)

    // 金色光环 — 奖品下方的同心圆环
    const ringGeo = new THREE.RingGeometry(0.15, 0.5, 32)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd700,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    glowRing = new THREE.Mesh(ringGeo, ringMat)
    glowRing.rotation.x = -Math.PI / 2
    glowRing.position.y = 0.15
    prizeGroup.add(glowRing)

    // 发光球体 — 奖品核心，颜色随奖品变化
    const orbGeo = new THREE.SphereGeometry(0.15, 24, 24)
    const prizeColor = new THREE.Color(COLORS[prizeIdx])
    const orbMat = new THREE.MeshStandardMaterial({
      color: prizeColor,
      emissive: prizeColor,
      emissiveIntensity: 0.8,
      roughness: 0.1,
      metalness: 0.3,
    })
    const orb = new THREE.Mesh(orbGeo, orbMat)
    orb.position.y = 0.25
    prizeGroup.add(orb)

    // 奖品文字标签 — 使用 CanvasTexture 生成 Sprite
    // 包含 emoji + 名称，带阴影效果
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 96
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, 256, 96)

    ctx.shadowColor = 'rgba(0,0,0,0.8)'
    ctx.shadowBlur = 8
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 36px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(PRIZES[prizeIdx], 128, 48)

    const texture = new THREE.CanvasTexture(canvas)
    texture.needsUpdate = true
    const spriteMat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      opacity: 0,
      depthTest: false,
    })
    const sprite = new THREE.Sprite(spriteMat)
    sprite.position.set(0, 0.6, 0)  // 在发光球体上方
    const scale = 1.5
    sprite.scale.set(scale, scale * (96 / 256), 1)
    prizeGroup.add(sprite)

    // 环绕 sparkle 粒子 — 30 个金色小点绕奖品旋转
    const sparkleCount = 30
    const sparklePos = new Float32Array(sparkleCount * 3)
    for (let i = 0; i < sparkleCount; i++) {
      const theta = Math.random() * Math.PI * 2
      const r = 0.2 + Math.random() * 0.3
      sparklePos[i * 3] = Math.cos(theta) * r
      sparklePos[i * 3 + 1] = 0.25 + Math.random() * 0.15
      sparklePos[i * 3 + 2] = Math.sin(theta) * r
    }
    const sparkleGeo = new THREE.BufferGeometry()
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3))
    const sparkleMat = new THREE.PointsMaterial({
      size: 0.03,
      color: 0xffd700,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const sparkles = new THREE.Points(sparkleGeo, sparkleMat)
    prizeGroup.add(sparkles)
  }

  // ============================================================
  //  开箱粒子特效
  // ============================================================

  /**
   * 开箱时从宝箱内部爆散金色粒子
   * 300 个粒子随机方向飞出 → 重力下落 → 透明度渐隐 → 100 帧后自动清理
   */
  function spawnOpenParticles() {
    if (!scene) return

    const count = 300
    const positions = new Float32Array(count * 3)
    const velocities: { x: number; y: number; z: number }[] = []
    const colors = new Float32Array(count * 3)

    // 初始化：粒子集中在宝箱内部区域
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.8
      positions[i * 3 + 1] = 0.7 + Math.random() * 0.2
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.8

      // 随机方向 + 随机速度
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 2 - 1)
      const speed = 0.03 + Math.random() * 0.08
      velocities.push({
        x: speed * Math.sin(phi) * Math.cos(theta),
        y: speed * Math.cos(phi) + 0.02,
        z: speed * Math.sin(phi) * Math.sin(theta),
      })

      // 颜色：金色 → 白色渐变
      const gold = new THREE.Color(GOLD_COLOR)
      const c = gold.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.5)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const system = new THREE.Points(geo, mat)
    scene.add(system)
    winParticlesList.push(system)

    // 逐帧更新粒子位置和透明度
    let frame = 0
    const maxFrames = 100

    function tick() {
      if (frame >= maxFrames) {
        scene!.remove(system)
        geo.dispose()
        mat.dispose()
        const idx = winParticlesList.indexOf(system)
        if (idx >= 0) winParticlesList.splice(idx, 1)
        return
      }

      const pos = system.geometry.attributes.position.array as Float32Array
      for (let i = 0; i < count; i++) {
        pos[i * 3] += velocities[i].x
        pos[i * 3 + 1] += velocities[i].y
        pos[i * 3 + 2] += velocities[i].z
        velocities[i].y -= 0.001  // 重力
      }
      system.geometry.attributes.position.needsUpdate = true

      mat.opacity = 1 - frame / maxFrames  // 渐隐
      frame++
      requestAnimationFrame(tick)
    }
    tick()
  }

  // ============================================================
  //  动画循环
  // ============================================================

  /** 动画状态变量（用于开箱/合盖动画插值） */
  let animStartTime = 0        // 动画起始时间戳
  let animDuration = 0         // 动画总时长 (ms)
  let startLidAngle = 0        // 起始角度
  let targetLidAngle = 0       // 目标角度

  /**
   * 主渲染循环 (requestAnimationFrame)
   *
   * 每帧执行：
   * 1. 开箱动画 — 箱盖旋转 + 灯光/光环渐入
   * 2. 合盖动画 — 箱盖反向旋转 + 灯光/光环渐出
   * 3. 奖品漂浮和自转
   * 4. 环境粒子旋转
   * 5. 地面光晕脉动
   * 6. 渲染场景
   */
  function animate() {
    animationId = requestAnimationFrame(animate)

    // ---- 开箱动画 ----
    if (openingAnimating && lidPivot) {
      const elapsed = Date.now() - animStartTime
      const progress = Math.min(elapsed / animDuration, 1)
      const eased = 1 - Math.pow(1 - progress, 4)  // quart ease-out

      lidPivot.rotation.x = startLidAngle + (targetLidAngle - startLidAngle) * eased

      if (glowLight) glowLight.intensity = eased * 2
      if (glowRing) {
        const ringMat = glowRing.material as THREE.MeshBasicMaterial
        ringMat.opacity = eased * 0.6
      }

      // 动画完成
      if (progress >= 1) {
        lidPivot.rotation.x = targetLidAngle
        openingAnimating = false
        isOpen = true
        opening.value = false
        playCount.value++
        history.value.unshift({
          id: Date.now(),
          prize: PRIZES[prizeIndex.value],
          time: new Date(),
        })
        spawnOpenParticles()

        // 奖品标签和 sparkle 渐入
        if (prizeGroup) {
          const sprite = prizeGroup.children.find(
            (c) => c instanceof THREE.Sprite,
          ) as THREE.Sprite | undefined
          if (sprite) {
            fadeInSprite(sprite)
          }
          const sparkles = prizeGroup.children.find(
            (c) => c instanceof THREE.Points,
          ) as THREE.Points | undefined
          if (sparkles) {
            fadeInSparkles(sparkles)
          }
        }
      }
    }

    // ---- 合盖动画 ----
    if (closingAnimating && lidPivot) {
      const elapsed = Date.now() - animStartTime
      const progress = Math.min(elapsed / animDuration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)  // cubic ease-out

      lidPivot.rotation.x = startLidAngle + (targetLidAngle - startLidAngle) * eased

      if (glowLight) glowLight.intensity = (1 - eased) * 2
      if (glowRing) {
        const ringMat = glowRing.material as THREE.MeshBasicMaterial
        ringMat.opacity = (1 - eased) * 0.6
      }

      // 动画完成 → 清理奖品资源
      if (progress >= 1) {
        lidPivot.rotation.x = targetLidAngle
        closingAnimating = false
        isOpen = false

        if (prizeGroup) {
          scene!.remove(prizeGroup)
          prizeGroup.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose()
              if (Array.isArray(child.material)) {
                child.material.forEach((m) => m.dispose())
              } else {
                child.material.dispose()
              }
            }
          })
          prizeGroup = null
        }
        glowLight = null
        glowRing = null
      }
    }

    // ---- 奖品漂浮 + 自转 ----
    if (prizeGroup && !openingAnimating && !closingAnimating && isOpen) {
      prizeGroup.position.y = 0.7 + Math.sin(Date.now() * 0.002) * 0.03  // 上下浮动
      prizeGroup.rotation.y += 0.005                                      // 缓慢自转
    }

    // ---- 环境粒子缓慢旋转 ----
    if (ambientParticles) {
      ambientParticles.rotation.y += 0.001
    }

    // ---- 地面光晕脉动 ----
    if (groundGlow) {
      const pulse = 0.08 + Math.sin(Date.now() * 0.001) * 0.03
      const glowMat = groundGlow.material as THREE.MeshBasicMaterial
      glowMat.opacity = pulse
    }

    // ---- 渲染当前帧 ----
    if (renderer && scene && camera) {
      renderer.render(scene, camera)
    }
  }

  // ============================================================
  //  公开方法
  // ============================================================

  /** 开箱：随机选取奖品，启动开箱动画 */
  function open() {
    if (openingAnimating || closingAnimating || !lidPivot) return

    const winner = Math.floor(Math.random() * PRIZES.length)
    prizeIndex.value = winner
    result.value = PRIZES[winner]
    opening.value = true

    // 创建奖品展示（初始透明度为 0，开箱完成后渐入）
    createPrize(winner)

    startLidAngle = lidPivot.rotation.x  // 当前角度
    targetLidAngle = -1.9                // 目标角度 ≈ -110°
    animDuration = 1500
    animStartTime = Date.now()
    openingAnimating = true
  }

  /** 合盖：关闭箱盖，清理奖品资源 */
  function close() {
    if (closingAnimating || openingAnimating || !lidPivot || !isOpen) return

    startLidAngle = lidPivot.rotation.x
    targetLidAngle = 0  // 回到闭合位置
    animDuration = 800   // 比开箱快
    animStartTime = Date.now()
    closingAnimating = true
  }

  /** 重置当次结果 */
  function reset() {
    result.value = null
    prizeIndex.value = -1
  }

  /**
   * 完整清理 Three.js 资源
   * 取消动画帧 → 移除事件 → dispose 所有网格/材质 → 移除 canvas
   */
  function dispose() {
    if (animationId) cancelAnimationFrame(animationId)
    cleanupResize?.()

    // 清理所有未结束的爆散粒子
    for (const p of winParticlesList) {
      scene?.remove(p)
      p.geometry.dispose()
      if (Array.isArray(p.material)) {
        p.material.forEach((m) => m.dispose())
      } else {
        p.material.dispose()
      }
    }
    winParticlesList = []

    // 清理奖品组
    if (prizeGroup) {
      scene?.remove(prizeGroup)
      prizeGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose()
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose())
          } else {
            child.material.dispose()
          }
        }
      })
      prizeGroup = null
    }

    // 清理渲染器
    if (renderer) {
      renderer.dispose()
      renderer.domElement.remove()
    }

    // 清空所有引用
    scene = null
    camera = null
    renderer = null
    boxGroup = null
    lidPivot = null
    glowLight = null
    glowRing = null
    ambientParticles = null
    groundGlow = null
  }

  // ============================================================
  //  辅助方法
  // ============================================================

  /** 奖品文字标签渐入（每帧 +0.03） */
  function fadeInSprite(sprite: THREE.Sprite) {
    const mat = sprite.material as THREE.SpriteMaterial
    let opacity = 0
    function tick() {
      opacity += 0.03
      if (opacity >= 1) {
        mat.opacity = 1
        return
      }
      mat.opacity = opacity
      requestAnimationFrame(tick)
    }
    tick()
  }

  /** Sparkle 粒子渐入（每帧 +0.04） */
  function fadeInSparkles(sparkles: THREE.Points) {
    const mat = sparkles.material as THREE.PointsMaterial
    let opacity = 0
    function tick() {
      opacity += 0.04
      if (opacity >= 1) {
        mat.opacity = 1
        return
      }
      mat.opacity = opacity
      requestAnimationFrame(tick)
    }
    tick()
  }

  return {
    opening,
    result,
    prizeIndex,
    history,
    playCount,
    init,
    open,
    close,
    reset,
    dispose,
  }
}
