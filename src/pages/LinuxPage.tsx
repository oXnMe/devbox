import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Search, X, Loader2, AlertCircle } from 'lucide-react'
import { loadLinuxIndex, type LinuxIndex } from '@/lib/docs-data'

const LETTERS = [
  'ALL',
  '#',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
]

const HOT_COMMANDS = [
  'tar',
  'grep',
  'find',
  'rsync',
  'systemctl',
  'lsof',
  'chmod',
  'curl',
  'sed',
  'awk',
  'ssh',
  'ss',
]

export function LinuxPage() {
  const [index, setIndex] = useState<LinuxIndex | null>(null)
  const [error, setError] = useState('')
  const [letter, setLetter] = useState('ALL')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let active = true
    document.title = 'Linux 命令手册 — DevBox'
    loadLinuxIndex()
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

  const filtered = useMemo(() => {
    if (!index) return []
    const q = query.trim().toLowerCase()
    return index.items.filter((item) => {
      if (!q && letter !== 'ALL' && item.letter !== letter) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.syntax.toLowerCase().includes(q)
      )
    })
  }, [index, letter, query])

  return (
    <div className="flex flex-col flex-1 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-border-base mb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            Linux 命令手册
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            收录 {index?.total ?? 624} 个常用 Linux 命令，支持命令名与中文功能实时检索
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索命令名或中文用途（如 压缩 / 端口 / 权限）..."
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

      {/* Hot Commands Quick Bar */}
      {!query && (
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          <span className="text-xs text-text-muted mr-1">高频：</span>
          {HOT_COMMANDS.map((cmd) => (
            <Link
              key={cmd}
              to="/linux/$name"
              params={{ name: cmd }}
              className="px-2.5 py-1 rounded-md bg-bg-surface border border-border-base font-mono text-xs text-text-secondary hover:text-accent hover:border-border-strong transition-colors"
            >
              {cmd}
            </Link>
          ))}
        </div>
      )}

      {/* A-Z Letter Rail */}
      {!query && (
        <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-5">
          {LETTERS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLetter(l)}
              className={`min-w-[28px] h-7 px-2 rounded-md font-mono text-xs font-medium transition-colors ${
                letter === l
                  ? 'bg-accent text-bg-base'
                  : 'text-text-muted hover:text-text-primary hover:bg-bg-raised'
              }`}
            >
              {l === 'ALL' ? '全部' : l}
            </button>
          ))}
        </div>
      )}

      {error ? (
        <div className="surface-panel p-8 flex items-center justify-center gap-2 text-sm text-rose-400">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      ) : !index ? (
        <div className="flex items-center justify-center py-20 gap-2 text-xs text-text-muted">
          <Loader2 className="w-4 h-4 animate-spin" />
          加载命令索引...
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-panel py-16 text-center text-sm text-text-muted">
          没有找到匹配的 Linux 命令
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {filtered.map((item) => (
            <Link
              key={item.name}
              to="/linux/$name"
              params={{ name: item.name }}
              className="group surface-panel px-4 py-3 hover:border-border-strong hover:bg-bg-raised/40 transition-colors flex items-baseline justify-between gap-3"
            >
              <code className="font-mono text-sm font-semibold text-text-primary group-hover:text-accent transition-colors flex-shrink-0">
                {item.name}
              </code>
              <span className="text-xs text-text-secondary truncate text-right">
                {item.summary}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
