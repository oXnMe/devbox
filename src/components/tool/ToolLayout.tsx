import { type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Star, Copy, Check, RotateCcw, Link2, ChevronRight } from 'lucide-react'
import type { ToolMeta } from '@toolbox/types/tool'
import { CATEGORIES } from '@/registry'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { toast } from '@/lib/toast'
import { getCrossLinks, getItemHref } from '@/lib/crosslinks'

interface ToolLayoutProps {
  meta: ToolMeta
  children: ReactNode
  onReset?: () => void
  outputValue?: string
}

export function ToolLayout({ meta, children, onReset, outputValue }: ToolLayoutProps) {
  const toggleFavorite = useAppStore((s) => s.toggleFavorite)
  const favorited = useAppStore((s) => s.favorites.includes(meta.id))
  const { copy, copied } = useClipboard()

  const categoryInfo = CATEGORIES.find((c) => c.id === meta.category)
  const crossLinks = getCrossLinks('tool', meta.id)

  const handleCopy = async () => {
    if (!outputValue) return
    const ok = await copy(outputValue)
    if (ok) toast.success('已复制结果')
    else toast.error('复制失败，请手动选择文本')
  }

  return (
    <div
      className="flex flex-col flex-1 animate-fade-in"
      data-testid="tool-page"
      data-tool-id={meta.id}
    >
      {/* Breadcrumb */}
      <nav
        aria-label="面包屑"
        className="flex items-center gap-1.5 text-xs text-text-muted mb-2.5 flex-wrap"
      >
        <Link to="/tools" className="hover:text-text-primary transition-colors">
          工具
        </Link>
        {categoryInfo && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-text-muted/60" />
            <Link
              to="/tools"
              search={{ category: categoryInfo.id }}
              className="hover:text-text-primary transition-colors"
            >
              {categoryInfo.name}
            </Link>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5 text-text-muted/60" />
        <span className="text-text-secondary">{meta.name}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-5 mb-6 border-b border-border-base">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
              {meta.name}
            </h1>
            {meta.requiresApi && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono bg-bg-raised text-text-muted border border-border-base">
                API
              </span>
            )}
          </div>
          <p className="text-sm text-text-secondary mt-1">{meta.description}</p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap flex-shrink-0">
          {crossLinks.slice(0, 2).map((link) => (
            <Link
              key={`${link.kind}-${link.id}`}
              to={getItemHref(link.kind, link.id)}
              className="btn-ghost text-xs"
            >
              <Link2 className="w-3.5 h-3.5 text-accent" />
              <span>{link.label}</span>
            </Link>
          ))}

          {outputValue && (
            <button onClick={handleCopy} className="btn-ghost text-xs" title="复制输出">
              {copied ? (
                <Check className="w-3.5 h-3.5 text-accent" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? '已复制' : '复制'}</span>
            </button>
          )}

          {onReset && (
            <button onClick={onReset} className="btn-ghost text-xs" title="重置">
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">重置</span>
            </button>
          )}

          <button
            onClick={() => toggleFavorite(meta.id)}
            className={`btn-ghost text-xs ${favorited ? 'border-accent/40 text-text-primary' : ''}`}
            title={favorited ? '取消收藏' : '收藏'}
          >
            <Star className={`w-3.5 h-3.5 ${favorited ? 'fill-accent text-accent' : ''}`} />
            <span className="hidden sm:inline">{favorited ? '已收藏' : '收藏'}</span>
          </button>
        </div>
      </div>

      {/* Tool Body */}
      <div className="flex-1 min-h-0">{children}</div>
    </div>
  )
}
