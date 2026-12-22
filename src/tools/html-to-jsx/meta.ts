import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'html-to-jsx',
  name: 'HTML / SVG 转 JSX',
  nameEn: 'HTML / SVG to JSX',
  description: '将 HTML 或 SVG 片段自动转换为 React JSX（含 className、内联 style 对象与自闭合标签）',
  category: 'converter',
  tags: ['html', 'svg', 'jsx', 'react', 'tsx', 'converter'],
  keywords: ['HTML转JSX', 'SVG转React', 'React组件', 'className', 'style对象'],
  icon: 'Code2',
}
