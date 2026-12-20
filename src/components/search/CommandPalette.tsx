import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Search, Wrench, BookOpen, Terminal, ArrowRight, X, Loader2 } from 'lucide-react'
import { TOOLS } from '@/registry'
import {
  loadLinuxIndex,
  loadReferenceIndex,
  type LinuxIndexItem,
  type ReferenceIndexItem,
} from '@/lib/docs-data'
import { getItemHref } from '@/lib/crosslinks'
import { useAppStore, type ItemKind, type SearchScope } from '@/store/app'

interface UnifiedResult {
  kind: ItemKind
  id: string
  title: string
  subtitle: string
  badge: string
  score: number
}

const SCOPES: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'tool', label: '工具' },
  { id: 'reference', label: '速查' },
  { id: 'linux', label: 'Linux' },
]

function scoreMatch(query: string, primary: string, secondary: string, extra = ''): number {
  const q = query.trim().toLowerCase()
  if (!q) return 1
  const p = primary.toLowerCase()
  const s = secondary.toLowerCase()
  const e = extra.toLowerCase()

  if (p === q) return 100
  if (p.startsWith(q)) return 85
  if (p.includes(q)) return 65
  if (e.includes(q)) return 50
  if (s.includes(q)) return 35

  const tokens = q.split(/\s+/).filter(Boolean)
  if (tokens.length > 1) {
    const combined = `${p} ${s} ${e}`
    if (tokens.every((t) => combined.includes(t))) return 45
  }
  return 0
}

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen)
  const scope = useAppStore((s) => s.commandPaletteScope)
  const query = useAppStore((s) => s.commandPaletteQuery)
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const setScope = useAppStore((s) => s.setCommandPaletteScope)
  const setQuery = useAppStore((s) => s.setCommandPaletteQuery)
  const recentItems = useAppStore((s) => s.recentItems)

  const [refItems, setRefItems] = useState<ReferenceIndexItem[]>([])
  const [linuxItems, setLinuxItems] = useState<LinuxIndexItem[]>([])
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!useAppStore.getState().commandPaletteOpen)
      } else if (e.key === 'Escape' && useAppStore.getState().commandPaletteOpen) {
        e.preventDefault()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setOpen])

  // Lazy-load Reference & Linux indexes only when palette opens
  useEffect(() => {
    if (!open) return
    requestAnimationFrame(() => inputRef.current?.focus())

    if (refItems.length > 0 && linuxItems.length > 0) return
    let active = true
    setLoadingDocs(true)
    Promise.allSettled([loadReferenceIndex(), loadLinuxIndex()]).then(([rRes, lRes]) => {
      if (!active) return
      if (rRes.status === 'fulfilled') setRefItems(rRes.value.items)
      if (lRes.status === 'fulfilled') setLinuxItems(lRes.value.items)
      setLoadingDocs(false)
    })
    return () => {
      active = false
    }
  }, [open, refItems.length, linuxItems.length])

  const results = useMemo<UnifiedResult[]>(() => {
    const q = query.trim()

    if (!q) {
      const defaults: UnifiedResult[] = []
      if (scope === 'all' && recentItems.length > 0) {
        for (const r of recentItems.slice(0, 6)) {
          defaults.push({
            kind: r.kind,
            id: r.id,
            title: r.title,
            subtitle: r.kind === 'tool' ? '最近使用的工具' : r.kind === 'reference' ? '最近查阅的速查表' : '最近查阅的命令',
            badge: r.kind === 'tool' ? 'TOOL' : r.kind === 'reference' ? 'REF' : 'CMD',
            score: 100,
          })
        }
      }
      if (scope === 'all' || scope === 'tool') {
        for (const t of TOOLS.slice(0, scope === 'tool' ? 16 : 6)) {
          if (defaults.some((d) => d.kind === 'tool' && d.id === t.id)) continue
          defaults.push({
            kind: 'tool',
            id: t.id,
            title: t.name,
            subtitle: t.description,
            badge: 'TOOL',
            score: 80,
          })
        }
      }
      if (scope === 'all' || scope === 'reference') {
        const featuredSlugs = ['docker', 'git', 'typescript', 'nginx', 'python', 'postgres', 'bash', 'regex']
        const pool =
          scope === 'reference'
            ? refItems.slice(0, 16)
            : featuredSlugs
                .map((s) => refItems.find((item) => item.slug === s))
                .filter((x): x is ReferenceIndexItem => Boolean(x))
                .slice(0, 5)
        for (const r of pool) {
          defaults.push({
            kind: 'reference',
            id: r.slug,
            title: r.title,
            subtitle: r.description,
            badge: r.category.slice(0, 8),
            score: 70,
          })
        }
      }
      if (scope === 'all' || scope === 'linux') {
        const featuredCmds = ['tar', 'grep', 'rsync', 'systemctl', 'lsof', 'chmod', 'curl', 'find', 'sed', 'awk']
        const pool =
          scope === 'linux'
            ? linuxItems.slice(0, 16)
            : featuredCmds
                .map((n) => linuxItems.find((item) => item.name === n))
                .filter((x): x is LinuxIndexItem => Boolean(x))
                .slice(0, 5)
        for (const c of pool) {
          defaults.push({
            kind: 'linux',
            id: c.name,
            title: c.name,
            subtitle: c.summary,
            badge: 'CMD',
            score: 60,
          })
        }
      }
      return defaults.slice(0, 20)
    }

    const matches: UnifiedResult[] = []

    if (scope === 'all' || scope === 'tool') {
      for (const t of TOOLS) {
        const extra = `${t.id} ${t.nameEn} ${t.tags.join(' ')} ${(t.keywords ?? []).join(' ')}`
        const score = scoreMatch(q, t.name, t.description, extra)
        if (score > 0) {
          matches.push({
            kind: 'tool',
            id: t.id,
            title: t.name,
            subtitle: t.description,
            badge: 'TOOL',
            score: score + 2,
          })
        }
      }
    }

    if (scope === 'all' || scope === 'reference') {
      for (const r of refItems) {
        const score = scoreMatch(q, r.title, r.description, `${r.slug} ${r.category}`)
        if (score > 0) {
          matches.push({
            kind: 'reference',
            id: r.slug,
            title: r.title,
            subtitle: r.description,
            badge: 'REF',
            score,
          })
        }
      }
    }

    if (scope === 'all' || scope === 'linux') {
      for (const c of linuxItems) {
        const score = scoreMatch(q, c.name, c.summary, c.syntax)
        if (score > 0) {
          matches.push({
            kind: 'linux',
            id: c.name,
            title: c.name,
            subtitle: c.summary,
            badge: 'CMD',
            score: score + (c.name.toLowerCase() === q.toLowerCase() ? 5 : 0),
          })
        }
      }
    }

    matches.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    return matches.slice(0, 30)
  }, [query, scope, refItems, linuxItems, recentItems])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, scope, open])

  const selectItem = (item: UnifiedResult) => {
    setOpen(false)
    setQuery('')
    void navigate({ to: getItemHref(item.kind, item.id) })
  }

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (results.length ? (i - 1 + results.length) % results.length : 0))
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault()
      selectItem(results[activeIndex])
    } else if (e.key === 'Tab') {
      e.preventDefault()
      const idx = SCOPES.findIndex((s) => s.id === scope)
      setScope(SCOPES[(idx + 1) % SCOPES.length].id)
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false)
      }}
      role="dialog"
      aria-modal="true"
      aria-label="全局命令搜索"
    >
      <div className="w-full max-w-2xl rounded-xl bg-bg-surface border border-border-strong shadow-2xl overflow-hidden">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-border-base">
          <Search className="w-4 h-4 text-text-muted flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="搜索 179 个工具、212 篇速查表或 624 个 Linux 命令..."
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          {loadingDocs && <Loader2 className="w-3.5 h-3.5 text-text-muted animate-spin" />}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-text-muted hover:text-text-primary p-1 rounded"
              aria-label="清空"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="kbd-chip">ESC</span>
        </div>

        {/* Scope Tabs */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border-subtle bg-bg-base/50">
          <div className="flex items-center gap-1">
            {SCOPES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setScope(s.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  scope === s.id
                    ? 'bg-bg-raised text-text-primary border border-border-base'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-text-muted hidden sm:inline">
            Tab 切换范围 · ↑↓ 选择 · Enter 打开
          </span>
        </div>

        {/* Result List */}
        <div className="max-h-[54vh] overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="py-12 text-center text-xs text-text-muted">
              未找到匹配「{query}」的工具、速查表或 Linux 命令
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIndex
              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectItem(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                    active ? 'bg-bg-raised text-text-primary' : 'text-text-secondary hover:bg-bg-raised/60'
                  }`}
                >
                  <div className="w-7 h-7 rounded-md bg-bg-base border border-border-base flex items-center justify-center flex-shrink-0">
                    {item.kind === 'tool' && <Wrench className="w-3.5 h-3.5 text-text-secondary" />}
                    {item.kind === 'reference' && <BookOpen className="w-3.5 h-3.5 text-accent" />}
                    {item.kind === 'linux' && <Terminal className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-medium truncate ${
                          item.kind === 'linux' ? 'font-mono' : ''
                        } ${active ? 'text-text-primary' : 'text-text-primary/90'}`}
                      >
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted truncate mt-0.5">{item.subtitle}</p>
                  </div>
                  <span className="kbd-chip flex-shrink-0">{item.badge}</span>
                  {active && <ArrowRight className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />}
                </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
