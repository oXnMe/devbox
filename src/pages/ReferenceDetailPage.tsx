import { useEffect, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import {
  ChevronRight,
  Star,
  Link2,
  List,
  ExternalLink,
  Loader2,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react'
import type { ParsedReferenceDoc } from '@core/docs-parser'
import { loadReferenceDoc } from '@/lib/docs-data'
import { getCrossLinks, getItemHref } from '@/lib/crosslinks'
import { useAppStore } from '@/store/app'
import { MarkdownBlock } from '@/components/common/MarkdownBlock'

export function ReferenceDetailPage() {
  const { slug } = useParams({ strict: false }) as { slug?: string }
  const safeSlug = slug ?? ''
  const [doc, setDoc] = useState<ParsedReferenceDoc | null>(null)
  const [error, setError] = useState('')
  const [activeSec, setActiveSec] = useState('')
  const [showMobileToc, setShowMobileToc] = useState(false)

  const togglePin = useAppStore((s) => s.togglePin)
  const pinned = useAppStore((s) =>
    s.pinnedItems.some((p) => p.kind === 'reference' && p.id === safeSlug),
  )
  const addRecentItem = useAppStore((s) => s.addRecentItem)

  const crossLinks = getCrossLinks('reference', safeSlug)

  useEffect(() => {
    if (!safeSlug) return
    let active = true
    setDoc(null)
    setError('')

    loadReferenceDoc(safeSlug)
      .then((data) => {
        if (!active) return
        setDoc(data)
        setActiveSec(data.sections[0]?.id ?? '')
        const cleanTitle = data.title.replace(/\s*备忘清单$/, '')
        document.title = `${cleanTitle} 速查表 — DevBox`
        addRecentItem({ kind: 'reference', id: data.slug, title: `${cleanTitle} 速查` })
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : '加载失败')
      })

    return () => {
      active = false
      document.title = 'DevBox — 开发者工作台'
    }
  }, [safeSlug, addRecentItem])

  // Track active section in sticky right-hand TOC
  useEffect(() => {
    if (!doc || doc.sections.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting)
        if (visible?.target.id) setActiveSec(visible.target.id)
      },
      { rootMargin: '-80px 0px -70% 0px', threshold: 0 },
    )
    for (const sec of doc.sections) {
      const el = document.getElementById(sec.id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [doc])

  if (error) {
    return (
      <div className="surface-panel p-12 flex flex-col items-center justify-center text-center gap-3 my-8">
        <AlertCircle className="w-6 h-6 text-rose-500" />
        <div className="text-sm font-medium text-text-primary">{error}</div>
        <Link to="/reference" className="btn-ghost text-xs mt-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          返回速查目录
        </Link>
      </div>
    )
  }

  if (!doc) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-xs text-text-muted">
        <Loader2 className="w-4 h-4 animate-spin" />
        加载速查表...
      </div>
    )
  }

  const displayTitle = doc.title.replace(/\s*备忘清单$/, '')

  return (
    <div className="flex flex-col flex-1 animate-fade-in" data-testid="reference-detail">
      {/* Breadcrumb */}
      <nav
        aria-label="面包屑"
        className="flex items-center gap-1.5 text-xs text-text-muted mb-2.5 flex-wrap"
      >
        <Link to="/reference" className="hover:text-text-primary transition-colors">
          速查
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-text-muted/60" />
        <span>{doc.category}</span>
        <ChevronRight className="w-3.5 h-3.5 text-text-muted/60" />
        <span className="text-text-secondary">{displayTitle}</span>
      </nav>

      {/* Header (matches concept exactly) */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-6 mb-7 border-b border-border-base">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
            {displayTitle} 速查表
          </h1>
          <p className="text-sm text-text-secondary mt-1.5 max-w-2xl">{doc.description}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
          {crossLinks.map((link) => (
            <Link
              key={`${link.kind}-${link.id}`}
              to={getItemHref(link.kind, link.id)}
              className="btn-ghost text-xs"
            >
              <Link2 className="w-3.5 h-3.5 text-accent" />
              <span>关联工具：{link.label}</span>
            </Link>
          ))}

          <button
            type="button"
            onClick={() =>
              togglePin({ kind: 'reference', id: doc.slug, title: `${displayTitle} 速查` })
            }
            className={`btn-ghost text-xs ${pinned ? 'border-accent/40 text-text-primary' : ''}`}
          >
            <Star className={`w-3.5 h-3.5 ${pinned ? 'fill-accent text-accent' : ''}`} />
            <span>{pinned ? '已收藏' : '收藏'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMobileToc((v) => !v)}
            className="xl:hidden btn-ghost text-xs"
          >
            <List className="w-3.5 h-3.5" />
            <span>目录</span>
          </button>

          <a
            href={`https://github.com/jaywcjlove/reference/blob/main/docs/${doc.slug}.md`}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost text-xs"
            title="查看上游 Markdown 原文"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Mobile collapsible TOC */}
      {showMobileToc && (
        <div className="xl:hidden surface-panel p-3.5 mb-6">
          <div className="text-xs font-semibold text-text-primary mb-2">本页目录</div>
          <div className="flex flex-wrap gap-1.5">
            {doc.sections.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                onClick={() => {
                  setActiveSec(sec.id)
                  setShowMobileToc(false)
                }}
                className="px-2.5 py-1 rounded-md bg-bg-raised text-xs text-text-secondary hover:text-text-primary"
              >
                {sec.title}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Main 2-column Cheatsheet Cards + Sticky Right TOC Rail */}
      <div className="flex items-start gap-8">
        <div className="flex-1 min-w-0 space-y-8">
          {doc.sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-20">
              <div className="flex items-center gap-2.5 mb-3.5">
                <h2 className="text-base font-semibold tracking-tight text-text-primary">
                  {section.title}
                </h2>
                <span className="font-mono text-[11px] text-text-muted">
                  {section.cards.length} 卡片
                </span>
              </div>

              {section.intro && (
                <div className="mb-3.5">
                  <MarkdownBlock markdown={section.intro} />
                </div>
              )}

              <div
                className={`grid grid-cols-1 ${
                  section.cards.length > 1 ? 'lg:grid-cols-2' : ''
                } gap-4`}
              >
                {section.cards.map((card) => (
                  <article
                    key={card.id}
                    className="surface-panel p-4 sm:p-5 flex flex-col gap-3 min-w-0 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border-subtle">
                      <h3 className="text-sm font-semibold text-text-primary truncate">
                        {card.title}
                      </h3>
                    </div>
                    <MarkdownBlock markdown={card.markdown} />
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Sticky Right-hand TOC Rail */}
        {doc.sections.length > 1 && (
          <aside className="hidden xl:block w-52 flex-shrink-0 sticky top-20">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary mb-3">
              <List className="w-3.5 h-3.5 text-text-muted" />
              <span>本页目录</span>
            </div>
            <nav className="flex flex-col border-l border-border-base">
              {doc.sections.map((sec) => {
                const isActive = activeSec === sec.id
                return (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    onClick={() => setActiveSec(sec.id)}
                    className={`-ml-px pl-3 py-1.5 text-xs border-l-2 transition-colors truncate ${
                      isActive
                        ? 'border-accent text-text-primary font-medium'
                        : 'border-transparent text-text-muted hover:text-text-secondary hover:border-border-strong'
                    }`}
                  >
                    {sec.title}
                  </a>
                )
              })}
            </nav>
          </aside>
        )}
      </div>
    </div>
  )
}
