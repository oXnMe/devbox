import { useEffect, useMemo, useRef } from 'react'
import { renderDocsMarkdown } from '@/lib/markdown'
import { toast } from '@/lib/toast'

interface MarkdownBlockProps {
  markdown: string
  className?: string
}

/**
 * Renders markdown content with syntax highlighting and attaches clean 1-click copy buttons
 * to every fenced <pre> block on mount/update.
 */
export function MarkdownBlock({ markdown, className = '' }: MarkdownBlockProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const html = useMemo(() => renderDocsMarkdown(markdown), [markdown])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const pres = el.querySelectorAll('pre')
    const cleanups: Array<() => void> = []

    pres.forEach((pre) => {
      if (pre.querySelector('[data-copy-btn]')) return
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.setAttribute('data-copy-btn', 'true')
      btn.setAttribute('aria-label', '复制代码')
      btn.title = '复制代码'
      btn.className =
        'absolute top-2 right-2 px-2 py-1 rounded-md bg-bg-surface/90 border border-border-base text-[11px] font-sans text-text-muted hover:text-text-primary hover:border-border-strong opacity-0 group-hover/pre:opacity-100 focus:opacity-100 transition-opacity'
      btn.textContent = '复制'

      pre.classList.add('group/pre', 'pr-14')

      const onClick = async () => {
        const codeEl = pre.querySelector('code')
        const raw = (codeEl?.textContent ?? pre.textContent ?? '').replace(/^\$\s+/gm, '').trim()
        try {
          await navigator.clipboard.writeText(raw)
          btn.textContent = '已复制'
          toast.success('已复制代码')
          window.setTimeout(() => {
            btn.textContent = '复制'
          }, 1500)
        } catch {
          toast.error('复制失败，请手动复制')
        }
      }

      btn.addEventListener('click', onClick)
      pre.appendChild(btn)
      cleanups.push(() => {
        btn.removeEventListener('click', onClick)
        btn.remove()
      })
    })

    return () => {
      cleanups.forEach((fn) => fn())
    }
  }, [html])

  return (
    <div
      ref={containerRef}
      className={`devbox-md ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
