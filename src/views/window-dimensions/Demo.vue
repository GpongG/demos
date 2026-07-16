<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const d = ref({
  iw: window.innerWidth,
  ih: window.innerHeight,
  ow: window.outerWidth,
  oh: window.outerHeight,
  cw: document.documentElement.clientWidth,
  ch: document.documentElement.clientHeight,
  sw: screen.width,
  sh: screen.height,
  aw: screen.availWidth,
  ah: screen.availHeight,
  sl: (window as any).screenLeft ?? (window as any).screenX ?? 0,
  st: (window as any).screenTop ?? (window as any).screenY ?? 0,
  dpr: window.devicePixelRatio,
  vw: (window as any).visualViewport?.width ?? 0,
  vh: (window as any).visualViewport?.height ?? 0,
  sc: (window as any).visualViewport?.scale ?? 1,
  ori: (screen as any).orientation?.type ?? 'N/A',
})

function update() {
  d.value = {
    iw: window.innerWidth,
    ih: window.innerHeight,
    ow: window.outerWidth,
    oh: window.outerHeight,
    cw: document.documentElement.clientWidth,
    ch: document.documentElement.clientHeight,
    sw: screen.width,
    sh: screen.height,
    aw: screen.availWidth,
    ah: screen.availHeight,
    sl: (window as any).screenLeft ?? (window as any).screenX ?? 0,
    st: (window as any).screenTop ?? (window as any).screenY ?? 0,
    dpr: window.devicePixelRatio,
    vw: (window as any).visualViewport?.width ?? 0,
    vh: (window as any).visualViewport?.height ?? 0,
    sc: (window as any).visualViewport?.scale ?? 1,
    ori: (screen as any).orientation?.type ?? 'N/A',
  }
}

const isReversed = computed(() => d.value.ow < d.value.iw || d.value.oh < d.value.ih)

onMounted(() => {
  window.addEventListener('resize', update)
  window.addEventListener('orientationchange', () => setTimeout(update, 300))
  if ((window as any).visualViewport) {
    ;(window as any).visualViewport.addEventListener('resize', update)
  }
})

onUnmounted(() => {
  window.removeEventListener('resize', update)
  window.removeEventListener('orientationchange', update)
  if ((window as any).visualViewport) {
    ;(window as any).visualViewport.removeEventListener('resize', update)
  }
})
</script>

<template>
  <div class="page">
    <header class="top-bar">
      <button class="back" @click="router.push('/')">&larr; 返回</button>
      <h1 class="title">窗口尺寸模型</h1>
    </header>

    <div class="mode-banner" v-if="isReversed">
      <span class="mode-icon">&#x1F4F1;</span>
      <span class="mode-text">检测到设备模拟/响应式模式 &mdash; outer（真实浏览器）&lt; inner（模拟视口），嵌套关系反转</span>
    </div>

    <div class="canvas-wrap">
      <div class="diagram" :class="{ reversed: isReversed }">
        <!-- Layer 1: Screen -->
        <div class="layer layer-screen">
          <div class="layer-label top-left">
            <span class="prop">screen</span>
            <span class="val">{{ d.sw }} x {{ d.sh }}</span>
          </div>

          <!-- Layer 2: Available Screen -->
          <div class="layer layer-avail">
            <div class="layer-label top-left">
              <span class="prop">screen.avail</span>
              <span class="val">{{ d.aw }} x {{ d.ah }}</span>
            </div>

            <!-- ===== 普通模式: outer 包含 inner ===== -->
            <template v-if="!isReversed">
              <div class="layer layer-outer">
                <div class="dim-label dim-left">
                  <span class="dim-arrow">&gt;</span>
                  <span class="dim-prop">outerHeight</span>
                  <span class="dim-val">{{ d.oh }}</span>
                </div>
                <div class="dim-label dim-bottom">
                  <span class="dim-arrow">^</span>
                  <span class="dim-prop">outerWidth</span>
                  <span class="dim-val">{{ d.ow }}</span>
                </div>
                <div class="layer-label top-left">
                  <span class="prop">outer</span>
                  <span class="val">{{ d.ow }} x {{ d.oh }}</span>
                </div>
                <div class="layer-label top-right">
                  <span class="dim-hint">含工具栏、标签栏</span>
                </div>
                <div class="chrome-bracket top-bracket"><span>chrome {{ Math.max(d.oh - d.ih, 0) }}px</span></div>
                <div class="chrome-bracket bottom-bracket"><span>chrome {{ Math.max(d.oh - d.ih, 0) }}px</span></div>
                <div class="chrome-bracket left-bracket"><span>{{ Math.max(d.ow - d.iw, 0) }}px</span></div>
                <div class="chrome-bracket right-bracket"><span>{{ Math.max(d.ow - d.iw, 0) }}px</span></div>

                <div class="layer layer-inner">
                  <div class="scrollbar-indicator right-scrollbar" v-if="d.iw - d.cw > 0"><span class="scrollbar-label">{{ d.iw - d.cw }}px</span></div>
                  <div class="scrollbar-indicator bottom-scrollbar" v-if="d.ih - d.ch > 0"><span class="scrollbar-label">{{ d.ih - d.ch }}px</span></div>
                  <div class="layer-label top-left">
                    <span class="prop">inner</span>
                    <span class="val">{{ d.iw }} x {{ d.ih }}</span>
                  </div>
                  <div class="layer-label top-right"><span class="dim-hint">含滚动条</span></div>
                  <div class="dim-label dim-left dim-inner">
                    <span class="dim-arrow">&gt;</span>
                    <span class="dim-prop">innerHeight</span>
                    <span class="dim-val">{{ d.ih }}</span>
                  </div>
                  <div class="dim-label dim-bottom dim-inner">
                    <span class="dim-arrow">^</span>
                    <span class="dim-prop">innerWidth</span>
                    <span class="dim-val">{{ d.iw }}</span>
                  </div>

                  <div class="layer layer-client">
                    <div class="layer-label top-left">
                      <span class="prop">client</span>
                      <span class="val">{{ d.cw }} x {{ d.ch }}</span>
                    </div>
                    <div class="layer-label top-right"><span class="dim-hint">不含滚动条</span></div>
                    <div class="dim-label dim-left dim-client">
                      <span class="dim-arrow">&gt;</span>
                      <span class="dim-prop">clientHeight</span>
                      <span class="dim-val">{{ d.ch }}</span>
                    </div>
                    <div class="dim-label dim-bottom dim-client">
                      <span class="dim-arrow">^</span>
                      <span class="dim-prop">clientWidth</span>
                      <span class="dim-val">{{ d.cw }}</span>
                    </div>
                    <div class="center-content">
                      <div class="dpr-info">
                        <span class="dpr-label">devicePixelRatio</span>
                        <span class="dpr-val">{{ d.dpr }}</span>
                      </div>
                      <div class="center-grid" :style="{ '--dpr': d.dpr }">
                        <div v-for="i in d.dpr * d.dpr" :key="i" class="center-cell"></div>
                      </div>
                      <div class="center-hint">1 CSS px = {{ d.dpr }}x{{ d.dpr }} 物理 px</div>
                    </div>
                  </div>

                  <div class="scrollbar-vis right" v-if="d.iw - d.cw > 0">
                    <div class="scrollbar-track"><div class="scrollbar-thumb"></div></div>
                  </div>
                  <div class="scrollbar-vis bottom" v-if="d.ih - d.ch > 0">
                    <div class="scrollbar-track horizontal"><div class="scrollbar-thumb horizontal"></div></div>
                  </div>
                </div>
              </div>
            </template>

            <!-- ===== 反转模式: inner 包含 outer（设备模拟） ===== -->
            <template v-else>
              <div class="layer layer-inner layer-reversed">
                <div class="scrollbar-indicator right-scrollbar" v-if="d.iw - d.cw > 0"><span class="scrollbar-label">{{ d.iw - d.cw }}px</span></div>
                <div class="scrollbar-indicator bottom-scrollbar" v-if="d.ih - d.ch > 0"><span class="scrollbar-label">{{ d.ih - d.ch }}px</span></div>
                <div class="layer-label top-left">
                  <span class="prop">inner</span>
                  <span class="val">{{ d.iw }} x {{ d.ih }}</span>
                </div>
                <div class="layer-label top-right"><span class="dim-hint">模拟视口（设备模式）</span></div>
                <div class="dim-label dim-left dim-inner">
                  <span class="dim-arrow">&gt;</span>
                  <span class="dim-prop">innerHeight</span>
                  <span class="dim-val">{{ d.ih }}</span>
                </div>
                <div class="dim-label dim-bottom dim-inner">
                  <span class="dim-arrow">^</span>
                  <span class="dim-prop">innerWidth</span>
                  <span class="dim-val">{{ d.iw }}</span>
                </div>

                <div class="layer layer-outer-rev">
                  <div class="dim-label dim-left">
                    <span class="dim-arrow">&gt;</span>
                    <span class="dim-prop">outerHeight</span>
                    <span class="dim-val">{{ d.oh }}</span>
                  </div>
                  <div class="dim-label dim-bottom">
                    <span class="dim-arrow">^</span>
                    <span class="dim-prop">outerWidth</span>
                    <span class="dim-val">{{ d.ow }}</span>
                  </div>
                  <div class="layer-label top-left">
                    <span class="prop">outer</span>
                    <span class="val">{{ d.ow }} x {{ d.oh }}</span>
                  </div>
                  <div class="layer-label top-right"><span class="dim-hint">真实浏览器窗口</span></div>

                  <div class="layer layer-client-rev">
                    <div class="layer-label top-left">
                      <span class="prop">client</span>
                      <span class="val">{{ d.cw }} x {{ d.ch }}</span>
                    </div>
                    <div class="layer-label top-right"><span class="dim-hint">不含滚动条</span></div>
                    <div class="dim-label dim-left dim-client">
                      <span class="dim-arrow">&gt;</span>
                      <span class="dim-prop">clientHeight</span>
                      <span class="dim-val">{{ d.ch }}</span>
                    </div>
                    <div class="dim-label dim-bottom dim-client">
                      <span class="dim-arrow">^</span>
                      <span class="dim-prop">clientWidth</span>
                      <span class="dim-val">{{ d.cw }}</span>
                    </div>
                    <div class="center-content">
                      <div class="dpr-info">
                        <span class="dpr-label">devicePixelRatio</span>
                        <span class="dpr-val">{{ d.dpr }}</span>
                      </div>
                      <div class="center-grid" :style="{ '--dpr': d.dpr }">
                        <div v-for="i in d.dpr * d.dpr" :key="i" class="center-cell"></div>
                      </div>
                      <div class="center-hint">1 CSS px = {{ d.dpr }}x{{ d.dpr }} 物理 px</div>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- 图例 -->
    <div class="legend">
      <div class="legend-title">属性说明</div>
      <div class="legend-items">
        <div class="legend-item">
          <span class="lg-dot" style="background:#2ecc71;"></span>
          <span class="lg-prop">screen</span>
          <span class="lg-dash">&mdash;</span>
          <span class="lg-desc">屏幕物理分辨率，硬件像素，不随窗口变化</span>
        </div>
        <div class="legend-item">
          <span class="lg-dot" style="background:#3498db;"></span>
          <span class="lg-prop">screen.avail</span>
          <span class="lg-dash">&mdash;</span>
          <span class="lg-desc">可用屏幕空间，排除 Dock / 任务栏 / 菜单栏</span>
        </div>
        <div class="legend-item">
          <span class="lg-dot" style="background:#9b59b6;"></span>
          <span class="lg-prop">outer</span>
          <span class="lg-dash">&mdash;</span>
          <span class="lg-desc">浏览器窗口总尺寸，含工具栏 / 标签栏 / 地址栏等 chrome 区域</span>
        </div>
        <div class="legend-item">
          <span class="lg-dot" style="background:#f39c12;"></span>
          <span class="lg-prop">inner</span>
          <span class="lg-dash">&mdash;</span>
          <span class="lg-desc">视口尺寸，含滚动条；iOS 上随地址栏收起/展开变化</span>
        </div>
        <div class="legend-item">
          <span class="lg-dot" style="background:#e74c3c;"></span>
          <span class="lg-prop">client</span>
          <span class="lg-dash">&mdash;</span>
          <span class="lg-desc">视口尺寸，不含滚动条；布局计算的常用参考</span>
        </div>
        <div class="legend-item">
          <span class="lg-dot" style="background:var(--primary);"></span>
          <span class="lg-prop">devicePixelRatio</span>
          <span class="lg-dash">&mdash;</span>
          <span class="lg-desc">1 个 CSS 像素对应 {{ d.dpr }}x{{ d.dpr }} 个物理像素</span>
        </div>
      </div>
    </div>

    <!-- 底部状态栏 -->
    <div class="footer-bar">
      <div class="footer-item">
        <span class="fi-label">visualViewport</span>
        <span class="fi-val">{{ d.vw }} x {{ d.vh }}</span>
        <span class="fi-sub">scale {{ d.sc.toFixed(2) }}</span>
      </div>
      <div class="footer-item">
        <span class="fi-label">窗口位置</span>
        <span class="fi-val">&larr; {{ d.sl }} &uarr; {{ d.st }}</span>
      </div>
      <div class="footer-item">
        <span class="fi-label">滚动条</span>
        <span class="fi-val">{{ Math.max(d.iw - d.cw, 0) }} x {{ Math.max(d.ih - d.ch, 0) }}</span>
      </div>
      <div class="footer-item">
        <span class="fi-label">方向</span>
        <span class="fi-val">{{ d.ori }}</span>
      </div>
      <div class="footer-item live">
        <span class="live-dot"></span>
        <span class="live-text">实时</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 20px 40px;
  background: var(--bg);
}

/* ===== 顶栏 ===== */
.top-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.back {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--primary);
  font-size: 14px;
  padding: 6px 14px;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
  white-space: nowrap;
}

.back:hover {
  background: color-mix(in srgb, var(--primary) 12%, var(--surface));
  border-color: var(--primary);
}

.title {
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
  margin: 0;
}

/* ===== 模式提示 ===== */
.mode-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  margin-bottom: 16px;
  background: rgba(241, 196, 15, 0.12);
  border: 1px solid rgba(241, 196, 15, 0.3);
  border-radius: var(--radius);
  font-size: 13px;
  color: #f39c12;
}

.mode-icon { font-size: 16px; }
.mode-text { font-weight: 500; }

/* ===== 主图 ===== */
.canvas-wrap {
  width: 100%;
  margin-bottom: 24px;
}

.diagram {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  max-width: 700px;
  margin: 0 auto;
}

.diagram.reversed {
  max-width: 600px;
}

.layer {
  position: absolute;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}

.layer-label {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 1px;
  pointer-events: none;
}

.layer-label .prop {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  opacity: 0.7;
}
.layer-label .val {
  font-size: 12px;
  font-weight: 700;
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  line-height: 1.2;
}
.top-left { top: 8px; left: 12px; }
.top-right { top: 8px; right: 12px; text-align: right; }
.dim-hint { font-size: 9px; opacity: 0.5; font-weight: 400; }

.layer-screen { inset: 2%; background: rgba(46, 204, 113, 0.06); border: 2px solid rgba(46, 204, 113, 0.3); }
.layer-screen .prop { color: #2ecc71; }
.layer-screen .val { color: #2ecc71; }

.layer-avail { inset: 8%; background: rgba(52, 152, 219, 0.06); border: 2px solid rgba(52, 152, 219, 0.3); }
.layer-avail .prop { color: #3498db; }
.layer-avail .val { color: #3498db; }

.layer-outer { inset: 9%; background: rgba(155, 89, 182, 0.06); border: 2px solid rgba(155, 89, 182, 0.35); }
.layer-outer .prop { color: #9b59b6; }
.layer-outer .val { color: #9b59b6; }

.layer-inner { inset: 14%; background: rgba(241, 196, 15, 0.05); border: 2px solid rgba(241, 196, 15, 0.35); }
.layer-inner .prop { color: #f39c12; }
.layer-inner .val { color: #f39c12; }

.layer-client { inset: 20%; background: rgba(231, 76, 60, 0.04); border: 2px solid rgba(231, 76, 60, 0.3); }
.layer-client .prop { color: #e74c3c; }
.layer-client .val { color: #e74c3c; }

.layer-inner.layer-reversed { inset: 9%; border-color: rgba(241, 196, 15, 0.5); background: rgba(241, 196, 15, 0.08); }
.layer-inner.layer-reversed .prop { color: #f39c12; }
.layer-inner.layer-reversed .val { color: #f39c12; }
.layer-outer-rev { inset: 20%; background: rgba(155, 89, 182, 0.08); border: 2px solid rgba(155, 89, 182, 0.4); }
.layer-outer-rev .prop { color: #9b59b6; }
.layer-outer-rev .val { color: #9b59b6; }
.layer-client-rev { inset: 25%; background: rgba(231, 76, 60, 0.05); border: 2px solid rgba(231, 76, 60, 0.3); }
.layer-client-rev .prop { color: #e74c3c; }
.layer-client-rev .val { color: #e74c3c; }

.dim-label {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 4px;
  pointer-events: none;
  white-space: nowrap;
}
.dim-arrow { font-size: 10px; opacity: 0.6; }
.dim-prop { font-size: 9px; font-weight: 600; opacity: 0.6; }
.dim-val { font-size: 11px; font-weight: 700; font-family: 'JetBrains Mono', monospace; }
.dim-left {
  left: -52px;
  top: 50%;
  transform: translateY(-50%) rotate(180deg);
  writing-mode: vertical-lr;
  text-orientation: mixed;
}
.dim-left .dim-arrow { transform: rotate(90deg); }
.dim-bottom {
  bottom: -18px;
  left: 50%;
  transform: translateX(-50%);
}
.dim-bottom .dim-arrow { transform: rotate(90deg); }

.dim-left.dim-inner .dim-prop, .dim-bottom.dim-inner .dim-prop { color: #f39c12; }
.dim-left.dim-inner .dim-val, .dim-bottom.dim-inner .dim-val { color: #f39c12; }
.dim-left.dim-client .dim-prop, .dim-bottom.dim-client .dim-prop { color: #e74c3c; }
.dim-left.dim-client .dim-val, .dim-bottom.dim-client .dim-val { color: #e74c3c; }

.chrome-bracket {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  font-size: 9px;
  color: #9b59b6;
  opacity: 0.6;
  font-weight: 600;
}
.chrome-bracket span { background: var(--bg); padding: 0 4px; border-radius: 2px; }
.top-bracket { top: -14px; left: 0; right: 0; }
.bottom-bracket { bottom: -14px; left: 0; right: 0; }
.left-bracket { left: -28px; top: 0; bottom: 0; writing-mode: vertical-lr; text-orientation: mixed; }
.right-bracket { right: -28px; top: 0; bottom: 0; writing-mode: vertical-lr; text-orientation: mixed; }

.scrollbar-indicator {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.scrollbar-label {
  font-size: 8px; font-weight: 700; color: #e74c3c;
  background: var(--bg); padding: 0 3px; border-radius: 2px; opacity: 0.8;
}
.right-scrollbar { right: -20px; top: 50%; transform: translateY(-50%); writing-mode: vertical-lr; text-orientation: mixed; }
.bottom-scrollbar { bottom: -14px; left: 50%; transform: translateX(-50%); }

.scrollbar-vis { position: absolute; pointer-events: none; }
.scrollbar-vis.right { right: 3px; top: 4px; bottom: 14px; width: 6px; }
.scrollbar-vis.bottom { bottom: 3px; left: 4px; right: 14px; height: 6px; }
.scrollbar-track { width: 100%; height: 100%; background: rgba(0,0,0,0.08); border-radius: 3px; }
.scrollbar-track.horizontal { height: 100%; }
.scrollbar-thumb { width: 100%; height: 30%; background: rgba(0,0,0,0.2); border-radius: 3px; position: absolute; top: 20%; }
.scrollbar-thumb.horizontal { height: 100%; width: 30%; top: 0; left: 20%; }

.center-content { display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
.dpr-info { display: flex; align-items: center; gap: 6px; }
.dpr-label { font-size: 9px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; opacity: 0.5; }
.dpr-val { font-size: 20px; font-weight: 800; color: var(--primary); line-height: 1; }
.center-grid { display: grid; grid-template-columns: repeat(var(--dpr), 1fr); grid-template-rows: repeat(var(--dpr), 1fr); gap: 1px; width: 36px; height: 36px; }
.center-cell { background: var(--primary); border-radius: 1px; opacity: 0.7; }
.center-hint { font-size: 9px; opacity: 0.4; font-weight: 500; white-space: nowrap; }

/* ===== 图例 ===== */
.legend {
  margin: 0 auto 24px;
  max-width: 700px;
  padding: 14px 18px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}
.legend-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.8px;
  color: var(--text-muted);
  opacity: 0.7;
  margin-bottom: 10px;
  text-align: center;
}
.legend-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.lg-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.lg-prop {
  font-weight: 700;
  font-family: 'JetBrains Mono', monospace;
  font-size: 12px;
  color: var(--text);
  min-width: 100px;
}
.lg-dash {
  color: var(--text-muted);
  font-size: 12px;
}
.lg-desc {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.4;
}

/* ===== 底部状态栏 ===== */
.footer-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  padding: 12px 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  max-width: 700px;
  margin: 0 auto;
  flex-wrap: wrap;
}
.footer-item { display: flex; align-items: center; gap: 6px; font-size: 12px; }
.fi-label { color: var(--text-muted); font-weight: 500; }
.fi-val { font-family: 'JetBrains Mono', monospace; font-weight: 600; color: var(--text); }
.fi-sub { font-size: 10px; color: var(--text-muted); font-weight: 400; }
.footer-item.live { gap: 4px; }
.live-dot { width: 6px; height: 6px; border-radius: 50%; background: #2ecc71; animation: pulse 1.5s ease-in-out infinite; }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
.live-text { font-size: 11px; font-weight: 600; color: #2ecc71; text-transform: uppercase; letter-spacing: 0.5px; }

/* ===== 响应式 ===== */
@media (max-width: 700px) {
  .page { padding: 14px 12px 24px; }
  .top-bar { gap: 8px; }
  .title { font-size: 16px; }
  .layer-label .val { font-size: 10px; }
  .layer-label .prop { font-size: 8px; }
  .dim-left { left: -44px; }
  .dim-bottom { bottom: -16px; }
  .dim-prop { font-size: 8px; }
  .dim-val { font-size: 9px; }
  .chrome-bracket { font-size: 8px; }
  .left-bracket { left: -24px; }
  .right-bracket { right: -24px; }
  .top-bracket { top: -12px; }
  .bottom-bracket { bottom: -12px; }
  .legend { padding: 10px 12px; }
  .legend-item { font-size: 11px; }
  .lg-prop { font-size: 10px; min-width: 80px; }
  .lg-desc { font-size: 11px; }
  .footer-bar { gap: 10px; padding: 10px 14px; }
  .footer-item { font-size: 10px; }
}

@media (max-width: 480px) {
  .page { padding: 10px 8px 16px; }
  .layer-label .val { font-size: 9px; }
  .layer-label .prop { font-size: 7px; }
  .dim-left { left: -36px; }
  .dim-bottom { bottom: -14px; }
  .dim-val { font-size: 8px; }
  .legend-items { gap: 4px; }
  .legend-item { font-size: 10px; gap: 4px; flex-wrap: wrap; }
  .lg-prop { font-size: 9px; min-width: 60px; }
  .lg-desc { font-size: 10px; }
  .footer-bar { gap: 6px; padding: 8px 10px; }
  .footer-item { font-size: 9px; gap: 3px; }
}
</style>
