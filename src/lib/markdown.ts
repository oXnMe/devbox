import { Marked } from 'marked'
import { markedHighlight } from 'marked-highlight'
import hljs from 'highlight.js'

const md = new Marked(
  markedHighlight({
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      if (lang && hljs.getLanguage(lang)) {
        try {
          return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
        } catch {
          return code
        }
      }
      return code
    },
  }),
)

md.setOptions({
  gfm: true,
  breaks: false,
})

/** Basic sanitizer stripping <script>, event handlers, and javascript: URIs */
function sanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*["']\s*javascript:[^"']*["']/gi, 'href="#"')
}

export function renderDocsMarkdown(source: string): string {
  if (!source.trim()) return ''
  const rawHtml = md.parse(source, { async: false })
  return sanitizeHtml(rawHtml)
}
