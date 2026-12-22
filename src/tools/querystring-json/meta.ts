import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'querystring-json',
  name: 'Query String ↔ JSON',
  nameEn: 'Query String to JSON',
  description: 'URL 查询字符串与 JSON 双向互转，支持嵌套对象与数组语法（user[name]、tags[]）',
  category: 'converter',
  tags: ['querystring', 'url', 'params', 'json', 'qs', 'converter'],
  keywords: ['Query String', '查询参数', 'URL参数转JSON', 'JSON转Query'],
  icon: 'Link',
}
