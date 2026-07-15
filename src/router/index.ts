import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '../views/Home.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: Home,
    },
    {
      path: '/websocket',
      name: 'websocket',
      component: () => import('../views/websocket/Demo.vue'),
    },
    {
      path: '/tracker',
      name: 'tracker',
      component: () => import('../views/tracker/Demo.vue'),
    },
    {
      path: '/lottery',
      name: 'lottery',
      component: () => import('../views/lottery/Demo.vue'),
    },
    {
      path: '/lottery/treasure-box',
      name: 'treasure-box',
      component: () => import('../views/lottery/TreasureBox.vue'),
    },
    {
      path: '/api-demo',
      name: 'api-demo',
      component: () => import('../views/api-demo/Demo.vue'),
    },
    {
      path: '/jsbridge',
      name: 'jsbridge',
      component: () => import('../views/jsbridge/Demo.vue'),
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('../views/dashboard/Demo.vue'),
    },
    {
      path: '/fund-management',
      name: 'fund-management',
      component: () => import('../views/fund-management/Demo.vue'),
    },
    {
      path: '/live-revenue',
      name: 'live-revenue',
      component: () => import('../views/live-revenue/Demo.vue'),
    },
    {
      path: '/rps',
      name: 'rps',
      component: () => import('../views/rps/Demo.vue'),
    },
    {
      path: '/taiwan-map',
      name: 'taiwan-map',
      component: () => import('../views/taiwan-map/Demo.vue'),
    },
    {
      path: '/virtual-list',
      name: 'virtual-list',
      component: () => import('../views/virtual-list/Demo.vue'),
    },
    {
      path: '/lottery/css-wheel',
      name: 'css-wheel',
      component: () => import('../views/lottery/CSSWheel.vue'),
    },
    {
      path: '/lottery/wheel2d',
      name: 'wheel2d',
      component: () => import('../views/lottery/Wheel2D.vue'),
    },
    {
      path: '/monopoly',
      name: 'monopoly',
      component: () => import('../views/monopoly/Demo.vue'),
    },
    {
      path: '/annual-report',
      name: 'annual-report',
      component: () => import('../views/annual-report/Demo.vue'),
    },
    {
      path: '/cocos-game',
      name: 'cocos-game',
      component: () => import('../views/cocos-game/Demo.vue'),
    },
    {
      path: '/animation-player',
      name: 'animation-player',
      component: () => import('../views/animation-player/Demo.vue'),
    },
    {
      path: '/flex-layout',
      name: 'flex-layout',
      component: () => import('../views/flex-layout/Demo.vue'),
    },
    {
      path: '/es6-features',
      name: 'es6-features',
      component: () => import('../views/es6-features/Demo.vue'),
    },
    {
      path: '/compatibility',
      name: 'compatibility',
      component: () => import('../views/compatibility/Demo.vue'),
    },
    {
      path: '/webgl',
      name: 'webgl',
      component: () => import('../views/webgl/Demo.vue'),
    },
  ],
})

export default router
