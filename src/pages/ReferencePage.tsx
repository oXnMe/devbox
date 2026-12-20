import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Search, X, Loader2, AlertCircle, BookOpen } from 'lucide-react'
import { loadReferenceIndex, type ReferenceIndex } from '@/lib/docs-data'

export function ReferencePage() {
  const [index, setIndex] = useState<ReferenceIndex | null>(null)
  const [error, setError] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let active = true
    document.title = '开发速查表 — DevBox'
    loadReferenceIndex()
      .then((data) => {
        if (active) setIndex(data)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : '加载失败')
      })
    return () => {
      active = false
      document.title = 'DevBox — 开发者工作台'
    }
  }, [])

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>()
    if (!index) return map
    for (const item of index.items) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1)
    }
    return map
  }, [index])

  const filtered = useMemo(() => {
    if (!index) return []
    const q = query.trim().toLowerCase()
    return index.items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      )
    })
  }, [index, selectedCategory, query])

  return (
    <div className="flex flex-col flex-1 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border-base mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            开发速查表
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            收录 {index?.total ?? 212} 篇技术栈速查清单（编程语言、容器、数据库、快捷键与工具）
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="筛选语言、框架或工具..."
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-bg-surface border border-border-base text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/70"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              aria-label="清空"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {error ? (
        <div className="surface-panel p-8 flex items-center justify-center gap-2 text-sm text-rose-400">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      ) : !index ? (
        <div className="flex items-center justify-center py-20 gap-2 text-xs text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          加载速查目录...
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-6 flex-1">
          {/* Left Category Sidebar */}
          <aside className="lg:w-52 flex-shrink-0">
            <div className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 lg:sticky lg:top-20">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-bg-raised text-text-primary'
                    : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface'
                }`}
              >
                <span>全部分类</span>
                <span className="font-mono text-[11px] tabular-nums text-text-muted">
                  {index.total}
                </span>
              </button>

              {index.categories.map((cat) => {
                const count = categoryCounts.get(cat) ?? 0
                if (count === 0) return null
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedCategory === cat
                        ? 'bg-bg-raised text-text-primary'
                        : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface'
                    }`}
                  >
                    <span className="truncate">{cat}</span>
                    <span className="font-mono text-[11px] tabular-nums text-text-muted">
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Cheatsheet Cards */}
          <div className="flex-1 min-w-0">
            {filtered.length === 0 ? (
              <div className="surface-panel py-16 text-center text-sm text-text-muted">
                没有找到匹配的速查清单
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {filtered.map((item) => (
                  <Link
                    key={item.slug}
                    to="/reference/$slug"
                    params={{ slug: item.slug }}
                    className="group surface-panel p-4 hover:border-border-strong hover:bg-bg-raised/40 transition-colors flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-text-primary group-hover:text-accent transition-colors truncate">
                          {item.title.replace(/\s*备忘清单$/, '')}
                        </span>
                        <BookOpen className="w-3.5 h-3.5 text-text-muted/60 group-hover:text-accent flex-shrink-0 transition-colors" />
                      </div>
                      <p className="text-xs text-text-secondary line-clamp-2 mt-1.5 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-text-muted pt-2 border-t border-border-subtle">
                      <span className="truncate">{item.category}</span>
                      <span className="font-mono tabular-nums">{item.sectionCount} 节</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
