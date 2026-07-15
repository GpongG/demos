<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'

// ===================== 类型 =====================
interface WebGLFeature {
  title: string
  desc: string
  code: string
  lang?: string
  render: (container: HTMLElement) => void | (() => void)
}

interface Category {
  name: string
  icon: string
  features: WebGLFeature[]
}

// ===================== WebGL 工具函数 =====================
function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}

function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string) {
  const vs = createShader(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSrc)
  const program = gl.createProgram()!
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.useProgram(program)
  return program
}

function getCanvas(container: HTMLElement, w = 400, h = 300): [HTMLCanvasElement, WebGLRenderingContext] {
  container.innerHTML = ''
  const canvas = document.createElement('canvas')
  canvas.width = w * 2 // retina-ish
  canvas.height = h * 2
  canvas.style.width = `${w}px`
  canvas.style.height = `${h}px`
  canvas.style.maxWidth = '100%'
  canvas.style.borderRadius = '6px'
  canvas.style.display = 'block'
  container.appendChild(canvas)
  const gl = canvas.getContext('webgl')!
  gl.viewport(0, 0, canvas.width, canvas.height)
  return [canvas, gl]
}

// ===================== 共享着色器 =====================
const VSHADER_2D = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`

const VSHADER_2D_COLOR = `
  attribute vec2 a_position;
  attribute vec3 a_color;
  varying vec3 v_color;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_color = a_color;
  }
`

const VSHADER_2D_UNIFORM_TIME = `
  attribute vec2 a_position;
  uniform float u_time;
  void main() {
    float angle = u_time * 0.001;
    float c = cos(angle);
    float s = sin(angle);
    vec2 pos = vec2(
      a_position.x * c - a_position.y * s,
      a_position.x * s + a_position.y * c
    );
    gl_Position = vec4(pos, 0.0, 1.0);
  }
`

// ===================== 分类数据 =====================
const categories: Category[] = [
  // ========== 原生 WebGL 基础 ==========
  {
    name: '原生 WebGL 基础',
    icon: '🎨',
    features: [
      {
        title: '清屏色',
        desc: '创建 WebGL 上下文，用 gl.clearColor + gl.clear 填充画布颜色',
        code: `const canvas = document.getElementById('canvas')
const gl = canvas.getContext('webgl')

// 设置清屏色（RGBA 0~1）
gl.clearColor(0.2, 0.4, 0.8, 1.0)
// 清空颜色缓冲区
gl.clear(gl.COLOR_BUFFER_BIT)`,
        render: (container) => {
          const [, gl] = getCanvas(container, 400, 200)
          gl.clearColor(0.2, 0.4, 0.8, 1.0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          // 绘制一个说明文字
          gl.clearColor(0.1, 0.2, 0.5, 1.0)
          gl.clear(gl.COLOR_BUFFER_BIT)
        },
      },
      {
        title: '绘制三角形',
        desc: '使用顶点着色器和片元着色器绘制第一个三角形',
        code: `// 顶点着色器
const vsSrc = \`
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
\`

// 片元着色器
const fsSrc = \`
  precision mediump float;
  void main() {
    gl_FragColor = vec4(1.0, 0.3, 0.3, 1.0);
  }
\`

// 三角形顶点（归一化设备坐标）
const vertices = new Float32Array([
  0.0,  0.5,
 -0.5, -0.5,
  0.5, -0.5,
])`,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const fs = `
            precision mediump float;
            void main() {
              gl_FragColor = vec4(1.0, 0.3, 0.3, 1.0);
            }
          `
          const program = createProgram(gl, VSHADER_2D, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')

          const vertices = new Float32Array([0, 0.5, -0.5, -0.5, 0.5, -0.5])
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          gl.clearColor(0.08, 0.08, 0.12, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
        },
      },
      {
        title: '绘制矩形',
        desc: '用两个三角形拼成一个矩形（GL_TRIANGLES 索引绘制）',
        code: `// 矩形顶点（4个）
const vertices = new Float32Array([
  -0.5,  0.5,  // 左上
  -0.5, -0.5,  // 左下
   0.5, -0.5,  // 右下
   0.5,  0.5,  // 右上
])

// 索引（两个三角形）
const indices = new Uint16Array([
  0, 1, 2,  // 三角形1
  0, 2, 3,  // 三角形2
])

gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)`,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const fs = `
            precision mediump float;
            void main() {
              gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0);
            }
          `
          const program = createProgram(gl, VSHADER_2D, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')

          const vertices = new Float32Array([-0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5])
          const indices = new Uint16Array([0, 1, 2, 0, 2, 3])

          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          const idxBuf = gl.createBuffer()
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)

          gl.clearColor(0.08, 0.08, 0.12, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
        },
      },
    ],
  },

  // ========== 原生 WebGL 着色器 ==========
  {
    name: '原生 WebGL 着色器',
    icon: '✨',
    features: [
      {
        title: '彩色三角形',
        desc: '通过 attribute 传递顶点颜色，片元着色器自动插值',
        code: `// 顶点着色器 — 传递颜色
const vsSrc = \`
  attribute vec2 a_position;
  attribute vec3 a_color;
  varying vec3 v_color;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_color = a_color;
  }
\`

// 片元着色器 — 接收插值颜色
const fsSrc = \`
  precision mediump float;
  varying vec3 v_color;
  void main() {
    gl_FragColor = vec4(v_color, 1.0);
  }
\`

// 每个顶点附带 RGB 颜色
// 位置: x,y  颜色: r,g,b
const data = new Float32Array([
   0.0,  0.7,  1, 0, 0,  // 红
  -0.6, -0.5,  0, 1, 0,  // 绿
   0.6, -0.5,  0, 0, 1,  // 蓝
])`,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const fs = `
            precision mediump float;
            varying vec3 v_color;
            void main() {
              gl_FragColor = vec4(v_color, 1.0);
            }
          `
          const program = createProgram(gl, VSHADER_2D_COLOR, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')
          const colorLoc = gl.getAttribLocation(program, 'a_color')

          // interleaved: x, y, r, g, b
          const data = new Float32Array([
            0, 0.7, 1, 0, 0,
            -0.6, -0.5, 0, 1, 0,
            0.6, -0.5, 0, 0, 1,
          ])
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)

          const stride = 5 * Float32Array.BYTES_PER_ELEMENT
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, stride, 0)
          gl.enableVertexAttribArray(colorLoc)
          gl.vertexAttribPointer(colorLoc, 3, gl.FLOAT, false, stride, 2 * Float32Array.BYTES_PER_ELEMENT)

          gl.clearColor(0.08, 0.08, 0.12, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
        },
      },
      {
        title: '渐变色矩形',
        desc: '使用 varying 实现四角到中心的渐变效果',
        code: `// 片元着色器 — 基于坐标计算渐变
const fsSrc = \`
  precision mediump float;
  varying vec2 v_pos;
  void main() {
    // 从中心到边缘的渐变
    float d = length(v_pos);
    gl_FragColor = vec4(
      0.2 + 0.8 * (1.0 - d),
      0.1 + 0.6 * (1.0 - d),
      0.8,
      1.0
    );
  }
\`

// 顶点着色器传递坐标
const vsSrc = \`
  attribute vec2 a_position;
  varying vec2 v_pos;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_pos = a_position;
  }
\``,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const vs = `
            attribute vec2 a_position;
            varying vec2 v_pos;
            void main() {
              gl_Position = vec4(a_position, 0.0, 1.0);
              v_pos = a_position;
            }
          `
          const fs = `
            precision mediump float;
            varying vec2 v_pos;
            void main() {
              float d = length(v_pos);
              gl_FragColor = vec4(
                0.2 + 0.8 * (1.0 - d),
                0.1 + 0.6 * (1.0 - d),
                0.8,
                1.0
              );
            }
          `
          const program = createProgram(gl, vs, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')

          const vertices = new Float32Array([-0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5])
          const indices = new Uint16Array([0, 1, 2, 0, 2, 3])
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)
          const idxBuf = gl.createBuffer()
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)

          gl.clearColor(0.08, 0.08, 0.12, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
        },
      },
      {
        title: '彩虹渐变',
        desc: '片元着色器根据坐标计算 HSL 彩虹色',
        code: `// 片元着色器 — HSL 彩虹
const fsSrc = \`
  precision mediump float;
  varying vec2 v_pos;
  void main() {
    float angle = atan(v_pos.y, v_pos.x);
    float radius = length(v_pos);
    float hue = (angle / 3.14159 + 1.0) * 0.5;
    float sat = 1.0;
    float lig = 0.5 + 0.5 * (1.0 - radius);
    // 简化的 HSL→RGB 转换
    vec3 color = 0.5 + 0.5 * cos(
      6.28318 * (hue + vec3(0.0, 0.33, 0.67))
    );
    gl_FragColor = vec4(color * lig, 1.0);
  }
\``,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const vs = `
            attribute vec2 a_position;
            varying vec2 v_pos;
            void main() {
              gl_Position = vec4(a_position, 0.0, 1.0);
              v_pos = a_position;
            }
          `
          const fs = `
            precision mediump float;
            varying vec2 v_pos;
            void main() {
              float angle = atan(v_pos.y, v_pos.x);
              float radius = length(v_pos);
              float hue = (angle / 3.14159 + 1.0) * 0.5;
              float lig = 0.5 + 0.5 * (1.0 - radius);
              vec3 color = 0.5 + 0.5 * cos(
                6.28318 * (hue + vec3(0.0, 0.33, 0.67))
              );
              gl_FragColor = vec4(color * lig, 1.0);
            }
          `
          const program = createProgram(gl, vs, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')

          // cover the full canvas with a large quad
          const vertices = new Float32Array([-1, 1, -1, -1, 1, -1, 1, 1])
          const indices = new Uint16Array([0, 1, 2, 0, 2, 3])
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)
          const idxBuf = gl.createBuffer()
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
          gl.clearColor(0.08, 0.08, 0.12, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
        },
      },
    ],
  },

  // ========== 原生 WebGL 动画 ==========
  {
    name: '原生 WebGL 动画',
    icon: '🔄',
    features: [
      {
        title: '旋转三角形',
        desc: '使用 uniform 传递时间，顶点着色器实现旋转矩阵变换',
        code: `// 顶点着色器 — 旋转矩阵
const vsSrc = \`
  attribute vec2 a_position;
  uniform float u_time;
  void main() {
    float angle = u_time * 0.001;
    float c = cos(angle);
    float s = sin(angle);
    vec2 pos = vec2(
      a_position.x * c - a_position.y * s,
      a_position.x * s + a_position.y * c
    );
    gl_Position = vec4(pos, 0.0, 1.0);
  }
\`

// 运行时传递 u_time（毫秒）
gl.uniform1f(timeLoc, performance.now())`,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const fs = `
            precision mediump float;
            void main() {
              gl_FragColor = vec4(0.3, 0.7, 1.0, 1.0);
            }
          `
          const program = createProgram(gl, VSHADER_2D_UNIFORM_TIME, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')
          const timeLoc = gl.getUniformLocation(program, 'u_time')

          const vertices = new Float32Array([0, 0.5, -0.5, -0.5, 0.5, -0.5])
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

          let running = true
          function frame(time: number) {
            if (!running) return
            gl.uniform1f(timeLoc, time)
            gl.clearColor(0.08, 0.08, 0.12, 1)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
          return () => { running = false }
        },
      },
      {
        title: '脉动色彩',
        desc: '片元着色器根据时间 uniform 实现颜色脉冲动画',
        code: `// 片元着色器 — 颜色脉冲
const fsSrc = \`
  precision mediump float;
  uniform float u_time;
  varying vec2 v_pos;
  void main() {
    float pulse = sin(u_time * 0.003) * 0.5 + 0.5;
    float d = length(v_pos);
    float glow = sin(d * 6.28 - u_time * 0.005) * 0.5 + 0.5;
    gl_FragColor = vec4(
      pulse,
      glow,
      1.0 - pulse,
      1.0
    );
  }
\``,
        render: (container) => {
          const [, gl] = getCanvas(container)
          const vs = `
            attribute vec2 a_position;
            varying vec2 v_pos;
            void main() {
              gl_Position = vec4(a_position, 0.0, 1.0);
              v_pos = a_position;
            }
          `
          const fs = `
            precision mediump float;
            uniform float u_time;
            varying vec2 v_pos;
            void main() {
              float pulse = sin(u_time * 0.003) * 0.5 + 0.5;
              float d = length(v_pos);
              float glow = sin(d * 6.28 - u_time * 0.005) * 0.5 + 0.5;
              gl_FragColor = vec4(pulse, glow, 1.0 - pulse, 1.0);
            }
          `
          const program = createProgram(gl, vs, fs)
          const posLoc = gl.getAttribLocation(program, 'a_position')
          const timeLoc = gl.getUniformLocation(program, 'u_time')

          const vertices = new Float32Array([-1, 1, -1, -1, 1, -1, 1, 1])
          const indices = new Uint16Array([0, 1, 2, 0, 2, 3])
          const buf = gl.createBuffer()
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
          gl.enableVertexAttribArray(posLoc)
          gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)
          const idxBuf = gl.createBuffer()
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)

          let running = true
          function frame(time: number) {
            if (!running) return
            gl.uniform1f(timeLoc, time)
            gl.clearColor(0.08, 0.08, 0.12, 1)
            gl.clear(gl.COLOR_BUFFER_BIT)
            gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0)
            requestAnimationFrame(frame)
          }
          requestAnimationFrame(frame)
          return () => { running = false }
        },
      },
    ],
  },

  // ========== Three.js 基础 ==========
  {
    name: 'Three.js 基础',
    icon: '📦',
    features: [
      {
        title: '旋转立方体',
        desc: '使用 Three.js 创建场景、透视相机、立方体网格，自动旋转',
        code: `import * as THREE from 'three'

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(
  75, width / height, 0.1, 1000
)
camera.position.z = 3

const renderer = new THREE.WebGLRenderer({ canvas })
renderer.setSize(width, height)

const geometry = new THREE.BoxGeometry(1, 1, 1)
const material = new THREE.MeshNormalMaterial()
const cube = new THREE.Mesh(geometry, material)
scene.add(cube)

function animate() {
  cube.rotation.x += 0.01
  cube.rotation.y += 0.01
  renderer.render(scene, camera)
  requestAnimationFrame(animate)
}
animate()`,
        render: async (container) => {
          const THREE = await import('three')
          container.innerHTML = ''
          const canvas = document.createElement('canvas')
          canvas.style.width = '100%'
          canvas.style.height = '100%'
          canvas.style.display = 'block'
          canvas.style.borderRadius = '6px'
          container.appendChild(canvas)

          const scene = new THREE.Scene()
          scene.background = new THREE.Color(0x0e0e14)
          const camera = new THREE.PerspectiveCamera(75, 400 / 300, 0.1, 1000)
          camera.position.z = 3

          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
          renderer.setSize(400, 300)
          renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

          const geometry = new THREE.BoxGeometry(1, 1, 1)
          const material = new THREE.MeshNormalMaterial()
          const cube = new THREE.Mesh(geometry, material)
          scene.add(cube)

          let running = true
          function animate() {
            if (!running) return
            cube.rotation.x += 0.01
            cube.rotation.y += 0.015
            renderer.render(scene, camera)
            requestAnimationFrame(animate)
          }
          animate()
          return () => {
            running = false
            renderer.dispose()
            geometry.dispose()
            material.dispose()
          }
        },
      },
      {
        title: '球体与环面结',
        desc: '多种几何体组合展示，使用 MeshPhongMaterial 和光照',
        code: `import * as THREE from 'three'

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(45, w/h, 0.1, 100)
camera.position.set(0, 2, 6)

const renderer = new THREE.WebGLRenderer({ canvas })
renderer.setSize(w, h)

// 环境光 + 点光源
scene.add(new THREE.AmbientLight(0x404040))
const light = new THREE.PointLight(0xffffff, 1)
light.position.set(5, 10, 7)
scene.add(light)

// 球体
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshPhongMaterial({ color: 0x3498db })
)
sphere.position.x = -1.5

// 环面结
const torusKnot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.8, 0.3, 100, 16),
  new THREE.MeshPhongMaterial({ color: 0xe74c3c })
)
torusKnot.position.x = 1.5

scene.add(sphere, torusKnot)`,
        render: async (container) => {
          const THREE = await import('three')
          container.innerHTML = ''
          const canvas = document.createElement('canvas')
          canvas.style.width = '100%'
          canvas.style.height = '100%'
          canvas.style.display = 'block'
          canvas.style.borderRadius = '6px'
          container.appendChild(canvas)

          const scene = new THREE.Scene()
          scene.background = new THREE.Color(0x0e0e14)
          const camera = new THREE.PerspectiveCamera(45, 400 / 300, 0.1, 100)
          camera.position.set(0, 1.5, 5)

          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
          renderer.setSize(400, 300)
          renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

          scene.add(new THREE.AmbientLight(0x404040))
          const light = new THREE.PointLight(0xffffff, 1)
          light.position.set(5, 10, 7)
          scene.add(light)

          const sphere = new THREE.Mesh(
            new THREE.SphereGeometry(1, 32, 32),
            new THREE.MeshPhongMaterial({ color: 0x3498db })
          )
          sphere.position.x = -1.5

          const torusKnot = new THREE.Mesh(
            new THREE.TorusKnotGeometry(0.8, 0.3, 100, 16),
            new THREE.MeshPhongMaterial({ color: 0xe74c3c })
          )
          torusKnot.position.x = 1.5

          scene.add(sphere, torusKnot)

          let running = true
          function animate() {
            if (!running) return
            sphere.rotation.x += 0.01
            sphere.rotation.y += 0.01
            torusKnot.rotation.x += 0.02
            torusKnot.rotation.y += 0.03
            renderer.render(scene, camera)
            requestAnimationFrame(animate)
          }
          animate()
          return () => {
            running = false
            renderer.dispose()
          }
        },
      },
    ],
  },

  // ========== Three.js 光照与材质 ==========
  {
    name: 'Three.js 光照与材质',
    icon: '💡',
    features: [
      {
        title: '标准光照场景',
        desc: 'MeshStandardMaterial 配合环境光、平行光、点光源的真实渲染',
        code: `import * as THREE from 'three'

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(75, w/h, 0.1, 100)
camera.position.set(2, 2, 4)

const renderer = new THREE.WebGLRenderer({ canvas })
renderer.setSize(w, h)
renderer.shadowMap.enabled = true

// 环境光 — 均匀照亮
scene.add(new THREE.AmbientLight(0x404040, 0.5))

// 平行光 — 模拟太阳
const dirLight = new THREE.DirectionalLight(0xffffff, 1)
dirLight.position.set(3, 5, 2)
scene.add(dirLight)

// 点光源 — 彩色光源
const pointLight = new THREE.PointLight(0xff6600, 1, 10)
pointLight.position.set(-2, 1, 2)
scene.add(pointLight)

// 球体
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 48, 48),
  new THREE.MeshStandardMaterial({
    color: 0x3498db,
    roughness: 0.3,
    metalness: 0.6,
  })
)
scene.add(sphere)`,
        render: async (container) => {
          const THREE = await import('three')
          container.innerHTML = ''
          const canvas = document.createElement('canvas')
          canvas.style.width = '100%'
          canvas.style.height = '100%'
          canvas.style.display = 'block'
          canvas.style.borderRadius = '6px'
          container.appendChild(canvas)

          const scene = new THREE.Scene()
          scene.background = new THREE.Color(0x0e0e14)
          const camera = new THREE.PerspectiveCamera(75, 400 / 300, 0.1, 100)
          camera.position.set(2, 2, 4)

          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
          renderer.setSize(400, 300)
          renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
          renderer.shadowMap.enabled = true

          scene.add(new THREE.AmbientLight(0x404040, 0.5))

          const dirLight = new THREE.DirectionalLight(0xffffff, 1)
          dirLight.position.set(3, 5, 2)
          scene.add(dirLight)

          const pointLight = new THREE.PointLight(0xff6600, 1, 10)
          pointLight.position.set(-2, 1, 2)
          scene.add(pointLight)

          // Add a small sphere to visualize point light position
          const lightSphere = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xff6600 })
          )
          lightSphere.position.copy(pointLight.position)
          scene.add(lightSphere)

          const sphere = new THREE.Mesh(
            new THREE.SphereGeometry(1, 48, 48),
            new THREE.MeshStandardMaterial({
              color: 0x3498db,
              roughness: 0.3,
              metalness: 0.6,
            })
          )
          scene.add(sphere)

          // ground plane
          const ground = new THREE.Mesh(
            new THREE.PlaneGeometry(6, 6),
            new THREE.MeshStandardMaterial({
              color: 0x1a1a24,
              roughness: 0.8,
              metalness: 0.2,
            })
          )
          ground.rotation.x = -Math.PI / 2
          ground.position.y = -1.2
          scene.add(ground)

          let running = true
          function animate() {
            if (!running) return
            sphere.rotation.y += 0.01
            pointLight.position.x = Math.sin(Date.now() * 0.001) * 2
            pointLight.position.z = Math.cos(Date.now() * 0.001) * 2
            lightSphere.position.copy(pointLight.position)
            renderer.render(scene, camera)
            requestAnimationFrame(animate)
          }
          animate()
          return () => {
            running = false
            renderer.dispose()
          }
        },
      },
      {
        title: '材质对比',
        desc: '并排展示 Standard / Phong / Lambert / Normal 四种材质效果',
        code: `const materials = [
  new THREE.MeshStandardMaterial({
    color: 0x3498db, roughness: 0.3, metalness: 0.6 }),
  new THREE.MeshPhongMaterial({
    color: 0xe74c3c, shininess: 60 }),
  new THREE.MeshLambertMaterial({
    color: 0x2ecc71 }),
  new THREE.MeshNormalMaterial(),
]

const geometries = [
  new THREE.SphereGeometry(0.7, 32, 32),
  new THREE.BoxGeometry(0.9, 0.9, 0.9),
  new THREE.TorusGeometry(0.6, 0.25, 16, 32),
  new THREE.ConeGeometry(0.8, 1, 32),
]

materials.forEach((mat, i) => {
  const mesh = new THREE.Mesh(geometries[i], mat)
  mesh.position.x = (i - 1.5) * 1.8
  scene.add(mesh)
})`,
        render: async (container) => {
          const THREE = await import('three')
          container.innerHTML = ''
          const canvas = document.createElement('canvas')
          canvas.style.width = '100%'
          canvas.style.height = '100%'
          canvas.style.display = 'block'
          canvas.style.borderRadius = '6px'
          container.appendChild(canvas)

          const scene = new THREE.Scene()
          scene.background = new THREE.Color(0x0e0e14)
          const camera = new THREE.PerspectiveCamera(45, 400 / 300, 0.1, 100)
          camera.position.set(0, 0.5, 4.5)

          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
          renderer.setSize(400, 300)
          renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

          scene.add(new THREE.AmbientLight(0x404040, 0.6))
          const light = new THREE.DirectionalLight(0xffffff, 1.2)
          light.position.set(3, 5, 4)
          scene.add(light)

          const materials = [
            new THREE.MeshStandardMaterial({ color: 0x3498db, roughness: 0.3, metalness: 0.6 }),
            new THREE.MeshPhongMaterial({ color: 0xe74c3c, shininess: 60 }),
            new THREE.MeshLambertMaterial({ color: 0x2ecc71 }),
            new THREE.MeshNormalMaterial(),
          ]

          const geometries = [
            new THREE.SphereGeometry(0.7, 32, 32),
            new THREE.BoxGeometry(0.9, 0.9, 0.9),
            new THREE.TorusGeometry(0.6, 0.25, 16, 32),
            new THREE.ConeGeometry(0.8, 1, 32),
          ]

          const meshes = materials.map((mat, i) => {
            const mesh = new THREE.Mesh(geometries[i], mat)
            mesh.position.x = (i - 1.5) * 1.8
            scene.add(mesh)
            return mesh
          })

          let running = true
          function animate() {
            if (!running) return
            meshes.forEach((m, i) => {
              m.rotation.x += 0.01
              m.rotation.y += 0.02 * (i + 1) * 0.5
            })
            renderer.render(scene, camera)
            requestAnimationFrame(animate)
          }
          animate()
          return () => {
            running = false
            renderer.dispose()
          }
        },
      },
    ],
  },
]

// ===================== 状态管理 =====================
const activeTab = ref(0)
const activeFeatures = computed(() => categories[activeTab.value]?.features ?? [])

// 运行状态
const running = ref<Record<string, boolean>>({})
const outputs = ref<Record<string, string>>({})
const cleanupMap = new Map<string, () => void>()

function getKey(catIdx: number, feaIdx: number) {
  return `${catIdx}-${feaIdx}`
}

async function runFeature(catIdx: number, feaIdx: number) {
  const feature = categories[catIdx].features[feaIdx]
  const key = getKey(catIdx, feaIdx)

  // 清理上一次动画
  cleanupMap.get(key)?.()
  cleanupMap.delete(key)

  running.value[key] = true
  outputs.value[key] = ''

  // 找到渲染容器
  const container = containerRefs.get(key)
  if (!container) {
    outputs.value[key] = '❌ 错误: 未找到渲染容器'
    running.value[key] = false
    return
  }

  try {
    const cleanup = await feature.render(container)
    if (cleanup) {
      cleanupMap.set(key, cleanup)
    }
    outputs.value[key] = '✅ 渲染完成'
  } catch (err: any) {
    outputs.value[key] = `❌ 错误: ${err.message}`
    console.error(err)
  } finally {
    running.value[key] = false
  }
}

// 容器引用
const containerRefs = new Map<string, HTMLElement>()
function setContainer(key: string) {
  return (el: any) => {
    if (el) containerRefs.set(key, el as HTMLElement)
    else containerRefs.delete(key)
  }
}

// 切换 Tab 时清理该 Tab 下所有动画
function onTabChange(newIdx: number) {
  // 清理旧 tab 的所有动画
  const oldFeatures = categories[newIdx === activeTab.value ? activeTab.value : activeTab.value]?.features ?? []
  oldFeatures.forEach((_, i) => {
    const key = getKey(activeTab.value, i)
    cleanupMap.get(key)?.()
    cleanupMap.delete(key)
  })
  activeTab.value = newIdx
}

// 组件卸载时全部清理
onUnmounted(() => {
  cleanupMap.forEach((cleanup) => cleanup())
  cleanupMap.clear()
})

// ===================== 语法高亮 =====================
const KEYWORDS = 'const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|this|class|extends|super|import|export|from|default|async|await|yield|typeof|instanceof|of|in|try|catch|finally|throw|delete|void|true|false|null|undefined|static|get|set|type|interface|enum|implements|readonly|declare|namespace|module|as|any|string|number|boolean|never|unknown|attribute|uniform|varying|precision|mediump|float|vec2|vec3|vec4|int|void|main|gl_Position|gl_FragColor'

function highlightCode(code: string): string {
  const html = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

  const re = new RegExp(
    `(\\/\\/[^\\n]*)|(\\/\\*[\\s\\S]*?\\*\\/)|(\`(?:[^\`\\\\$]|\\\\.|\\\$\\{[^}]*\\})*\`)|('(?:[^'\\\\]|\\\\.)*')|("(?:[^"\\\\]|\\\\.)*")|(\\b\\d+(?:\\.\\d+)?n?\\b)|(\\b(?:${KEYWORDS})\\b)|(\\b[A-Za-z_\\$][\\w\\$]*(?=\\s*\\())`,
    'g'
  )
  return html.replace(re, (_match: string, comment: string, blockComment: string, templateStr: string, singleStr: string, doubleStr: string, number: string, keyword: string, funcCall: string) => {
    if (comment) return `<span class="hl-c">${comment}</span>`
    if (blockComment) return `<span class="hl-c">${blockComment}</span>`
    if (templateStr) return `<span class="hl-s">${templateStr}</span>`
    if (singleStr) return `<span class="hl-s">${singleStr}</span>`
    if (doubleStr) return `<span class="hl-s">${doubleStr}</span>`
    if (number) return `<span class="hl-n">${number}</span>`
    if (keyword) return `<span class="hl-k">${keyword}</span>`
    if (funcCall) return `<span class="hl-f">${funcCall}</span>`
    return _match
  })
}
</script>

<template>
  <div class="demo">
    <header class="demo-header">
      <router-link to="/" class="back">← 返回</router-link>
      <h1>WebGL 图形渲染</h1>
    </header>

    <p class="subtitle">原生 WebGL API vs Three.js · 点击 ▶ 运行查看渲染效果</p>

    <!-- ===== Tab 导航 ===== -->
    <nav class="tabs">
      <button
        v-for="(cat, idx) in categories"
        :key="idx"
        class="tab"
        :class="{ active: activeTab === idx }"
        @click="onTabChange(idx)"
      >
        <span class="tab-icon">{{ cat.icon }}</span>
        <span class="tab-label">{{ cat.name }}</span>
        <span class="tab-count">{{ cat.features.length }}</span>
      </button>
    </nav>

    <!-- ===== 特性列表 ===== -->
    <section class="features">
      <article
        v-for="(fea, feaIdx) in activeFeatures"
        :key="feaIdx"
        class="feature-card"
      >
        <!-- 标题区 -->
        <div class="card-header">
          <h2 class="card-title">{{ fea.title }}</h2>
          <p class="card-desc">{{ fea.desc }}</p>
        </div>

        <!-- 代码 + 渲染区 -->
        <div class="card-body">
          <!-- 代码区 -->
          <div class="code-panel">
            <div class="panel-header">
              <span class="panel-label">📄 代码</span>
              <span class="lang-badge">{{ fea.lang || 'GLSL / TS' }}</span>
            </div>
            <pre class="code-block"><code v-html="highlightCode(fea.code)"></code></pre>
          </div>

          <!-- 渲染区 -->
          <div class="render-panel">
            <div class="panel-header">
              <span class="panel-label">🎨 渲染结果</span>
              <button
                class="run-btn"
                :class="{ loading: running[getKey(activeTab, feaIdx)] }"
                :disabled="running[getKey(activeTab, feaIdx)]"
                @click="runFeature(activeTab, feaIdx)"
              >
                <span v-if="running[getKey(activeTab, feaIdx)]" class="spinner" />
                <span v-else>▶</span>
                {{ running[getKey(activeTab, feaIdx)] ? '运行中...' : '运行' }}
              </button>
            </div>
            <div
              :ref="setContainer(getKey(activeTab, feaIdx))"
              class="render-container"
            >
              <div class="render-placeholder">
                <span>点击「运行」查看 WebGL 渲染效果</span>
              </div>
            </div>
            <div
              v-if="outputs[getKey(activeTab, feaIdx)]"
              class="render-status"
            >
              {{ outputs[getKey(activeTab, feaIdx)] }}
            </div>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>

<style scoped>
.demo {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 20px 60px;
}

.demo-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.demo-header h1 {
  font-size: 26px;
  font-weight: 700;
}

.back {
  color: var(--primary);
  text-decoration: none;
  font-size: 15px;
  white-space: nowrap;
}

.back:hover {
  text-decoration: underline;
}

.subtitle {
  color: var(--text-muted);
  font-size: 14px;
  margin-bottom: 24px;
  padding-left: 2px;
}

/* ===== Tab 导航 ===== */
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 28px;
  flex-wrap: wrap;
}

.tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}

.tab:hover {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 8%, var(--surface));
}

.tab.active {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 15%, var(--surface));
  color: var(--primary);
  font-weight: 600;
}

.tab-icon {
  font-size: 16px;
}

.tab-count {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 10px;
  background: var(--border);
  color: var(--text-muted);
}

.tab.active .tab-count {
  background: color-mix(in srgb, var(--primary) 20%, transparent);
  color: var(--primary);
}

/* ===== 特性卡片 ===== */
.features {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.feature-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
  transition: border-color 0.2s;
}

.feature-card:hover {
  border-color: color-mix(in srgb, var(--primary) 40%, var(--border));
}

.card-header {
  padding: 16px 20px 0;
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 4px;
}

.card-desc {
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.5;
}

.card-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0;
  padding: 12px 20px 20px;
}

@media (max-width: 800px) {
  .card-body {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

/* ===== 面板通用 ===== */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.panel-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.lang-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--primary) 15%, transparent);
  color: var(--primary);
}

/* ===== 代码区 ===== */
.code-panel {
  min-width: 0;
}

.code-block {
  background: #1a1b26;
  color: #a9b1d6;
  padding: 14px 16px;
  border-radius: 6px;
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
  white-space: pre;
  margin: 0;
  max-height: 400px;
  overflow-y: auto;
}

.code-block code {
  font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace;
}

/* ===== 语法高亮 ===== */
.code-block :deep(.hl-c) { color: #5c6370; font-style: italic; }
.code-block :deep(.hl-s) { color: #98c379; }
.code-block :deep(.hl-n) { color: #d19a66; }
.code-block :deep(.hl-k) { color: #c678dd; }
.code-block :deep(.hl-f) { color: #61afef; }

/* ===== 渲染区 ===== */
.render-panel {
  min-width: 0;
  padding-left: 16px;
}

@media (max-width: 800px) {
  .render-panel {
    padding-left: 0;
  }
}

.run-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 14px;
  border: 1px solid var(--primary);
  border-radius: 4px;
  background: var(--primary);
  color: #fff;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}

.run-btn:hover:not(:disabled) {
  filter: brightness(1.15);
}

.run-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.run-btn.loading {
  background: color-mix(in srgb, var(--primary) 70%, transparent);
}

.spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid rgba(255,255,255,0.3);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.6s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.render-container {
  background: #0e0e14;
  border-radius: 6px;
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.render-placeholder {
  color: #555;
  font-size: 13px;
  text-align: center;
  padding: 20px;
}

.render-status {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 6px;
  padding-left: 2px;
}
</style>
