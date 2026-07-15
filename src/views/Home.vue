<script setup lang="ts">
const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, '')
const modules = [
  {
    path: '/websocket',
    title: 'WebSocket 断线重连',
    desc: '指数退避重连、心跳检测、消息队列、状态可视化',
    done: true,
  },
  {
    path: '/tracker',
    title: '前端埋点追踪',
    desc: '页面浏览、点击、滚动、输入追踪，批量上报，实时日志',
    done: true,
  },
  {
    path: '/lottery',
    title: '3D 转盘抽奖',
    desc: 'Three.js 实现的幸运大转盘，旋转抽奖、粒子特效、实时记录',
    done: true,
  },
  {
    path: '/lottery/treasure-box',
    title: '3D 开宝箱',
    desc: 'Three.js 实现的 3D 宝箱抽奖，开箱动画、金光粒子、奖品展示',
    done: true,
  },
  {
    path: '/api-demo',
    title: 'RESTful API 请求封装',
    desc: 'axios 统一封装、Token 自动刷新、RBAC 权限控制、统一异常处理',
    done: true,
  },
  {
    path: '/dashboard',
    title: '数据看板 Dashboard',
    desc: 'ECharts 响应式数据看板，ResizeObserver 自适应、多图表交互、主题切换',
    done: true,
  },
  {
    path: '/jsbridge',
    title: 'JSBridge 真实通信',
    desc: 'iOS WKWebView / Android WebView 桥接，4 种策略自动切换，环境检测，Native 事件监听',
    done: true,
  },
  {
    path: '/fund-management',
    title: '资金管理平台',
    desc: '账户管理、交易流水、付款审批、风控中心、数据驾驶舱',
    done: true,
  },
  {
    path: '/live-revenue',
    title: '直播收益结算',
    desc: '数据概览、主播收益、结算记录、提现管理',
    done: true,
  },
  {
    path: '/rps',
    title: '剪刀石头布对战',
    desc: 'WebSocket 实时匹配对战、三局两胜',
    done: true,
  },
  {
    path: '/taiwan-map',
    title: '台湾旅游导览',
    desc: 'SVG 交互式地图、县市点击、景点标记、分类筛选',
    done: true,
  },
  {
    path: '/virtual-list',
    title: '虚拟列表',
    desc: '不定高虚拟滚动：自实现 vs vue-virtual-scroller',
    done: true,
  },
  {
    path: '/lottery/css-wheel',
    title: 'CSS 转盘抽奖',
    desc: '纯 CSS conic-gradient 转盘、服务器联动',
    done: true,
  },
  {
    path: '/lottery/wheel2d',
    title: '2D 转盘抽奖',
    desc: 'Canvas 2D 转盘、服务器联动、慢响应体验优化',
    done: true,
  },
  {
    path: '/monopoly',
    title: '大富翁小游戏',
    desc: '掷骰走棋、前进后退、奖励弹窗，轻松有趣的棋盘小游戏',
    done: true,
  },
  {
    path: '/annual-report',
    title: '年度开发者报告',
    desc: '互动式年度回顾，点击下一步逐节展开你的编码故事',
    done: true,
  },
  {
    path: '/cocos-game',
    title: 'Cocos 游戏集成',
    desc: 'iframe 嵌入 Cocos Creator HTML5 游戏，postMessage 生命周期管理与通信',
    done: true,
  },
  {
    path: '/animation-player',
    title: 'SVGA & VAP 动效播放',
    desc: 'SVGA Canvas 渲染 vs VAP WebGL 渲染，动效播放能力对比展示',
    done: true,
  },
  {
    path: '/flex-layout',
    title: 'Flexbox 布局',
    desc: '弹性项目控制、排列对齐、常见布局模式，交互式学习 CSS Flexbox',
    done: true,
  },
  {
    path: '/es6-features',
    title: 'ES6+ 新特性展示',
    desc: '箭头函数、解构、Promise、Proxy、Class 等 ES2015~ES2023 特性交互演示',
    done: true,
  },
  {
    path: '/compatibility',
    title: '兼容性处理实战',
    desc: '特性检测、Polyfill 实现、优雅降级、CSS/平台/事件/网络/存储兼容，22 个场景交互模拟',
    done: true,
  },
  {
    path: '/webgl',
    title: 'WebGL 图形渲染',
    desc: '原生 WebGL API vs Three.js，着色器、3D 场景、光照材质动画效果交互展示',
    done: true,
  },
  {
    path: '/100vh-test.html',
    title: '100vh 地址栏测试',
    desc: '独立测试页：在 iOS Safari 中滚动观察 100vh 地址栏收起/展开时的布局变化',
    done: true,
    external: true,
  },
  {
    path: '/keyboard-test.html',
    title: '移动端键盘兼容测试',
    desc: 'fixed 底部栏遮挡、visualViewport、IME 组合输入、焦点滚动 — 支持模拟键盘模式，桌面也能测试',
    done: true,
    external: true,
  },
]
</script>

<template>
  <div class="container">
    <header class="header">
      <h1>前端技术实践</h1>
      <p class="subtitle">精选前端技术点，逐个击破</p>
    </header>

    <div class="grid">
      <router-link
        v-for="m in modules.filter(m => !m.external)"
        :key="m.path"
        :to="m.path"
        class="card"
      >
        <div class="card-header">
          <span class="badge" :class="{ done: m.done }">
            {{ m.done ? '✓' : '○' }}
          </span>
        </div>
        <h2>{{ m.title }}</h2>
        <p>{{ m.desc }}</p>
      </router-link>

      <a
        v-for="m in modules.filter(m => m.external)"
        :key="m.path"
        :href="baseUrl + m.path"
        class="card"
      >
        <div class="card-header">
          <span class="badge" :class="{ done: m.done }">
            {{ m.done ? '✓' : '○' }}
          </span>
        </div>
        <h2>{{ m.title }}</h2>
        <p>{{ m.desc }}</p>
      </a>

      <div v-for="n in 1" :key="'empty-' + n" class="card placeholder">
        <h2>即将上线</h2>
        <p>更多技术实践模块开发中...</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.header {
  text-align: center;
  padding: 48px 0 32px;
}

.header h1 {
  font-size: 32px;
  font-weight: 700;
}

.subtitle {
  color: var(--text-muted);
  margin-top: 8px;
  font-size: 16px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
  padding-bottom: 48px;
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 20px;
  transition: border-color 0.2s, transform 0.15s;
}

.card:hover {
  border-color: var(--primary);
  transform: translateY(-2px);
}

.card h2 {
  font-size: 18px;
  margin-bottom: 8px;
}

.card p {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1.6;
}

.card-header {
  margin-bottom: 12px;
}

.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
  background: var(--border);
  color: var(--text-muted);
}

.badge.done {
  background: var(--primary-dim);
  color: var(--primary);
}

.placeholder {
  opacity: 0.4;
  pointer-events: none;
}
</style>
