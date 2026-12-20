import type { ParsedLinuxDoc, ParsedReferenceDoc } from '@core/docs-parser'

export interface ReferenceIndexItem {
  slug: string
  title: string
  description: string
  category: string
  sectionCount: number
}

export interface ReferenceIndex {
  source: string
  license: string
  total: number
  categories: string[]
  items: ReferenceIndexItem[]
}

export interface LinuxIndexItem {
  name: string
  summary: string
  syntax: string
  letter: string
}

export interface LinuxIndex {
  source: string
  license: string
  total: number
  items: LinuxIndexItem[]
}

let refIndexPromise: Promise<ReferenceIndex> | null = null
let linuxIndexPromise: Promise<LinuxIndex> | null = null
const refDocCache = new Map<string, Promise<ParsedReferenceDoc>>()
const linuxDocCache = new Map<string, Promise<ParsedLinuxDoc>>()

async function fetchJson<T>(url: string, label: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${label} 加载失败（HTTP ${res.status}）`)
  const ct = res.headers.get('content-type') ?? ''
  if (ct.includes('text/html')) {
    throw new Error(`${label} 静态数据尚未生成，请先运行 pnpm data:gen`)
  }
  return (await res.json()) as T
}

export function loadReferenceIndex(): Promise<ReferenceIndex> {
  if (!refIndexPromise) {
    refIndexPromise = fetchJson<ReferenceIndex>('/data/reference/index.json', '开发速查索引')
    refIndexPromise.catch(() => {
      refIndexPromise = null
    })
  }
  return refIndexPromise
}

export function loadReferenceDoc(slug: string): Promise<ParsedReferenceDoc> {
  const cached = refDocCache.get(slug)
  if (cached) return cached
  const p = fetchJson<ParsedReferenceDoc>(
    `/data/reference/docs/${encodeURIComponent(slug)}.json`,
    `速查表 ${slug}`,
  )
  p.catch(() => {
    refDocCache.delete(slug)
  })
  refDocCache.set(slug, p)
  return p
}

export function loadLinuxIndex(): Promise<LinuxIndex> {
  if (!linuxIndexPromise) {
    linuxIndexPromise = fetchJson<LinuxIndex>('/data/linux/index.json', 'Linux 命令索引')
    linuxIndexPromise.catch(() => {
      linuxIndexPromise = null
    })
  }
  return linuxIndexPromise
}

export function loadLinuxDoc(name: string): Promise<ParsedLinuxDoc> {
  const cached = linuxDocCache.get(name)
  if (cached) return cached
  const p = fetchJson<ParsedLinuxDoc>(
    `/data/linux/docs/${encodeURIComponent(name)}.json`,
    `Linux 命令 ${name}`,
  )
  p.catch(() => {
    linuxDocCache.delete(name)
  })
  linuxDocCache.set(name, p)
  return p
}
