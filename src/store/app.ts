import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { getToolById } from '@/registry'

export type ThemeMode = 'system' | 'dark' | 'light'
export type ItemKind = 'tool' | 'reference' | 'linux'
export type SearchScope = 'all' | ItemKind

export interface QuickItem {
  kind: ItemKind
  id: string
  title: string
}

interface HistoryRecord {
  input: string
  timestamp: number
}

export const HISTORY_ENABLED = new Set([
  'json-formatter',
  'yaml-json',
  'toml-json',
  'xml-formatter',
  'css-formatter',
  'js-formatter',
  'sql-formatter',
  'base64',
  'url-encode',
  'case-converter',
  'text-counter',
  'text-diff',
  'text-transform',
  'cron-parser',
  'regex-tester',
  'json-path',
  'json-to-csv',
  'json-to-type',
  'line-sorter',
])

const LIMITS = {
  favorites: 200,
  pinnedItems: 100,
  recentItems: 24,
  historyPerTool: 10,
  historyTools: 30,
  recentTools: 20,
}

interface AppStore {
  // Legacy-compatible tool favorites & recents (consumed by 179 tools)
  favorites: string[]
  toggleFavorite: (id: string) => void
  isFavorited: (id: string) => boolean

  // Unified cross-pillar bookmarks & recents (Tools + Reference + Linux)
  pinnedItems: QuickItem[]
  togglePin: (item: QuickItem) => void
  isPinned: (kind: ItemKind, id: string) => boolean

  recentItems: QuickItem[]
  addRecentItem: (item: QuickItem) => void

  history: Record<string, HistoryRecord[]>
  addHistory: (toolId: string, input: string) => void
  getHistory: (toolId: string) => HistoryRecord[]
  removeHistory: (toolId: string, timestamp: number) => void
  clearHistory: (toolId?: string) => void

  recentTools: string[]
  addRecentTool: (id: string) => void

  // Theme (System default + Light / Dark toggle)
  themeMode: ThemeMode
  resolvedTheme: 'dark' | 'light'
  setThemeMode: (mode: ThemeMode) => void
  cycleThemeMode: () => void
  applyTheme: () => void
  getSystemTheme: () => 'dark' | 'light'

  // Global Cmd+K palette state
  commandPaletteOpen: boolean
  commandPaletteScope: SearchScope
  commandPaletteQuery: string
  openCommandPalette: (opts?: { scope?: SearchScope; query?: string }) => void
  setCommandPaletteOpen: (open: boolean) => void
  setCommandPaletteScope: (scope: SearchScope) => void
  setCommandPaletteQuery: (query: string) => void

  mobileMenuOpen: boolean
  setMobileMenuOpen: (open: boolean) => void
  toggleMobileMenu: () => void
}

const getSystemTheme = (): 'dark' | 'light' => {
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const applyThemeToDOM = (theme: 'dark' | 'light') => {
  if (typeof document === 'undefined') return
  const html = document.documentElement
  html.classList.add('theme-transitioning')
  if (theme === 'dark') {
    html.classList.add('dark')
  } else {
    html.classList.remove('dark')
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]')
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#09090B' : '#FFFFFF')
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      html.classList.remove('theme-transitioning')
    })
  })
}

function createThrottledStorage(wait = 200): StateStorage {
  let timer: ReturnType<typeof setTimeout> | null = null
  const pending = new Map<string, string>()
  const storage = typeof localStorage === 'undefined' ? null : localStorage

  const flush = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (!storage) return
    for (const [key, value] of pending) storage.setItem(key, value)
    pending.clear()
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush()
    })
  }

  return {
    getItem: (name) => storage?.getItem(name) ?? null,
    setItem: (name, value) => {
      pending.set(name, value)
      if (timer) return
      timer = setTimeout(flush, wait)
    },
    removeItem: (name) => {
      pending.delete(name)
      storage?.removeItem(name)
    },
  }
}

const isValidToolId = (id: unknown): id is string => typeof id === 'string' && Boolean(getToolById(id))

function sanitizeHistory(input: unknown): Record<string, HistoryRecord[]> {
  if (!input || typeof input !== 'object') return {}
  const result: Record<string, HistoryRecord[]> = {}
  for (const [toolId, records] of Object.entries(input as Record<string, unknown>)) {
    if (!HISTORY_ENABLED.has(toolId) || !isValidToolId(toolId) || !Array.isArray(records)) continue
    const cleaned = records
      .filter((record): record is HistoryRecord => {
        if (!record || typeof record !== 'object') return false
        const item = record as Partial<HistoryRecord>
        return typeof item.input === 'string' && typeof item.timestamp === 'number'
      })
      .slice(0, LIMITS.historyPerTool)
    if (cleaned.length) result[toolId] = cleaned
  }
  return Object.fromEntries(Object.entries(result).slice(0, LIMITS.historyTools))
}

function isValidQuickItem(x: unknown): x is QuickItem {
  if (!x || typeof x !== 'object') return false
  const item = x as Partial<QuickItem>
  return (
    (item.kind === 'tool' || item.kind === 'reference' || item.kind === 'linux') &&
    typeof item.id === 'string' &&
    item.id.length > 0 &&
    typeof item.title === 'string' &&
    item.title.length > 0
  )
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      favorites: [],
      toggleFavorite: (id) => {
        const tool = getToolById(id)
        set((s) => {
          const exists = s.favorites.includes(id)
          const favorites = exists
            ? s.favorites.filter((f) => f !== id)
            : [id, ...s.favorites].slice(0, LIMITS.favorites)
          const pinnedItems = exists
            ? s.pinnedItems.filter((p) => !(p.kind === 'tool' && p.id === id))
            : tool
              ? [
                  { kind: 'tool' as const, id, title: tool.name },
                  ...s.pinnedItems.filter((p) => !(p.kind === 'tool' && p.id === id)),
                ].slice(0, LIMITS.pinnedItems)
              : s.pinnedItems
          return { favorites, pinnedItems }
        })
      },
      isFavorited: (id) => get().favorites.includes(id),

      pinnedItems: [],
      togglePin: (item) =>
        set((s) => {
          const exists = s.pinnedItems.some((p) => p.kind === item.kind && p.id === item.id)
          const pinnedItems = exists
            ? s.pinnedItems.filter((p) => !(p.kind === item.kind && p.id === item.id))
            : [item, ...s.pinnedItems].slice(0, LIMITS.pinnedItems)
          const favorites =
            item.kind === 'tool'
              ? exists
                ? s.favorites.filter((f) => f !== item.id)
                : [item.id, ...s.favorites.filter((f) => f !== item.id)].slice(0, LIMITS.favorites)
              : s.favorites
          return { pinnedItems, favorites }
        }),
      isPinned: (kind, id) => get().pinnedItems.some((p) => p.kind === kind && p.id === id),

      recentItems: [],
      addRecentItem: (item) =>
        set((s) => {
          const head = s.recentItems[0]
          if (head && head.kind === item.kind && head.id === item.id && head.title === item.title) {
            return s
          }
          return {
            recentItems: [
              item,
              ...s.recentItems.filter((r) => !(r.kind === item.kind && r.id === item.id)),
            ].slice(0, LIMITS.recentItems),
          }
        }),

      history: {},
      addHistory: (toolId, input) => {
        if (!HISTORY_ENABLED.has(toolId) || !input.trim()) return
        set((s) => {
          const prev = s.history[toolId] ?? []
          const filtered = prev.filter((r) => r.input !== input)
          const timestamp = Math.max(Date.now(), (prev[0]?.timestamp ?? 0) + 1)
          const updated = [{ input, timestamp }, ...filtered].slice(0, LIMITS.historyPerTool)
          const history = { ...s.history, [toolId]: updated }
          const keys = Object.keys(history)
          if (keys.length > LIMITS.historyTools) {
            for (const key of keys.slice(0, keys.length - LIMITS.historyTools)) {
              delete history[key]
            }
          }
          return { history }
        })
      },
      getHistory: (toolId) => get().history[toolId] ?? [],
      removeHistory: (toolId, timestamp) =>
        set((s) => ({
          history: {
            ...s.history,
            [toolId]: (s.history[toolId] ?? []).filter((record) => record.timestamp !== timestamp),
          },
        })),
      clearHistory: (toolId) =>
        set((s) => {
          if (toolId) {
            const history = { ...s.history }
            delete history[toolId]
            return { history }
          }
          return { history: {} }
        }),

      recentTools: [],
      addRecentTool: (id) => {
        const tool = getToolById(id)
        set((s) => {
          const headItem = s.recentItems[0]
          const sameToolHead = s.recentTools[0] === id
          const sameItemHead =
            !tool || (headItem && headItem.kind === 'tool' && headItem.id === id)
          if (sameToolHead && sameItemHead) return s
          return {
            recentTools: [id, ...s.recentTools.filter((t) => t !== id)].slice(
              0,
              LIMITS.recentTools,
            ),
            recentItems: tool
              ? [
                  { kind: 'tool' as const, id, title: tool.name },
                  ...s.recentItems.filter((r) => !(r.kind === 'tool' && r.id === id)),
                ].slice(0, LIMITS.recentItems)
              : s.recentItems,
          }
        })
      },

      themeMode: 'system',
      resolvedTheme: 'dark',
      getSystemTheme,

      setThemeMode: (mode) => {
        set({ themeMode: mode })
        get().applyTheme()
      },
      cycleThemeMode: () => {
        const order: ThemeMode[] = ['system', 'dark', 'light']
        const next = order[(order.indexOf(get().themeMode) + 1) % order.length]
        get().setThemeMode(next)
      },
      applyTheme: () => {
        const { themeMode } = get()
        const resolvedTheme = themeMode === 'system' ? getSystemTheme() : themeMode
        set({ resolvedTheme })
        applyThemeToDOM(resolvedTheme)
      },

      commandPaletteOpen: false,
      commandPaletteScope: 'all',
      commandPaletteQuery: '',
      openCommandPalette: (opts) =>
        set({
          commandPaletteOpen: true,
          ...(opts?.scope ? { commandPaletteScope: opts.scope } : {}),
          ...(opts?.query !== undefined ? { commandPaletteQuery: opts.query } : {}),
        }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setCommandPaletteScope: (scope) => set({ commandPaletteScope: scope }),
      setCommandPaletteQuery: (query) => set({ commandPaletteQuery: query }),

      mobileMenuOpen: false,
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      toggleMobileMenu: () => set((s) => ({ mobileMenuOpen: !s.mobileMenuOpen })),
    }),
    {
      name: 'devbox-store',
      version: 1,
      storage: createJSONStorage(() => createThrottledStorage()),
      partialize: (s) => ({
        favorites: s.favorites,
        pinnedItems: s.pinnedItems,
        recentItems: s.recentItems,
        history: s.history,
        recentTools: s.recentTools,
        themeMode: s.themeMode,
      }),
      migrate: (persistedState) => {
        const state = (persistedState ?? {}) as Partial<AppStore>
        const favorites = Array.isArray(state.favorites)
          ? state.favorites.filter(isValidToolId).slice(0, LIMITS.favorites)
          : []
        const pinnedItems = Array.isArray(state.pinnedItems)
          ? state.pinnedItems.filter(isValidQuickItem).slice(0, LIMITS.pinnedItems)
          : []
        const recentItems = Array.isArray(state.recentItems)
          ? state.recentItems.filter(isValidQuickItem).slice(0, LIMITS.recentItems)
          : []
        const recentTools = Array.isArray(state.recentTools)
          ? state.recentTools.filter(isValidToolId).slice(0, LIMITS.recentTools)
          : []
        const themeMode =
          state.themeMode === 'dark' || state.themeMode === 'light' || state.themeMode === 'system'
            ? state.themeMode
            : 'system'
        return {
          favorites,
          pinnedItems,
          recentItems,
          recentTools,
          history: sanitizeHistory(state.history),
          themeMode,
        }
      },
    },
  ),
)

export const initThemeListener = () => {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const handleChange = () => {
    const store = useAppStore.getState()
    if (store.themeMode === 'system') store.applyTheme()
  }
  mediaQuery.addEventListener('change', handleChange)
  return () => mediaQuery.removeEventListener('change', handleChange)
}

export const initTheme = () => {
  const store = useAppStore.getState()
  store.applyTheme()
  return initThemeListener()
}
