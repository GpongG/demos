import { ref } from 'vue'
import * as THREE from 'three'

export interface LotteryRecord {
  id: number
  prize: string
  time: Date
}

const PRIZES = ['🎁 一等奖', '🎉 二等奖', '🌟 三等奖', '🎈 四等奖', '💫 五等奖', '🍀 幸运奖']
const COLORS = ['#e06c75', '#e5c07b', '#42b883', '#61afef', '#c678dd', '#56b6c2']
const SEGMENTS = PRIZES.length
const ARC = (2 * Math.PI) / SEGMENTS
const WHEEL_RADIUS = 2.2

export function useLotteryWheel() {
  const spinning = ref(false)
  const result = ref<string | null>(null)
  const prizeIndex = ref(-1)
  const history = ref<LotteryRecord[]>([])
  const playCount = ref(0)

  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let renderer: THREE.WebGLRenderer | null = null
  let wheelGroup: THREE.Group | null = null
  let ambientParticles: THREE.Points | null = null
  let animationId: number | null = null
  let currentRotation = 0
  let spinningStart = 0
  let targetRotationVal = 0
  let spinningDuration = 0
  let cleanupResize: (() => void) | null = null

  function init(container: HTMLElement) {
    const w = container.clientWidth
    const h = container.clientHeight

    scene = new THREE.Scene()

    camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100)
    camera.position.set(0, 2.5, 5.5)
    camera.lookAt(0, 0, 0)

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setSize(w, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    container.appendChild(renderer.domElement)

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.7)
    scene.add(ambient)
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9)
    dirLight.position.set(3, 6, 5)
    scene.add(dirLight)
    const backLight = new THREE.DirectionalLight(0xffffff, 0.4)
    backLight.position.set(-3, -2, -5)
    scene.add(backLight)

    createWheel()
    createPointer()
    createAmbientParticles()
    animate()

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

  function createWheel() {
    wheelGroup = new THREE.Group()

    // Sectors
    for (let i = 0; i < SEGMENTS; i++) {
      const startAngle = Math.PI / 2 - i * ARC
      const endAngle = Math.PI / 2 - (i + 1) * ARC

      const shape = new THREE.Shape()
      shape.moveTo(0, 0)
      shape.absarc(0, 0, WHEEL_RADIUS, startAngle, endAngle, true)
      shape.lineTo(0, 0)

      const geo = new THREE.ShapeGeometry(shape)
      const mat = new THREE.MeshStandardMaterial({
        color: COLORS[i],
        side: THREE.DoubleSide,
        roughness: 0.35,
        metalness: 0.05,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.z = 0.05
      wheelGroup.add(mesh)
    }

    // Outer ring
    const ringGeo = new THREE.RingGeometry(WHEEL_RADIUS - 0.08, WHEEL_RADIUS + 0.05, 64)
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.z = 0.1
    wheelGroup.add(ring)

    // Inner decorative ring
    const innerRingGeo = new THREE.RingGeometry(0.35, 0.45, 32)
    const innerRingMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat)
    innerRing.position.z = 0.2
    wheelGroup.add(innerRing)

    // Divider lines
    for (let i = 0; i < SEGMENTS; i++) {
      const angle = Math.PI / 2 - i * ARC
      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0.15),
        new THREE.Vector3(Math.cos(angle) * WHEEL_RADIUS, Math.sin(angle) * WHEEL_RADIUS, 0.15),
      ])
      const lineMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 })
      const line = new THREE.Line(lineGeo, lineMat)
      wheelGroup.add(line)
    }

    // Text labels using CanvasTexture sprites
    for (let i = 0; i < SEGMENTS; i++) {
      const midAngle = Math.PI / 2 - (i + 0.5) * ARC
      const labelR = WHEEL_RADIUS * 0.58
      const x = Math.cos(midAngle) * labelR
      const y = Math.sin(midAngle) * labelR

      const canvas = document.createElement('canvas')
      canvas.width = 256
      canvas.height = 96
      const ctx = canvas.getContext('2d')!
      ctx.clearRect(0, 0, 256, 96)

      ctx.shadowColor = 'rgba(0,0,0,0.6)'
      ctx.shadowBlur = 4
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 30px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(PRIZES[i], 128, 48)

      const texture = new THREE.CanvasTexture(canvas)
      texture.needsUpdate = true
      const spriteMat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthTest: false,
      })
      const sprite = new THREE.Sprite(spriteMat)
      sprite.position.set(x, y, 0.25)
      const scale = 1.3
      sprite.scale.set(scale, scale * (96 / 256), 1)
      wheelGroup.add(sprite)
    }

    // Center hub
    const hubGeo = new THREE.CircleGeometry(0.35, 32)
    const hubMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.3,
      metalness: 0.4,
    })
    const hub = new THREE.Mesh(hubGeo, hubMat)
    hub.position.z = 0.25
    wheelGroup.add(hub)

    scene!.add(wheelGroup)
  }

  function createPointer() {
    const shape = new THREE.Shape()
    shape.moveTo(0, WHEEL_RADIUS + 0.25)
    shape.lineTo(-0.28, WHEEL_RADIUS + 0.7)
    shape.lineTo(0.28, WHEEL_RADIUS + 0.7)
    shape.closePath()

    const geo = new THREE.ShapeGeometry(shape)
    const mat = new THREE.MeshStandardMaterial({
      color: '#e06c75',
      side: THREE.DoubleSide,
      emissive: '#e06c75',
      emissiveIntensity: 0.2,
    })
    const pointer = new THREE.Mesh(geo, mat)
    pointer.position.z = 0.3
    scene!.add(pointer)

    const dotGeo = new THREE.CircleGeometry(0.1, 16)
    const dotMat = new THREE.MeshBasicMaterial({ color: '#e06c75' })
    const dot = new THREE.Mesh(dotGeo, dotMat)
    dot.position.set(0, WHEEL_RADIUS + 0.25, 0.35)
    scene!.add(dot)
  }

  function createAmbientParticles() {
    const count = 150
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 2 - 1)
      const r = 3 + Math.random() * 2.5
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.cos(phi)
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3

      const c = new THREE.Color(COLORS[Math.floor(Math.random() * COLORS.length)])
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.PointsMaterial({
      size: 0.06,
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    ambientParticles = new THREE.Points(geo, mat)
    scene!.add(ambientParticles)
  }

  function animate() {
    animationId = requestAnimationFrame(animate)

    if (spinning.value && wheelGroup) {
      const elapsed = Date.now() - spinningStart
      const progress = Math.min(elapsed / spinningDuration, 1)
      const eased = 1 - Math.pow(1 - progress, 4) // quartic ease-out

      const startRot = currentRotation
      const totalRot = targetRotationVal - currentRotation
      wheelGroup.rotation.z = startRot + totalRot * eased

      if (progress >= 1) {
        spinning.value = false
        currentRotation = targetRotationVal
        playCount.value++
        history.value.unshift({
          id: Date.now(),
          prize: PRIZES[prizeIndex.value],
          time: new Date(),
        })
        spawnWinParticles()
      }
    }

    if (ambientParticles) {
      ambientParticles.rotation.y += 0.0015
    }

    if (renderer && scene && camera) {
      renderer.render(scene, camera)
    }
  }

  function spin() {
    if (spinning.value) return

    const winner = Math.floor(Math.random() * SEGMENTS)
    prizeIndex.value = winner
    result.value = PRIZES[winner]

    // Target angle so that sector `winner` aligns with pointer at top (π/2)
    const directAngle = (winner + 0.5) * ARC
    const extraSpins = (5 + Math.floor(Math.random() * 3)) * 2 * Math.PI

    const currentMod = ((currentRotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
    let delta = directAngle - currentMod
    if (delta <= 0) delta += 2 * Math.PI
    if (delta < 0.01) delta += 2 * Math.PI
    delta += extraSpins

    targetRotationVal = currentRotation + delta
    spinning.value = true
    spinningDuration = 3500 + Math.random() * 2000
    spinningStart = Date.now()
  }

  function spawnWinParticles() {
    const count = 400
    const positions = new Float32Array(count * 3)
    const velocities: { x: number; y: number; z: number }[] = []
    const colors = new Float32Array(count * 3)

    const baseColor = new THREE.Color(COLORS[prizeIndex.value])

    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0
      positions[i * 3 + 1] = 0
      positions[i * 3 + 2] = 0

      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(Math.random() * 2 - 1)
      const speed = 0.025 + Math.random() * 0.07
      velocities.push({
        x: speed * Math.sin(phi) * Math.cos(theta),
        y: speed * Math.cos(phi),
        z: speed * Math.sin(phi) * Math.sin(theta),
      })

      const c = baseColor.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.6)
      colors[i * 3] = c.r
      colors[i * 3 + 1] = c.g
      colors[i * 3 + 2] = c.b
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))

    const mat = new THREE.PointsMaterial({
      size: 0.15,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })

    const system = new THREE.Points(geo, mat)
    scene!.add(system)

    let frame = 0
    const maxFrames = 120

    function tick() {
      if (frame >= maxFrames) {
        scene!.remove(system)
        geo.dispose()
        mat.dispose()
        return
      }

      const pos = system.geometry.attributes.position.array as Float32Array
      for (let i = 0; i < count; i++) {
        pos[i * 3] += velocities[i].x
        pos[i * 3 + 1] += velocities[i].y
        pos[i * 3 + 2] += velocities[i].z
        velocities[i].y -= 0.0008
      }
      system.geometry.attributes.position.needsUpdate = true

      mat.opacity = 1 - frame / maxFrames
      frame++
      requestAnimationFrame(tick)
    }
    tick()
  }

  function reset() {
    result.value = null
    prizeIndex.value = -1
  }

  function dispose() {
    if (animationId) cancelAnimationFrame(animationId)
    cleanupResize?.()
    if (renderer) {
      renderer.dispose()
      renderer.domElement.remove()
    }
    scene = null
    camera = null
    renderer = null
    wheelGroup = null
    ambientParticles = null
  }

  return {
    spinning,
    result,
    prizeIndex,
    history,
    playCount,
    init,
    spin,
    reset,
    dispose,
  }
}
