import { type ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { Search, Sun, Moon, Monitor, Menu, X } from 'lucide-react'
import { TOOLS } from '@/registry'
import { useAppStore } from '@/store/app'
import { CommandPalette } from '@/components/search/CommandPalette'
import { ToastContainer } from '@/components/common/ToastContainer'

interface AppShellProps {
  children: ReactNode
}

function BrandMark() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 flex-shrink-0" fill="none" aria-hidden="true">
      <path
        d="M12 2.75L20 7.25V16.75L12 21.25L4 16.75V7.25L12 2.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M12 12L20 7.25M12 12L4 7.25M12 12V21.25"
        stroke="var(--accent)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AppShell({ children }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const themeMode = useAppStore((s) => s.themeMode)
  const cycleThemeMode = useAppStore((s) => s.cycleThemeMode)
  const openCommandPalette = useAppStore((s) => s.openCommandPalette)
  const mobileMenuOpen = useAppStore((s) => s.mobileMenuOpen)
  const setMobileMenuOpen = useAppStore((s) => s.setMobileMenuOpen)

  const navItems = [
    { to: '/', label: '工作台', count: null, active: pathname === '/' },
    {
      to: '/tools',
      label: '工具',
      count: TOOLS.length,
      active: pathname.startsWith('/tools') || pathname.startsWith('/tool/'),
    },
    {
      to: '/reference',
      label: '速查',
      count: 212,
      active: pathname.startsWith('/reference'),
    },
    {
      to: '/linux',
      label: 'Linux',
      count: 624,
      active: pathname.startsWith('/linux'),
    },
  ]

  const themeTitle =
    themeMode === 'system'
      ? '主题：跟随系统（点击切换深色）'
      : themeMode === 'dark'
        ? '主题：深色（点击切换浅色）'
        : '主题：浅色（点击跟随系统）'

  return (
    <div className="min-h-screen flex flex-col bg-bg-base text-text-primary">
      {/* Minimal 56px Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-border-base bg-bg-base/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Brand */}
          <Link
            to="/"
            className="flex items-center gap-2 text-text-primary hover:opacity-90 transition-opacity flex-shrink-0"
          >
            <BrandMark />
            <span className="font-semibold text-[15px] tracking-tight">DevBox</span>
          </Link>

          {/* Center: Primary Navigation */}
          <nav className="hidden md:flex items-center gap-6" aria-label="主导航">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`relative h-14 inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors ${
                  item.active
                    ? 'text-text-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== null && (
                  <span className="px-1.5 py-0.5 rounded bg-bg-raised text-[11px] font-mono tabular-nums text-text-muted">
                    {item.count}
                  </span>
                )}
                {item.active && (
                  <span
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                )}
              </Link>
            ))}
          </nav>

          {/* Right: Compact Search + Theme Switch */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => openCommandPalette()}
              className="inline-flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-lg bg-bg-surface border border-border-base text-xs text-text-muted hover:text-text-primary hover:border-border-strong transition-colors"
              aria-label="打开全局搜索"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">搜索...</span>
              <span className="kbd-chip text-[10px]">⌘K</span>
            </button>

            <button
              type="button"
              onClick={cycleThemeMode}
              title={themeTitle}
              aria-label={themeTitle}
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-raised transition-colors"
            >
              {themeMode === 'system' && <Monitor className="w-4 h-4" />}
              {themeMode === 'dark' && <Moon className="w-4 h-4" />}
              {themeMode === 'light' && <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden w-8 h-8 rounded-lg inline-flex items-center justify-center text-text-secondary hover:text-text-primary hover:bg-bg-raised transition-colors"
              aria-label="切换导航菜单"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-border-base bg-bg-base px-4 py-3 flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-bg-raised text-text-primary'
                    : 'text-text-secondary hover:bg-bg-surface hover:text-text-primary'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== null && (
                  <span className="font-mono text-xs tabular-nums text-text-muted">
                    {item.count}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col">
        {children}
      </main>

      {/* Minimal Footer with MIT Attribution */}
      <footer className="border-t border-border-subtle mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-text-muted">
          <div className="flex items-center gap-2">
            <span className="font-medium text-text-secondary">DevBox</span>
            <span>·</span>
            <span>纯前端优先，部署于 Cloudflare Workers</span>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <span>MIT 开源内容致谢：</span>
            <a
              href="https://github.com/Zoroaaa/it-toolbox"
              target="_blank"
              rel="noreferrer"
              className="hover:text-text-primary transition-colors"
            >
              it-toolbox
            </a>
            <a
              href="https://github.com/jaywcjlove/reference"
              target="_blank"
              rel="noreferrer"
              className="hover:text-text-primary transition-colors"
            >
              reference
            </a>
            <a
              href="https://github.com/jaywcjlove/linux-command"
              target="_blank"
              rel="noreferrer"
              className="hover:text-text-primary transition-colors"
            >
              linux-command
            </a>
          </div>
        </div>
      </footer>

      <CommandPalette />
      <ToastContainer />
    </div>
  )
}
