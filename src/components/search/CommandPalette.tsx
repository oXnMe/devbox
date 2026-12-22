import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  Search,
  Wrench,
  BookOpen,
  Terminal,
  ArrowRight,
  X,
  Loader2,
  Sparkles,
  ClipboardPaste,
} from 'lucide-react'
import { detectInputContent, type SmartSuggestion } from '@core/smart-detect'
import { TOOLS } from '@/registry'
import {
  loadLinuxIndex,
  loadReferenceIndex,
  type LinuxIndexItem,
  type ReferenceIndexItem,
} from '@/lib/docs-data'
import { getItemHref } from '@/lib/crosslinks'
import { toast } from '@/lib/toast'
import { useAppStore, type ItemKind, type SearchScope } from '@/store/app'

interface UnifiedResult {
  kind: ItemKind
  id: string
  title: string
  subtitle: string
  badge: string
  score: number
  isSmart?: boolean
  colorSwatch?: string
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

  const smartSuggestions = useMemo<SmartSuggestion[]>(() => {
    if (scope !== 'all' && scope !== 'tool') return []
    if (query.trim().length < 3) return []
    return detectInputContent(query)
  }, [query, scope])

  const smartItems = useMemo<UnifiedResult[]>(() => {
    return smartSuggestions.map((s) => ({
      kind: 'tool' as const,
      id: s.toolId,
      title: s.toolName,
      subtitle: s.preview || `识别为 ${s.detectedType}`,
      badge: s.detectedType,
      score: s.confidence + 200,
      isSmart: true,
      colorSwatch: s.colorSwatch,
    }))
  }, [smartSuggestions])

  const standardResults = useMemo<UnifiedResult[]>(() => {
    const q = query.trim()

    if (!q) {
      const defaults: UnifiedResult[] = []
      if (scope === 'all' && recentItems.length > 0) {
        for (const r of recentItems.slice(0, 6)) {
          defaults.push({
            kind: r.kind,
            id: r.id,
            title: r.title,
            subtitle:
              r.kind === 'tool'
                ? '最近使用的工具'
                : r.kind === 'reference'
                  ? '最近查阅的速查表'
                  : '最近查阅的命令',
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

    const smartIds = new Set(smartSuggestions.map((s) => s.toolId))
    const matches: UnifiedResult[] = []

    if (scope === 'all' || scope === 'tool') {
      for (const t of TOOLS) {
        if (smartIds.has(t.id)) continue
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
  }, [query, scope, refItems, linuxItems, recentItems, smartSuggestions])

  const allResults = useMemo<UnifiedResult[]>(
    () => [...smartItems, ...standardResults],
    [smartItems, standardResults],
  )

  useEffect(() => {
    setActiveIndex(0)
  }, [query, scope, open])

  const selectItem = (item: UnifiedResult) => {
    if (item.isSmart && query.trim()) {
      try {
        sessionStorage.setItem('devbox:smart-input', query)
      } catch {
        // ignore storage quota errors
      }
    }
    setOpen(false)
    setQuery('')
    void navigate({ to: getItemHref(item.kind, item.id) })
  }

  const handleClipboardDetect = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        toast.info('剪贴板为空，请先复制需要识别的文本')
        return
      }
      setScope('all')
      setQuery(text)
      inputRef.current?.focus()
    } catch {
      toast.error('无法读取剪贴板，请直接粘贴 (⌘V / Ctrl+V) 到输入框')
    }
  }

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (allResults.length ? (i + 1) % allResults.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (allResults.length ? (i - 1 + allResults.length) % allResults.length : 0))
    } else if (e.key === 'Enter' && allResults[activeIndex]) {
      e.preventDefault()
      selectItem(allResults[activeIndex])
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
            placeholder={`搜索 ${TOOLS.length} 个工具、212 篇速查表或 624 个 Linux 命令，或粘贴文本智能识别...`}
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

        {/* Scope Tabs + Clipboard Smart Detect */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border-subtle bg-bg-base/50 flex-wrap">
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleClipboardDetect()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-accent hover:bg-accent/10 border border-accent/25 transition-colors"
              title="读取剪贴板并自动识别推荐工具"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>剪贴板识别</span>
            </button>
            <span className="text-[11px] text-text-muted hidden sm:inline">
              Tab 切换 · ↑↓ · Enter
            </span>
          </div>
        </div>

        {/* Result List */}
        <div className="max-h-[54vh] overflow-y-auto p-1.5">
          {allResults.length === 0 ? (
            <div className="py-12 text-center text-xs text-text-muted">
              未找到匹配「{query.slice(0, 60)}」的工具、速查表或 Linux 命令
            </div>
          ) : (
            <>
              {smartItems.length > 0 && (
                <div className="mb-1.5" data-testid="smart-detect-section">
                  <div className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-accent">
                    <Sparkles className="w-3 h-3" />
                    <span>智能识别推荐</span>
                  </div>
                  {smartItems.map((item, idx) => {
                    const active = idx === activeIndex
                    return (
                      <button
                        key={`smart-${item.id}`}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => selectItem(item)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                          active
                            ? 'bg-accent/12 text-text-primary border border-accent/30'
                            : 'text-text-secondary hover:bg-bg-raised/60 border border-transparent'
                        }`}
                      >
                        <div className="w-7 h-7 rounded-md bg-accent/15 border border-accent/30 flex items-center justify-center flex-shrink-0">
                          {item.colorSwatch ? (
                            <span
                              className="w-4 h-4 rounded-sm border border-white/20"
                              style={{ backgroundColor: item.colorSwatch }}
                            />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 text-accent" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium truncate text-text-primary">
                              {item.title}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-accent/15 text-accent flex-shrink-0">
                              {item.badge}
                            </span>
                          </div>
                          <p className="text-xs text-text-muted truncate mt-0.5 font-mono">
                            {item.subtitle}
                          </p>
                        </div>
                        {active && <ArrowRight className="w-3.5 h-3.5 text-accent flex-shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              )}

              {standardResults.length > 0 && (
                <div>
                  {smartItems.length > 0 && (
                    <div className="px-3 py-1.5 text-[11px] font-medium text-text-muted">
                      搜索匹配
                    </div>
                  )}
                  {standardResults.map((item, sIdx) => {
                    const idx = smartItems.length + sIdx
                    const active = idx === activeIndex
                    return (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => selectItem(item)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                          active
                            ? 'bg-bg-raised text-text-primary'
                            : 'text-text-secondary hover:bg-bg-raised/60'
                        }`}
                      >
                        <div className="w-7 h-7 rounded-md bg-bg-base border border-border-base flex items-center justify-center flex-shrink-0">
                          {item.kind === 'tool' && (
                            <Wrench className="w-3.5 h-3.5 text-text-secondary" />
                          )}
                          {item.kind === 'reference' && (
                            <BookOpen className="w-3.5 h-3.5 text-accent" />
                          )}
                          {item.kind === 'linux' && (
                            <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                          )}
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
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
