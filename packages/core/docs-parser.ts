/**
 * Pure parsers for jaywcjlove/reference (212 cheatsheets) and
 * jaywcjlove/linux-command (624 command manuals).
 * Used both at build time (scripts/prepare-docs-data.mjs) and tested in Vitest.
 */

export interface ReferenceCard {
  id: string
  title: string
  markdown: string
}

export interface ReferenceSection {
  id: string
  title: string
  intro: string
  cards: ReferenceCard[]
}

export interface ParsedReferenceDoc {
  slug: string
  title: string
  description: string
  category: string
  sections: ReferenceSection[]
}

export interface LinuxSection {
  id: string
  title: string
  markdown: string
}

export interface ParsedLinuxDoc {
  name: string
  summary: string
  syntax: string
  sections: LinuxSection[]
  markdown: string
}

/** Strip rehype/html comments and normalize line endings */
export function cleanUpstreamMarkdown(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/<!--\s*rehype:ignore:start\s*-->[\s\S]*?<!--\s*rehype:ignore:end\s*-->/g, '')
    .replace(/<!--\s*rehype:[\s\S]*?-->/g, '')
    .trim()
}

export function slugifyHeading(text: string, fallback: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
  return cleaned || fallback
}

/**
 * Convert Setext headings (`Title\n===` and `Section\n---`) to ATX headings
 * outside fenced code blocks, leaving horizontal rules (`----` after blank line) intact.
 */
export function normalizeSetextHeadings(md: string): string {
  const lines = md.split('\n')
  const out: string[] = []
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

const IGNORED_REF_CATEGORIES = new Set([
  '赞助支持',
  '相关链接',
  '贡献',
  'License',
  '许可协议',
  'Contributors',
])

/**
 * Extract slug -> category mapping from jaywcjlove/reference README.md
 */
export function parseReferenceReadmeCategories(readme: string): Map<string, string> {
  const normalized = normalizeSetextHeadings(cleanUpstreamMarkdown(readme))
  const lines = normalized.split('\n')
  const map = new Map<string, string>()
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
    let match: RegExpExecArray | null
    while ((match = linkRegex.exec(line)) !== null) {
      const slug = match[1]
      if (!map.has(slug)) {
        map.set(slug, currentCategory)
      }
    }
  }

  return map
}

function splitMarkdownByHeadingLevel(
  md: string,
  level: 2 | 3,
): { preamble: string; blocks: Array<{ title: string; body: string }> } {
  const prefix = '#'.repeat(level) + ' '
  const lines = md.split('\n')
  const preambleLines: string[] = []
  const blocks: Array<{ title: string; bodyLines: string[] }> = []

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

    if (!inFence && line.startsWith(prefix) && !line.startsWith('#'.repeat(level + 1))) {
      blocks.push({
        title: line.slice(prefix.length).trim(),
        bodyLines: [],
      })
      continue
    }

    if (blocks.length === 0) {
      preambleLines.push(line)
    } else {
      blocks[blocks.length - 1].bodyLines.push(line)
    }
  }

  return {
    preamble: preambleLines.join('\n').trim(),
    blocks: blocks.map((b) => ({ title: b.title, body: b.bodyLines.join('\n').trim() })),
  }
}

export function parseReferenceDoc(
  slug: string,
  rawMd: string,
  category = '其他',
): ParsedReferenceDoc {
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

  // First non-empty plain paragraph of preamble as description
  const description = preamble
    .split(/\n{2,}/)
    .map((p) => p.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`>#]/g, '').trim())
    .find((p) => p.length > 0 && !p.startsWith('!')) ?? `${title} 快速参考备忘清单`

  const usedSectionIds = new Set<string>()
  const sections: ReferenceSection[] = []

  const effectiveBlocks =
    h2Blocks.length > 0
      ? h2Blocks
      : rest
        ? [{ title: '速查内容', body: rest }]
        : []

  for (let sIdx = 0; sIdx < effectiveBlocks.length; sIdx++) {
    const sec = effectiveBlocks[sIdx]
    // Skip trailing "另见 / See Also" empty or sponsor-only sections if empty
    if (!sec.body.trim()) continue

    let secId = slugifyHeading(sec.title, `section-${sIdx + 1}`)
    if (usedSectionIds.has(secId)) secId = `${secId}-${sIdx + 1}`
    usedSectionIds.add(secId)

    const { preamble: secIntro, blocks: h3Blocks } = splitMarkdownByHeadingLevel(sec.body, 3)

    const cards: ReferenceCard[] = []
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
      cards.push({
        id: `${secId}-main`,
        title: sec.title,
        markdown: secIntro,
      })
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

export function parseLinuxCommandDoc(name: string, rawMd: string): ParsedLinuxDoc {
  const normalized = normalizeSetextHeadings(cleanUpstreamMarkdown(rawMd))
  const lines = normalized.split('\n')

  let bodyStart = 0
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) continue
    if (trimmed.startsWith('# ')) {
      bodyStart = i + 1
    }
    break
  }

  const rest = lines.slice(bodyStart).join('\n').trim()

  // Extract first paragraph before any ## / ### heading as summary
  const summaryLines: string[] = []
  let afterSummaryIdx = 0
  const restLines = rest.split('\n')
  for (let i = 0; i < restLines.length; i++) {
    const line = restLines[i]
    if (/^#{2,3}\s+/.test(line)) {
      afterSummaryIdx = i
      break
    }
    summaryLines.push(line)
    afterSummaryIdx = i + 1
  }

  const summary = summaryLines
    .join(' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim() || `${name} 命令手册`

  const bodyMd = restLines.slice(afterSummaryIdx).join('\n').trim()

  // Split by ## or ### headings cleanly
  const sections: LinuxSection[] = []
  const bodyLines = bodyMd.split('\n')
  let inFence = false
  let fenceChar = ''
  let currentTitle = ''
  let currentLines: string[] = []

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

  // Extract first fenced code block inside a "语法" section if present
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
