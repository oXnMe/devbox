import { useMemo, useState } from 'react'
import { Link, useSearch } from '@tanstack/react-router'
import { Search, Star, X } from 'lucide-react'
import { CATEGORIES, TOOLS } from '@/registry'
import { useAppStore } from '@/store/app'

export function ToolsPage() {
  const search = useSearch({ strict: false }) as { category?: string }
  const [selectedCategory, setSelectedCategory] = useState<string>(search.category || 'all')
  const [query, setQuery] = useState('')
  const favorites = useAppStore((s) => s.favorites)
  const toggleFavorite = useAppStore((s) => s.toggleFavorite)

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const t of TOOLS) {
      counts.set(t.category, (counts.get(t.category) ?? 0) + 1)
    }
    return counts
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return TOOLS.filter((t) => {
      if (selectedCategory === 'favorites' && !favorites.includes(t.id)) return false
      if (selectedCategory !== 'all' && selectedCategory !== 'favorites' && t.category !== selectedCategory) {
        return false
      }
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.nameEn.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
        (t.keywords ?? []).some((k) => k.toLowerCase().includes(q))
      )
    })
  }, [selectedCategory, query, favorites])

  return (
    <div className="flex flex-col flex-1 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border-base mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">在线工具</h1>
          <p className="text-sm text-text-secondary mt-1">
            共 {TOOLS.length} 个开发与效率工具，绝大多数纯浏览器本地运行
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="筛选工具名称或关键词..."
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-bg-surface border border-border-base text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/70"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
              aria-label="清空搜索"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 flex-1">
        {/* Left Category Rail */}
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
              <span>全部工具</span>
              <span className="font-mono text-[11px] tabular-nums text-text-muted">{TOOLS.length}</span>
            </button>

            {favorites.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategory('favorites')}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === 'favorites'
                    ? 'bg-bg-raised text-text-primary'
                    : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Star className="w-3 h-3 text-accent fill-accent" />
                  我的收藏
                </span>
                <span className="font-mono text-[11px] tabular-nums text-text-muted">
                  {favorites.length}
                </span>
              </button>
            )}

            <div className="hidden lg:block my-1.5 border-t border-border-subtle" />

            {CATEGORIES.map((cat) => {
              const count = categoryCounts.get(cat.id) ?? 0
              if (count === 0) return null
              const active = selectedCategory === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-bg-raised text-text-primary'
                      : 'text-text-secondary hover:text-text-primary hover:bg-bg-surface'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span className="font-mono text-[11px] tabular-nums text-text-muted">{count}</span>
                </button>
              )
            })}
          </div>
        </aside>

        {/* Tool Grid */}
        <div className="flex-1 min-w-0">
          {filtered.length === 0 ? (
            <div className="surface-panel py-16 text-center text-sm text-text-muted">
              没有找到匹配的工具
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map((tool) => {
                const fav = favorites.includes(tool.id)
                return (
                  <div
                    key={tool.id}
                    className="group relative surface-panel p-4 hover:border-border-strong hover:bg-bg-raised/40 transition-colors flex flex-col justify-between gap-2.5"
                  >
                    <Link
                      to="/tools/$toolId"
                      params={{ toolId: tool.id }}
                      className="flex flex-col gap-1.5 pr-6"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-text-primary group-hover:text-accent transition-colors truncate">
                          {tool.name}
                        </span>
                        {tool.requiresApi && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-bg-raised text-text-muted border border-border-subtle">
                            API
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-secondary line-clamp-2 leading-relaxed">
                        {tool.description}
                      </p>
                    </Link>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        toggleFavorite(tool.id)
                      }}
                      className={`absolute top-3.5 right-3 p-1 rounded-md transition-opacity ${
                        fav
                          ? 'opacity-100 text-accent'
                          : 'opacity-0 group-hover:opacity-100 text-text-muted hover:text-text-primary'
                      }`}
                      title={fav ? '取消收藏' : '收藏'}
                      aria-label={fav ? '取消收藏' : '收藏'}
                    >
                      <Star className={`w-3.5 h-3.5 ${fav ? 'fill-accent' : ''}`} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
