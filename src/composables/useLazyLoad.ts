/**
 * useLazyLoad — 图片懒加载自定义指令
 *
 * 基于 IntersectionObserver API 实现图片懒加载。
 * 在 main.ts 中注册为全局指令：app.directive('lazy', vLazy)
 *
 * 用法：
 *   <img v-lazy="'https://example.com/image.jpg'" />
 *   <img v-lazy="{ src: 'https://example.com/image.jpg', rootMargin: '100px' }" />
 *
 * 功能：
 *   - 元素进入视口（或距视口 rootMargin 距离）时加载图片
 *   - 加载完成后设置 data-loaded="true"，添加 lazy-loaded class
 *   - 加载失败时设置 data-error="true"，添加 lazy-error class
 *   - 加载前添加 lazy-placeholder class 供骨架屏样式使用
 *   - unmounted 时自动断开 IntersectionObserver
 */

import type { Directive } from 'vue'

/** 存储元素与对应 observer 的映射，用于 unmounted 时清理 */
const elObserverMap = new WeakMap<Element, IntersectionObserver>()

export const vLazy: Directive<HTMLImageElement, string | { src: string; rootMargin?: string }> = {
  mounted(el, { value }) {
    const src = typeof value === 'string' ? value : value.src
    const rootMargin = typeof value === 'object' && value.rootMargin ? value.rootMargin : '0px'

    // 将真实 URL 存入 data-src，移除 src 阻止浏览器提前加载
    el.dataset.src = src
    el.removeAttribute('src')

    // 标记占位状态，供骨架屏样式使用
    el.classList.add('lazy-placeholder')

    // 加载完成后清理状态
    el.addEventListener(
      'load',
      () => {
        el.classList.remove('lazy-placeholder')
        el.classList.add('lazy-loaded')
        el.dataset.loaded = 'true'
      },
      { once: true },
    )

    // 加载失败时标记错误
    el.addEventListener(
      'error',
      () => {
        el.classList.remove('lazy-placeholder')
        el.classList.add('lazy-error')
        el.dataset.error = 'true'
      },
      { once: true },
    )

    // 创建 IntersectionObserver 实例，监视元素
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        const deferredSrc = el.dataset.src
        if (deferredSrc) {
          el.src = deferredSrc
          el.removeAttribute('data-src')
        }
        observer.unobserve(el)
        elObserverMap.delete(el)
      },
      { rootMargin },
    )

    elObserverMap.set(el, observer)
    observer.observe(el)
  },

  unmounted(el) {
    const observer = elObserverMap.get(el)
    if (observer) {
      observer.unobserve(el)
      elObserverMap.delete(el)
    }
  },
}
