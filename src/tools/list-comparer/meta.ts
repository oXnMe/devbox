import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'list-comparer',
  name: '列表集合对比',
  nameEn: 'List Comparer',
  description: '对两个文本列表执行交集、并集、差集（仅 A / 仅 B）与对称差集运算',
  category: 'text',
  tags: ['list', 'set', 'diff', 'intersection', 'union', 'compare'],
  keywords: ['列表对比', '交集', '并集', '差集', '去重', '集合运算'],
  icon: 'GitCompare',
}
