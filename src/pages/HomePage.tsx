import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Search,
  Pin,
  ArrowUpRight,
  Wrench,
  BookOpen,
  Terminal,
  Braces,
  ShieldCheck,
  Regex,
  Clock,
  CalendarClock,
  Binary,
  Sparkles,
} from 'lucide-react'
import { TOOLS } from '@/registry'
import { getItemHref } from '@/lib/crosslinks'
import { toast } from '@/lib/toast'
import { useAppStore, type QuickItem, type SearchScope } from '@/store/app'

const SCOPE_TABS: Array<{ id: SearchScope; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'tool', label: '工具' },
  { id: 'reference', label: '速查' },
  { id: 'linux', label: 'Linux' },
]

const DEFAULT_PINNED: QuickItem[] = [
  { kind: 'tool', id: 'json-formatter', title: 'JSON 格式化' },
  { kind: 'reference', id: 'docker', title: 'Docker 速查' },
  { kind: 'linux', id: 'tar', title: 'tar 命令' },
  { kind: 'tool', id: 'jwt-decoder', title: 'JWT 解析' },
  { kind: 'tool', id: 'regex-tester', title: '正则测试' },
]

const FEATURED_TOOLS = [
  { id: 'json-formatter', name: 'JSON 格式化', tag: 'JSON', icon: Braces },
  { id: 'jwt-decoder', name: 'JWT 解析', tag: 'AUTH', icon: ShieldCheck },
  { id: 'regex-tester', name: '正则表达式测试', tag: 'REGEX', icon: Regex },
  { id: 'timestamp', name: '时间戳转换', tag: 'TIME', icon: Clock },
  { id: 'cron-parser', name: 'Cron 表达式', tag: 'CRON', icon: CalendarClock },
  { id: 'base64', name: 'Base64 编解码', tag: 'ENCODE', icon: Binary },
]

const FEATURED_REFERENCES = [
  { slug: 'docker', name: 'Docker', tag: 'CONTAINER' },
  { slug: 'git', name: 'Git', tag: 'VCS' },
  { slug: 'typescript', name: 'TypeScript', tag: 'LANG' },
  { slug: 'nginx', name: 'Nginx', tag: 'SERVER' },
  { slug: 'python', name: 'Python', tag: 'LANG' },
  { slug: 'postgres', name: 'PostgreSQL', tag: 'DB' },
]

const FEATURED_LINUX = [
  { name: 'tar', desc: '归档压缩' },
  { name: 'grep', desc: '文本搜索' },
  { name: 'rsync', desc: '增量同步' },
  { name: 'systemctl', desc: '服务管理' },
  { name: 'lsof', desc: '端口进程' },
  { name: 'chmod', desc: '权限修改' },
]

export function HomePage() {
  const [scope, setScope] = useState<SearchScope>('all')
  const [heroInput, setHeroInput] = useState('')
  const openCommandPalette = useAppStore((s) => s.openCommandPalette)
  const pinnedItems = useAppStore((s) => s.pinnedItems)
  const recentItems = useAppStore((s) => s.recentItems)

  // Merge user's pinned & recent items cleanly, falling back to curated defaults
  const quickStrip: QuickItem[] = (() => {
    const merged: QuickItem[] = []
    const seen = new Set<string>()
    for (const item of [...pinnedItems, ...recentItems]) {
      const key = `${item.kind}:${item.id}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
      if (merged.length >= 6) break
    }
    return merged.length > 0 ? merged : DEFAULT_PINNED
  })()

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    openCommandPalette({ scope, query: heroInput })
  }

  const handleSmartClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        toast.info('剪贴板为空，请先复制 JWT / 时间戳 / JSON / 颜色等文本')
        return
      }
      openCommandPalette({ scope: 'all', query: text })
    } catch {
      toast.error('无法读取剪贴板，请直接粘贴到搜索框触发智能识别')
      openCommandPalette({ scope: 'all', query: '' })
    }
  }

  return (
    <div className="flex flex-col flex-1 animate-fade-in">
      {/* Focused Hero Search Band */}
      <section className="flex flex-col items-center text-center pt-6 pb-10 sm:pt-12 sm:pb-12">
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-text-primary">
          开发者工作台
        </h1>
        <p className="mt-2.5 text-sm text-text-secondary tabular-nums">
          {TOOLS.length} 个在线工具 · 212 篇开发速查 · 624 个 Linux 命令
        </p>

        {/* Raycast-style Unified Search Box */}
        <form onSubmit={handleHeroSubmit} className="w-full max-w-xl mt-7">
          <div className="flex items-center gap-3 h-12 px-4 rounded-xl bg-bg-surface border border-border-base focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/15 transition-all">
            <Search className="w-4 h-4 text-text-muted flex-shrink-0" />
            <input
              type="text"
              value={heroInput}
              onChange={(e) => {
                setHeroInput(e.target.value)
                openCommandPalette({ scope, query: e.target.value })
              }}
              onFocus={() => {
                if (heroInput) openCommandPalette({ scope, query: heroInput })
              }}
              placeholder="搜索工具/速查/命令，或粘贴 JWT、时间戳、JSON 智能识别..."
              aria-label="搜索工具、速查表或 Linux 命令"
              className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSmartClipboard()}
              title="读取剪贴板并智能识别对应工具"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-accent hover:bg-accent/10 border border-accent/25 transition-colors flex-shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">智能识别</span>
            </button>
            <button
              type="button"
              onClick={() => openCommandPalette({ scope, query: heroInput })}
              className="kbd-chip hover:border-border-strong hover:text-text-secondary transition-colors"
            >
              ⌘K
            </button>
          </div>
        </form>

        {/* Scope Filter Pills */}
        <div
          className="mt-4 inline-flex items-center gap-1 p-1 rounded-full bg-bg-surface border border-border-base"
          role="tablist"
          aria-label="搜索范围"
        >
          {SCOPE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={scope === tab.id}
              onClick={() => setScope(tab.id)}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors ${
                scope === tab.id
                  ? 'bg-bg-raised text-text-primary shadow-sm'
                  : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Pinned & Recent Strip */}
      <section className="mb-7">
        <div className="text-xs font-medium text-text-muted mb-2.5">置顶与最近</div>
        <div className="flex items-center gap-2 flex-wrap">
          {quickStrip.map((item) => (
            <Link
              key={`${item.kind}-${item.id}`}
              to={getItemHref(item.kind, item.id)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-bg-surface border border-border-base text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-bg-raised hover:border-border-strong transition-colors"
            >
              {item.kind === 'tool' && <Pin className="w-3 h-3 text-text-muted" />}
              {item.kind === 'reference' && <BookOpen className="w-3 h-3 text-accent" />}
              {item.kind === 'linux' && <Terminal className="w-3 h-3 text-emerald-500" />}
              <span className={item.kind === 'linux' ? 'font-mono' : ''}>{item.title}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3-Column Structured Directory Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Column 1: Tools */}
        <div className="surface-panel p-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-text-muted" />
              <h2 className="text-sm font-semibold text-text-primary">常用在线工具</h2>
            </div>
            <Link
              to="/tools"
              className="text-xs text-text-muted hover:text-text-primary inline-flex items-center gap-0.5 transition-colors"
            >
              全部 {TOOLS.length}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex flex-col gap-0.5">
            {FEATURED_TOOLS.map((tool) => {
              const Icon = tool.icon
              return (
                <Link
                  key={tool.id}
                  to="/tools/$toolId"
                  params={{ toolId: tool.id }}
                  className="group flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-lg hover:bg-bg-raised transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-text-muted group-hover:text-text-primary transition-colors flex-shrink-0" />
                    <span className="text-[13px] font-medium text-text-secondary group-hover:text-text-primary truncate transition-colors">
                      {tool.name}
                    </span>
                  </div>
                  <span className="kbd-chip text-[10px] tracking-wider">{tool.tag}</span>
                </Link>
              )
            })}
          </div>
        </div>

        {/* Column 2: Reference Cheatsheets */}
        <div className="surface-panel p-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-accent" />
              <h2 className="text-sm font-semibold text-text-primary">开发速查表 (Reference)</h2>
            </div>
            <Link
              to="/reference"
              className="text-xs text-text-muted hover:text-text-primary inline-flex items-center gap-0.5 transition-colors"
            >
              全部 212
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex flex-col gap-0.5">
            {FEATURED_REFERENCES.map((ref) => (
              <Link
                key={ref.slug}
                to="/reference/$slug"
                params={{ slug: ref.slug }}
                className="group flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-lg hover:bg-bg-raised transition-colors"
              >
                <span className="text-[13px] font-medium text-text-secondary group-hover:text-text-primary truncate transition-colors">
                  {ref.name}
                </span>
                <span className="kbd-chip text-[10px] tracking-wider">{ref.tag}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Column 3: Linux Commands */}
        <div className="surface-panel p-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-text-primary">高频 Linux 命令</h2>
            </div>
            <Link
              to="/linux"
              className="text-xs text-text-muted hover:text-text-primary inline-flex items-center gap-0.5 transition-colors"
            >
              全部 624
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="flex flex-col gap-0.5">
            {FEATURED_LINUX.map((cmd) => (
              <Link
                key={cmd.name}
                to="/linux/$name"
                params={{ name: cmd.name }}
                className="group flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-lg hover:bg-bg-raised transition-colors"
              >
                <code className="font-mono text-[13px] font-medium text-text-primary group-hover:text-accent transition-colors">
                  {cmd.name}
                </code>
                <span className="text-xs text-text-muted group-hover:text-text-secondary transition-colors">
                  {cmd.desc}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
