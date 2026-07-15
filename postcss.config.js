// Vite 自动检测此文件，无需额外配置
// 编译时自动处理所有 .css / .vue 文件中的样式

export default {
  plugins: {
    // postcss-preset-env 集成了 autoprefixer（自动加厂商前缀）
    // 并允许使用未来的 CSS 语法
    'postcss-preset-env': {
      // stage: CSS 特性的标准化阶段
      //   0 = 实验性（草案）
      //   1 = 候选人推荐
      //   2 = 候选推荐（默认，安全可用）
      //   3 = 推荐（广泛支持）
      //   4 = 已纳入标准
      stage: 2,

      // 单独启用/禁用特定特性
      features: {
        // CSS 嵌套语法（类似 Sass/SCSS）
        // .card { & > .title { color: red } }
        'nesting-rules': true,

        // 自定义媒体查询
        // @custom-media --mobile (max-width: 640px);
        // @media (--mobile) { ... }
        'custom-media-queries': true,
      },
    },
  },
}
