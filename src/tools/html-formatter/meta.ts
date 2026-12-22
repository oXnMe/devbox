import type { ToolMeta } from '@toolbox/types/tool'

export const meta: ToolMeta = {
  id: 'html-formatter',
  name: 'HTML 格式化与压缩',
  nameEn: 'HTML Formatter & Minifier',
  description: '使用 Prettier 美化 HTML 缩进，或安全压缩 HTML（自动保留 pre / code / script / style）',
  category: 'format',
  tags: ['html', 'format', 'beautify', 'minify', 'prettier'],
  keywords: ['HTML格式化', 'HTML美化', 'HTML压缩', 'Prettier'],
  icon: 'FileCode2',
}
