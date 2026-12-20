import { useEffect, useState } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import {
  ChevronRight,
  Star,
  Link2,
  Copy,
  Check,
  List,
  ExternalLink,
  Loader2,
  AlertCircle,
  ArrowLeft,
  Terminal,
} from 'lucide-react'
import type { ParsedLinuxDoc } from '@core/docs-parser'
import { loadLinuxDoc } from '@/lib/docs-data'
import { getCrossLinks, getItemHref } from '@/lib/crosslinks'
import { useAppStore } from '@/store/app'
import { useClipboard } from '@/hooks/useClipboard'
import { toast } from '@/lib/toast'
import { MarkdownBlock } from '@/components/common/MarkdownBlock'

export function LinuxDetailPage() {
  const { name } = useParams({ strict: false }) as { name?: string }
  const safeName = name ?? ''
  const [doc, setDoc] = useState<ParsedLinuxDoc | null>(null)
  const [error, setError] = useState('')
  const [activeSec, setActiveSec] = useState('')

  const togglePin = useAppStore((s) => s.togglePin)
  const pinned = useAppStore((s) =>
    s.pinnedItems.some((p) => p.kind === 'linux' && p.id === safeName),
  )
  const addRecentItem = useAppStore((s) => s.addRecentItem)
  const { copy, copied } = useClipboard()

  const crossLinks = getCrossLinks('linux', safeName)

  useEffect(() => {
    if (!safeName) return
    let active = true
    setDoc(null)
    setError('')

    loadLinuxDoc(safeName)
      .then((data) => {
        if (!active) return
        setDoc(data)
        setActiveSec(data.sections[0]?.id ?? '')
        document.title = `${data.name} 命令手册 — DevBox`
        addRecentItem({ kind: 'linux', id: data.name, title: `${data.name} 命令` })
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : '加载失败')
      })

    return () => {
      active = false
      document.title = 'DevBox — 开发者工作台'
    }
  }, [safeName, addRecentItem])

  if (error) {
    return (
      <div className="surface-panel p-12 flex flex-col items-center justify-center text-center gap-3 my-8">
        <AlertCircle className="w-6 h-6 text-rose-500" />
        <div className="text-sm font-medium text-text-primary">{error}</div>
        <Link to="/linux" className="btn-ghost text-xs mt-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          返回 Linux 命令列表
        </Link>
      </div>
    )
  }

  if (!doc) {
    return (
      <div className="flex items-center justify-center py-24 gap-2 text-xs text-text-muted">
        <Loader2 className="w-4 h-4 animate-spin" />
        加载命令手册...
      </div>
    )
  }

  const copySyntax = async () => {
    if (!doc.syntax) return
    const ok = await copy(doc.syntax)
    if (ok) toast.success('已复制语法')
  }

  return (
    <div className="flex flex-col flex-1 animate-fade-in" data-testid="linux-detail">
      {/* Breadcrumb */}
      <nav aria-label="面包屑" className="flex items-center gap-1.5 text-xs text-text-muted mb-2.5">
        <Link to="/linux" className="hover:text-text-primary transition-colors">
          Linux
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-text-muted/60" />
        <span className="font-mono text-text-secondary">{doc.name}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-6 mb-6 border-b border-border-base">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-5 h-5 text-emerald-500 flex-shrink-0" />
            <h1 className="font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
              {doc.name}
            </h1>
          </div>
          <p className="text-sm text-text-secondary mt-1.5 max-w-2xl">{doc.summary}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
          {crossLinks.map((link) => (
            <Link
              key={`${link.kind}-${link.id}`}
              to={getItemHref(link.kind, link.id)}
              className="btn-ghost text-xs"
            >
              <Link2 className="w-3.5 h-3.5 text-accent" />
              <span>{link.label}</span>
            </Link>
          ))}

          <button
            type="button"
            onClick={() => togglePin({ kind: 'linux', id: doc.name, title: `${doc.name} 命令` })}
            className={`btn-ghost text-xs ${pinned ? 'border-accent/40 text-text-primary' : ''}`}
          >
            <Star className={`w-3.5 h-3.5 ${pinned ? 'fill-accent text-accent' : ''}`} />
            <span>{pinned ? '已收藏' : '收藏'}</span>
          </button>

          <a
            href={`https://github.com/jaywcjlove/linux-command/blob/master/command/${doc.name}.md`}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost text-xs"
            title="查看上游 Markdown 原文"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Highlighted Syntax Signature Bar */}
      {doc.syntax && (
        <div className="surface-panel px-4 py-3 mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="kbd-chip text-[10px]">SYNTAX</span>
            <code className="font-mono text-xs sm:text-sm text-accent truncate">{doc.syntax}</code>
          </div>
          <button
            type="button"
            onClick={copySyntax}
            className="btn-ghost text-xs py-1 px-2.5 flex-shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>
        </div>
      )}

      {/* Structured Sections + Right TOC */}
      <div className="flex items-start gap-8">
        <div className="flex-1 min-w-0 space-y-5">
          {doc.sections.length > 0 ? (
            doc.sections.map((sec) => (
              <section
                key={sec.id}
                id={sec.id}
                className="surface-panel p-5 scroll-mt-20 min-w-0 overflow-hidden"
              >
                <h2 className="text-sm font-semibold text-text-primary pb-2.5 mb-3 border-b border-border-subtle">
                  {sec.title}
                </h2>
                <MarkdownBlock markdown={sec.markdown} />
              </section>
            ))
          ) : (
            <section className="surface-panel p-5">
              <MarkdownBlock markdown={doc.markdown} />
            </section>
          )}
        </div>

        {doc.sections.length > 1 && (
          <aside className="hidden xl:block w-52 flex-shrink-0 sticky top-20">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-primary mb-3">
              <List className="w-3.5 h-3.5 text-text-muted" />
              <span>本页目录</span>
            </div>
            <nav className="flex flex-col border-l border-border-base">
              {doc.sections.map((sec) => (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setActiveSec(sec.id)}
                  className={`-ml-px pl-3 py-1.5 text-xs border-l-2 transition-colors truncate ${
                    activeSec === sec.id
                      ? 'border-accent text-text-primary font-medium'
                      : 'border-transparent text-text-muted hover:text-text-secondary hover:border-border-strong'
                  }`}
                >
                  {sec.title}
                </a>
              ))}
            </nav>
          </aside>
        )}
      </div>
    </div>
  )
}
