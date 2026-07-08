/**
 * useVirtualListData — 生成不定高模拟数据
 *
 * 生成 4 种内容类型，天然产生不同高度，用于测试虚拟滚动不定高场景
 */

import { ref } from 'vue'

export interface VirtualListItem {
  id: number
  type: 'text' | 'image' | 'card' | 'mixed'
  title: string
  content: string
  /** 预估高度（px），用于 RecycleScroller 定位，无需精确 */
  estimatedHeight: number
}

// ---- 模拟数据池 ----

const actors = ['张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十', '郑冬', '陈夏']
const verbs = ['完成了', '提交了', '审核了', '更新了', '创建了', '处理了', '关闭了']
const objects = [
  '订单 #23901',
  '工单 #18472',
  '报销申请',
  '项目方案',
  '月度报告',
  '合同审批',
  '配置变更',
  '用户反馈 #4521',
  '数据分析任务',
  '安全审计报告',
]

const shortTexts = [
  '已完成处理。',
  '等待审核中。',
  '已提交反馈。',
  '审批通过。',
  '需要重新处理。',
  '状态已更新。',
  '操作成功。',
]

const mediumTexts = [
  '该任务已于上周五完成初步处理，目前正在等待相关部门的最终审核结果，预计本周内会有反馈。',
  '根据项目计划，本阶段的开发工作已经全部完成，接下来将进入测试环节，请各团队做好准备。',
  '经过多方沟通协调，客户已同意将交付日期延后两周，这意味着我们有更多时间完善产品质量。',
  '系统检测到异常访问模式，已自动启用安全防护机制，请相关人员检查日志并确认是否存在安全风险。',
  '数据显示本季度用户活跃度较上季度提升了 23.5%，其中移动端增长尤为明显，建议加大对移动端的投入。',
  '本次版本更新修复了 15 个已知问题，优化了页面加载速度和数据查询性能，同时新增了批量导出功能。',
  '经过三轮迭代测试，核心功能的稳定性已达到预期目标，建议下周安排 UAT 验收测试。',
  '跨部门协作会议定于本周四下午 2 点召开，请各团队准备好阶段性成果汇报材料。',
]

const longTexts = [
  '经过深入分析和多方验证，我们发现导致系统性能下降的根本原因是数据库索引失效以及缓存策略不合理。建议采取以下措施：第一，重新评估并优化数据库查询语句，补充缺失的索引；第二，引入多级缓存机制，减少直接数据库访问的频率；第三，对高频访问的数据进行预热处理。同时，建议建立性能监控告警体系，及时发现并处理类似问题。',
  '项目回顾总结：本次迭代共计完成 47 个需求点，修复 23 个缺陷，代码覆盖率从 72% 提升至 89%。在开发过程中，团队采用了新的协作流程，引入了自动化测试和持续集成，显著提高了交付质量。然而也存在一些不足，包括前期需求沟通不够充分导致的返工、技术方案评审不够深入引发的架构调整等。下次迭代需要在这些方面加以改进。',
  '关于新功能的市场调研报告：我们对 500 名目标用户进行了问卷调查和深度访谈，结果显示 68% 的用户对该功能有强烈需求，23% 的用户表示有一定兴趣，仅 9% 的用户认为不需要。在功能优先级方面，用户最关注的是操作便捷性（87%）、响应速度（82%）和数据安全性（79%）。建议将核心功能分为三个阶段逐步上线，首期聚焦基础能力建设，中期优化用户体验，后期拓展高级特性。',
  '技术架构升级方案：当前系统采用单体架构，随着业务规模增长，已出现构建速度慢、部署周期长、模块耦合严重等问题。为此建议采用微服务架构逐步重构。具体方案如下：第一阶段将用户认证、支付结算、消息通知三个模块拆分为独立服务；第二阶段引入消息队列实现异步解耦；第三阶段建设统一的配置中心和监控平台。预计整个升级周期约需 4-6 个月，需要投入 8-10 名工程师。',
]

const colors = ['#e06c75', '#61afef', '#98c379', '#e5c07b', '#56b6c2', '#c678dd', '#d19a66']
const tagsPool = ['紧急', '重要', '进行中', '已完成', '待审核', '已关闭', '高优先级', '低优先级', '阻塞', '设计中']

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, n)
}

// ---- 各类型生成器 ----

const heightMap: Record<string, number> = {
  '16:9': 260,
  '4:3': 310,
  '1:1': 380,
  '3:2': 330,
  '21:9': 230,
}

function generateTextItem(id: number): VirtualListItem {
  const r = Math.random()
  const isShort = r < 0.3
  const isMedium = r < 0.7
  const content = isShort ? pick(shortTexts) : isMedium ? pick(mediumTexts) : pick(longTexts)
  return {
    id,
    type: 'text',
    title: `${pick(actors)} ${pick(verbs)} ${pick(objects)}`,
    content,
    estimatedHeight: isShort ? 56 : isMedium ? 80 : 200,
  }
}

function generateImageItem(id: number): VirtualListItem {
  const aspectRatios = ['16:9', '4:3', '1:1', '3:2', '21:9']
  const ratio = pick(aspectRatios)
  const color = pick(colors)
  const descs = [
    `${ratio} 比例示例图，用于测试虚拟滚动不定高场景下的渲染效果`,
    `占位图片 — 不同宽高比产生不同的容器高度`,
    `图片内容区域，当前比例为 ${ratio}`,
  ]
  return {
    id,
    type: 'image',
    title: `图片内容 (ID: ${id})`,
    content: JSON.stringify({ aspectRatio: ratio, color, text: pick(descs) }),
    estimatedHeight: heightMap[ratio] || 260,
  }
}

function generateCardItem(id: number): VirtualListItem {
  const tags = pickN(tagsPool, Math.floor(Math.random() * 4) + 1)
  const statuses = ['进行中', '待审核', '已完成', '已关闭']
  return {
    id,
    type: 'card',
    title: `${pick(actors)} - ${pick(objects)}`,
    content: JSON.stringify({
      tags,
      desc: pick(mediumTexts),
      assignee: pick(actors),
      date: `2026-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`,
      status: pick(statuses),
    }),
    estimatedHeight: 180,
  }
}

function generateMixedItem(id: number): VirtualListItem {
  return {
    id,
    type: 'mixed',
    title: `${pick(actors)} 的周报 (Week ${Math.floor(Math.random() * 30) + 1})`,
    content: JSON.stringify({
      summary: pick(longTexts),
      progress: Math.floor(Math.random() * 100),
      hasCharts: Math.random() > 0.5,
      items: Math.floor(Math.random() * 5) + 2,
    }),
    estimatedHeight: 250,
  }
}

// ---- Composable ----

export function useVirtualListData(defaultCount: number = 10000) {
  const items = ref<VirtualListItem[]>([])

  function generate(count: number) {
    const result: VirtualListItem[] = []
    for (let i = 1; i <= count; i++) {
      const r = Math.random()
      let item: VirtualListItem
      if (r < 0.25) {
        item = generateTextItem(i)
      } else if (r < 0.5) {
        item = generateImageItem(i)
      } else if (r < 0.75) {
        item = generateCardItem(i)
      } else {
        item = generateMixedItem(i)
      }
      result.push(item)
    }
    items.value = result
  }

  generate(defaultCount)

  return { items, generate }
}
