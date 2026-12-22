import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'string-inspector',
  name: '字符串深度检测',
  nameEn: 'String Inspector',
  description: '检测并清除零宽/隐藏字符、识别与互转 CRLF/LF/CR 换行符、逐字符查看 Unicode 码位与 UTF-8 字节',
  category: 'text',
  tags: ['string', 'unicode', 'utf8', 'invisible', 'zwsp', 'crlf', 'lf'],
  keywords: ['隐藏字符', '零宽空格', 'BOM', 'CRLF', 'Unicode', 'UTF-8', '字符排查'],
  icon: 'FileSearch',
}
