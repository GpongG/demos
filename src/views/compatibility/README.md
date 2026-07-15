# 兼容性处理实战 Demo

## 概述

精选前端开发中常见的兼容性场景，以交互式模拟演示方式展示**特性检测、Polyfill 实现、优雅降级、CSS 兼容性、平台/设备检测、事件兼容性、网络兼容性、存储兼容性** 8 大类兼容性处理技巧。

## 交互方式

- **Tab 分类导航** — 8 个 Tab 按主题分组
- **场景卡片** — 每个卡片展示一个兼容性场景
  - **模拟演示区** — 直观展示兼容/降级效果
  - **核心代码区** — 语法高亮的兼容性处理代码
  - **检测结果栏** — 点击展开查看当前浏览器的实际检测结果

## 场景清单（22 个）

### 🔍 特性检测（4 个）
1. **图片格式检测** — WebP / AVIF 支持检测与 JPEG 降级
2. **Web API 检测** — WebGL / WebGPU / WebAssembly 可用性检测
3. **CSS 属性检测** — `CSS.supports()` 检测 Grid / Container / subgrid 等
4. **存储 API 检测** — localStorage / sessionStorage / IndexedDB / Cookie 检测

### 🛠 Polyfill 实现（3 个）
5. **Array.prototype.includes polyfill** — 手动实现 includes 算法
6. **Object.assign polyfill** — 浅拷贝 fallback 实现
7. **requestAnimationFrame polyfill** — setTimeout 降级动画

### 📉 优雅降级（3 个）
8. **WebSocket → HTTP 轮询降级** — 实时通信的降级链
9. **CSS Grid → Flexbox → Float 降级链** — 布局逐步降级
10. **IntersectionObserver → scroll 事件降级** — 懒加载降级方案

### 🎨 CSS 兼容性（3 个）
11. **@supports 特性查询** — 条件式样式应用
12. **CSS 变量降级** — var() fallback 与 JS 检测
13. **backdrop-filter 毛玻璃降级** — 毛玻璃 → 半透明降级

### 📱 平台/设备检测（3 个）
14. **UA 解析与浏览器检测** — 解析浏览器类型和版本
15. **iOS vs Android vs Desktop 适配** — 差异化 UI 适配
16. **Safari 怪癖检测** — Date / autoplay / 100vh 等特殊处理

### 🖱 事件兼容性（2 个）
17. **Pointer → Touch → Mouse 事件链** — 统一事件处理
18. **Touch 设备检测** — 多方法综合判断触摸设备

### 🌐 网络兼容性（2 个）
19. **在线/离线检测** — 离线状态管理与缓存策略
20. **连接类型检测** — Network Information API 与带宽适应

### 💾 存储兼容性（2 个）
21. **localStorage → Cookie 降级** — 隐私模式下的存储 fallback
22. **存储配额检测** — StorageManager API 配额估算

## 技术实现

- 框架: Vue 3 + TypeScript (Composition API)
- 代码高亮: 手写正则语法高亮（同 `es6-features/Demo.vue`）
- 场景数据: 声明式 `Scenario[]` 含 `detect()` 实时检测函数
- 降级模拟: 通过条件渲染、CSS 类切换展示兼容/不兼容效果

## 路由

- 路径: `/compatibility`
- 组件: `src/views/compatibility/Demo.vue`
