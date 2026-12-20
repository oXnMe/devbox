#!/usr/bin/env node
/**
 * 构建期上游文档拉取与静态分片脚本：
 * - jaywcjlove/reference (MIT): 212 篇开发速查表 → public/data/reference/
 * - jaywcjlove/linux-command (MIT): 624 篇 Linux 命令手册 → public/data/linux/
 *
 * 拉取方式：通过 GitHub tarball（~2 MB，避免 4.3 GB 全量 Git 历史）缓存到 .cache/upstream/
 * 用法：node scripts/prepare-docs-data.mjs [--force] [--refresh]
 */
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const force = process.argv.includes('--force')
const refresh = process.argv.includes('--refresh')

const SCHEMA_VERSION = 1

const cacheBase = join(root, '.cache', 'upstream')
const refCacheDir = join(cacheBase, 'reference')
const linuxCacheDir = join(cacheBase, 'linux-command')

const outBase = join(root, 'public', 'data')
const refOutDir = join(outBase, 'reference')
const linuxOutDir = join(outBase, 'linux')
const stampPath = join(outBase, '.docs-stamp.json')

const SOURCES = {
  reference: {
    url: 'https://codeload.github.com/jaywcjlove/reference/tar.gz/refs/heads/main',
    dir: refCacheDir,
    checkFile: 'README.md',
  },
  linux: {
    url: 'https://codeload.github.com/jaywcjlove/linux-command/tar.gz/refs/heads/master',
    dir: linuxCacheDir,
    checkFile: 'command/tar.md',
  },
}

// Inline lightweight parser mirrors packages/core/docs-parser.ts so Node can run directly without tsx
function cleanUpstreamMarkdown(raw) {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/<!--\s*rehype:ignore:start\s*-->[\s\S]*?<!--\s*rehype:ignore:end\s*-->/g, '')
    .replace(/<!--\s*rehype:[\s\S]*?-->/g, '')
    .trim()
}

function slugifyHeading(text, fallback) {
  const cleaned = text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
  return cleaned || fallback
}

function normalizeSetextHeadings(md) {
  const lines = md.split('\n')
  const out = []
  let inFence = false
  let fenceChar = ''

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fenceMatch = /^(\s*)(`{3,}|~{3,})/.exec(line)
    if (fenceMatch) {
      const ch = fenceMatch[2][0]
      if (!inFence) {
        inFence = true
        fenceChar = ch
      } else if (ch === fenceChar) {
        inFence = false
      }
      out.push(line)
      continue
    }

    if (!inFence && i + 1 < lines.length) {
      const next = lines[i + 1]
      const trimmed = line.trim()
      if (trimmed.length > 0 && !trimmed.startsWith('#') && !trimmed.startsWith('-') && !trimmed.startsWith('|')) {
        if (/^={3,}\s*$/.test(next)) {
          out.push(`# ${trimmed}`)
          i++
          continue
        }
        if (/^-{3,}\s*$/.test(next)) {
          out.push(`## ${trimmed}`)
          i++
          continue
        }
      }
    }
    out.push(line)
  }
  return out.join('\n')
}

const IGNORED_REF_CATEGORIES = new Set(['赞助支持', '相关链接', '贡献', 'License', '许可协议', 'Contributors'])

function parseReferenceReadmeCategories(readme) {
  const normalized = normalizeSetextHeadings(cleanUpstreamMarkdown(readme))
  const lines = normalized.split('\n')
  const map = new Map()
  const order = []
  let currentCategory = '其他'

  for (const line of lines) {
    const h2 = /^##\s+(.+)$/.exec(line)
    if (h2) {
      const rawCat = h2[1].replace(/<!--[\s\S]*?-->/g, '').trim()
      currentCategory =
        !rawCat || rawCat === '其它' || rawCat === '正在建设中...' ? '其他' : rawCat
      continue
    }
    if (IGNORED_REF_CATEGORIES.has(currentCategory)) continue
    const linkRegex = /\((?:\.\/)?docs\/([a-zA-Z0-9._-]+)\.md\)/g
    let match
    while ((match = linkRegex.exec(line)) !== null) {
      const slug = match[1]
      if (!map.has(slug)) {
        map.set(slug, currentCategory)
        order.push(slug)
      }
    }
  }
  return { map, order }
}

function splitMarkdownByHeadingLevel(md, level) {
  const prefix = '#'.repeat(level) + ' '
  const deeper = '#'.repeat(level + 1)
  const lines = md.split('\n')
  const preambleLines = []
  const blocks = []
  let inFence = false
  let fenceChar = ''

  for (const line of lines) {
    const fenceMatch = /^(\s*)(`{3,}|~{3,})/.exec(line)
    if (fenceMatch) {
      const ch = fenceMatch[2][0]
      if (!inFence) {
        inFence = true
        fenceChar = ch
      } else if (ch === fenceChar) {
        inFence = false
      }
    }
    if (!inFence && line.startsWith(prefix) && !line.startsWith(deeper)) {
      blocks.push({ title: line.slice(prefix.length).trim(), bodyLines: [] })
      continue
    }
    if (blocks.length === 0) preambleLines.push(line)
    else blocks[blocks.length - 1].bodyLines.push(line)
  }

  return {
    preamble: preambleLines.join('\n').trim(),
    blocks: blocks.map((b) => ({ title: b.title, body: b.bodyLines.join('\n').trim() })),
  }
}

function parseReferenceDoc(slug, rawMd, category = '其他') {
  const normalized = normalizeSetextHeadings(cleanUpstreamMarkdown(rawMd))
  const lines = normalized.split('\n')
  let title = slug
  let bodyStart = 0

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    if (trimmed.startsWith('# ')) {
      title = trimmed.slice(2).trim()
      bodyStart = i + 1
    }
    break
  }

  const rest = lines.slice(bodyStart).join('\n').trim()
  const { preamble, blocks: h2Blocks } = splitMarkdownByHeadingLevel(rest, 2)
  const description =
    preamble
      .split(/\n{2,}/)
      .map((p) => p.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`>#]/g, '').trim())
      .find((p) => p.length > 0 && !p.startsWith('!')) ?? `${title} 快速参考备忘清单`

  const usedSectionIds = new Set()
  const sections = []
  const effectiveBlocks = h2Blocks.length > 0 ? h2Blocks : rest ? [{ title: '速查内容', body: rest }] : []

  for (let sIdx = 0; sIdx < effectiveBlocks.length; sIdx++) {
    const sec = effectiveBlocks[sIdx]
    if (!sec.body.trim()) continue

    let secId = slugifyHeading(sec.title, `section-${sIdx + 1}`)
    if (usedSectionIds.has(secId)) secId = `${secId}-${sIdx + 1}`
    usedSectionIds.add(secId)

    const { preamble: secIntro, blocks: h3Blocks } = splitMarkdownByHeadingLevel(sec.body, 3)
    const cards = []
    if (h3Blocks.length > 0) {
      for (let cIdx = 0; cIdx < h3Blocks.length; cIdx++) {
        const card = h3Blocks[cIdx]
        if (!card.body.trim()) continue
        cards.push({
          id: `${secId}-${slugifyHeading(card.title, `card-${cIdx + 1}`)}`,
          title: card.title,
          markdown: card.body,
        })
      }
    } else if (secIntro) {
      cards.push({ id: `${secId}-main`, title: sec.title, markdown: secIntro })
    }

    if (cards.length > 0) {
      sections.push({
        id: secId,
        title: sec.title,
        intro: h3Blocks.length > 0 ? secIntro : '',
        cards,
      })
    }
  }

  return {
    slug,
    title,
    description: description.slice(0, 180),
    category,
    sections,
  }
}

function parseLinuxCommandDoc(name, rawMd) {
  const normalized = normalizeSetextHeadings(cleanUpstreamMarkdown(rawMd))
  const lines = normalized.split('\n')
  let bodyStart = 0

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    if (trimmed.startsWith('# ')) bodyStart = i + 1
    break
  }

  const rest = lines.slice(bodyStart).join('\n').trim()
  const restLines = rest.split('\n')
  const summaryLines = []
  let afterSummaryIdx = 0

  for (let i = 0; i < restLines.length; i++) {
    if (/^#{2,3}\s+/.test(restLines[i])) {
      afterSummaryIdx = i
      break
    }
    summaryLines.push(restLines[i])
    afterSummaryIdx = i + 1
  }

  const summary =
    summaryLines
      .join(' ')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || `${name} 命令手册`

  const bodyMd = restLines.slice(afterSummaryIdx).join('\n').trim()
  const sections = []
  const bodyLines = bodyMd.split('\n')
  let inFence = false
  let fenceChar = ''
  let currentTitle = ''
  let currentLines = []

  const flushSection = () => {
    const md = currentLines.join('\n').trim()
    if (!md) return
    const title = currentTitle || '说明'
    sections.push({
      id: slugifyHeading(title, `sec-${sections.length + 1}`),
      title,
      markdown: md,
    })
  }

  for (const line of bodyLines) {
    const fenceMatch = /^(\s*)(`{3,}|~{3,})/.exec(line)
    if (fenceMatch) {
      const ch = fenceMatch[2][0]
      if (!inFence) {
        inFence = true
        fenceChar = ch
      } else if (ch === fenceChar) {
        inFence = false
      }
    }
    const headingMatch = !inFence ? /^#{2,3}\s+(.+)$/.exec(line) : null
    if (headingMatch) {
      flushSection()
      currentTitle = headingMatch[1].trim()
      currentLines = []
    } else {
      currentLines.push(line)
    }
  }
  flushSection()

  let syntax = ''
  const syntaxSection = sections.find((s) => /语法|usage|synopsis/i.test(s.title))
  if (syntaxSection) {
    const codeMatch = /```[^\n]*\n([\s\S]*?)```/.exec(syntaxSection.markdown)
    if (codeMatch) {
      syntax = codeMatch[1].trim().split('\n')[0]?.trim() ?? ''
    } else {
      const inlineMatch = /`([^`]+)`/.exec(syntaxSection.markdown)
      if (inlineMatch) syntax = inlineMatch[1].trim()
    }
  }

  return {
    name,
    summary: summary.slice(0, 180),
    syntax,
    sections,
    markdown: bodyMd || rest,
  }
}

async function ensureSource(key) {
  const src = SOURCES[key]
  if (!refresh && existsSync(join(src.dir, src.checkFile))) {
    return
  }

  mkdirSync(cacheBase, { recursive: true })
  const tgzPath = join(cacheBase, `${key}.tar.gz`)
  console.log(`正在拉取上游 ${key} 归档 (${src.url})...`)

  const res = await fetch(src.url, {
    headers: { 'User-Agent': 'devbox-builder' },
    signal: AbortSignal.timeout(60_000),
  })
  if (!res.ok) {
    throw new Error(`拉取 ${key} 失败: HTTP ${res.status}`)
  }
  const buf = Buffer.from(await res.arrayBuffer())
  writeFileSync(tgzPath, buf)

  rmSync(src.dir, { recursive: true, force: true })
  mkdirSync(src.dir, { recursive: true })
  execFileSync('tar', ['-xzf', tgzPath, '--strip-components=1', '-C', src.dir])
  rmSync(tgzPath, { force: true })
}

async function main() {
  if (
    !force &&
    !refresh &&
    existsSync(stampPath) &&
    existsSync(join(refOutDir, 'index.json')) &&
    existsSync(join(linuxOutDir, 'index.json'))
  ) {
    try {
      const prev = JSON.parse(readFileSync(stampPath, 'utf8'))
      if (prev.schemaVersion === SCHEMA_VERSION) {
        console.log(
          `文档静态分片已是最新（Reference: ${prev.referenceCount} 篇 / Linux: ${prev.linuxCount} 个命令）`,
        )
        return
      }
    } catch {
      // ignore corrupted stamp
    }
  }

  const startedAt = Date.now()
  await ensureSource('reference')
  await ensureSource('linux')

  // 1. Reference (jaywcjlove/reference)
  rmSync(refOutDir, { recursive: true, force: true })
  mkdirSync(join(refOutDir, 'docs'), { recursive: true })

  const refReadme = existsSync(join(refCacheDir, 'README.md'))
    ? readFileSync(join(refCacheDir, 'README.md'), 'utf8')
    : ''
  const { map: categoryMap, order: readmeOrder } = parseReferenceReadmeCategories(refReadme)
  const orderIndex = new Map(readmeOrder.map((slug, idx) => [slug, idx]))

  const refDocsDir = join(refCacheDir, 'docs')
  const refFiles = readdirSync(refDocsDir)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => {
      const sa = a.slice(0, -3)
      const sb = b.slice(0, -3)
      const ia = orderIndex.get(sa) ?? 99999
      const ib = orderIndex.get(sb) ?? 99999
      return ia !== ib ? ia - ib : sa.localeCompare(sb)
    })

  const refItems = []
  const refCategoriesSet = new Set()

  for (const file of refFiles) {
    const slug = file.slice(0, -3)
    const raw = readFileSync(join(refDocsDir, file), 'utf8')
    const category = categoryMap.get(slug) ?? '其他'
    const parsed = parseReferenceDoc(slug, raw, category)
    if (parsed.sections.length === 0) continue

    refCategoriesSet.add(category)
    writeFileSync(join(refOutDir, 'docs', `${slug}.json`), JSON.stringify(parsed))
    refItems.push({
      slug: parsed.slug,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      sectionCount: parsed.sections.length,
    })
  }

  writeFileSync(
    join(refOutDir, 'index.json'),
    JSON.stringify({
      source: 'https://github.com/jaywcjlove/reference',
      license: 'MIT',
      total: refItems.length,
      categories: [...refCategoriesSet],
      items: refItems,
    }),
  )

  // 2. Linux Commands (jaywcjlove/linux-command)
  rmSync(linuxOutDir, { recursive: true, force: true })
  mkdirSync(join(linuxOutDir, 'docs'), { recursive: true })

  const linuxCmdDir = join(linuxCacheDir, 'command')
  const linuxFiles = readdirSync(linuxCmdDir)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b))

  const linuxItems = []
  for (const file of linuxFiles) {
    const name = file.slice(0, -3)
    const raw = readFileSync(join(linuxCmdDir, file), 'utf8')
    const parsed = parseLinuxCommandDoc(name, raw)

    writeFileSync(join(linuxOutDir, 'docs', `${name}.json`), JSON.stringify(parsed))
    const first = name[0]?.toUpperCase() ?? '#'
    const letter = /[A-Z]/.test(first) ? first : '#'
    linuxItems.push({
      name: parsed.name,
      summary: parsed.summary,
      syntax: parsed.syntax,
      letter,
    })
  }

  writeFileSync(
    join(linuxOutDir, 'index.json'),
    JSON.stringify({
      source: 'https://github.com/jaywcjlove/linux-command',
      license: 'MIT',
      total: linuxItems.length,
      items: linuxItems,
    }),
  )

  writeFileSync(
    stampPath,
    JSON.stringify(
      {
        schemaVersion: SCHEMA_VERSION,
        referenceCount: refItems.length,
        linuxCount: linuxItems.length,
        generatedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  )

  const elapsed = Date.now() - startedAt
  console.log(
    `已生成上游文档分片（${elapsed}ms）：Reference ${refItems.length} 篇（${refCategoriesSet.size} 分类）；Linux 命令 ${linuxItems.length} 篇`,
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
