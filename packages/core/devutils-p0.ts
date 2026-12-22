import type { Result } from './common'

/* ============================================================================
 * 1. GZIP / Deflate Compression (Native Web CompressionStream, 0 dependencies)
 * ========================================================================== */

export type CompressionAlgo = 'gzip' | 'deflate' | 'deflate-raw'
export type BinaryEncoding = 'base64' | 'hex'

function bytesToBase64(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '')
  const bin = atob(clean)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[\s:-]/g, '')
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('无效的十六进制字符串（长度必须为偶数且仅含 0-9a-f）')
  }
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  }
  return out
}

async function readStreamToBytes(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      chunks.push(value)
      total += value.length
    }
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    merged.set(c, offset)
    offset += c.length
  }
  return merged
}

export interface CompressResult {
  encoded: string
  originalBytes: number
  compressedBytes: number
  ratioPercent: number
}

export async function compressText(
  text: string,
  algo: CompressionAlgo = 'gzip',
  encoding: BinaryEncoding = 'base64',
): Promise<Result<CompressResult>> {
  if (typeof CompressionStream === 'undefined') {
    return { ok: false, error: '当前浏览器不支持原生 CompressionStream API' }
  }
  try {
    const inputBytes = new TextEncoder().encode(text)
    const cs = new CompressionStream(algo)
    const writer = cs.writable.getWriter()
    void writer.write(inputBytes).then(() => writer.close())
    const outBytes = await readStreamToBytes(cs.readable)
    const encoded = encoding === 'hex' ? bytesToHex(outBytes) : bytesToBase64(outBytes)
    const ratioPercent =
      inputBytes.length > 0
        ? Math.round(((1 - outBytes.length / inputBytes.length) * 100) * 10) / 10
        : 0
    return {
      ok: true,
      value: {
        encoded,
        originalBytes: inputBytes.length,
        compressedBytes: outBytes.length,
        ratioPercent,
      },
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '压缩失败' }
  }
}

export async function decompressText(
  encoded: string,
  algo: CompressionAlgo = 'gzip',
  encoding: BinaryEncoding = 'base64',
): Promise<Result<{ text: string; compressedBytes: number; decompressedBytes: number }>> {
  if (typeof DecompressionStream === 'undefined') {
    return { ok: false, error: '当前浏览器不支持原生 DecompressionStream API' }
  }
  try {
    const inputBytes = encoding === 'hex' ? hexToBytes(encoded) : base64ToBytes(encoded)
    const ds = new DecompressionStream(algo)
    const writer = ds.writable.getWriter()
    const writePromise = writer.write(inputBytes as BufferSource).then(() => writer.close())
    const [outBytes] = await Promise.all([readStreamToBytes(ds.readable), writePromise])
    const text = new TextDecoder().decode(outBytes)
    return {
      ok: true,
      value: {
        text,
        compressedBytes: inputBytes.length,
        decompressedBytes: outBytes.length,
      },
    }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? `解压失败：${e.message}` : '解压失败，请检查算法或输入编码',
    }
  }
}

/* ============================================================================
 * 2. List Comparer (DevToys style set operations)
 * ========================================================================== */

export interface ListCompareOptions {
  trim?: boolean
  ignoreCase?: boolean
  ignoreEmpty?: boolean
  sortResult?: boolean
}

export interface ListCompareResult {
  countA: number
  countB: number
  uniqueA: number
  uniqueB: number
  intersection: string[]
  union: string[]
  onlyA: string[]
  onlyB: string[]
  symmetricDiff: string[]
}

export function compareLists(
  rawA: string,
  rawB: string,
  opts: ListCompareOptions = {},
): ListCompareResult {
  const { trim = true, ignoreCase = false, ignoreEmpty = true, sortResult = false } = opts

  const parse = (raw: string) => {
    const lines = raw.replace(/\r\n/g, '\n').split('\n')
    const out: string[] = []
    for (const line of lines) {
      const val = trim ? line.trim() : line
      if (ignoreEmpty && val.length === 0) continue
      out.push(val)
    }
    return out
  }

  const listA = parse(rawA)
  const listB = parse(rawB)
  const norm = (s: string) => (ignoreCase ? s.toLowerCase() : s)

  const mapA = new Map<string, string>()
  for (const item of listA) {
    const k = norm(item)
    if (!mapA.has(k)) mapA.set(k, item)
  }

  const mapB = new Map<string, string>()
  for (const item of listB) {
    const k = norm(item)
    if (!mapB.has(k)) mapB.set(k, item)
  }

  const intersection: string[] = []
  const onlyA: string[] = []
  const onlyB: string[] = []
  const union: string[] = []

  for (const [k, v] of mapA) {
    union.push(v)
    if (mapB.has(k)) intersection.push(v)
    else onlyA.push(v)
  }
  for (const [k, v] of mapB) {
    if (!mapA.has(k)) {
      onlyB.push(v)
      union.push(v)
    }
  }

  const symmetricDiff = [...onlyA, ...onlyB]

  const finalize = (arr: string[]) => (sortResult ? [...arr].sort((a, b) => a.localeCompare(b)) : arr)

  return {
    countA: listA.length,
    countB: listB.length,
    uniqueA: mapA.size,
    uniqueB: mapB.size,
    intersection: finalize(intersection),
    union: finalize(union),
    onlyA: finalize(onlyA),
    onlyB: finalize(onlyB),
    symmetricDiff: finalize(symmetricDiff),
  }
}

/* ============================================================================
 * 3. HTML / SVG to JSX Converter (DevUtils style, 0 dependencies)
 * ========================================================================== */

const HTML_ATTR_MAP: Record<string, string> = {
  class: 'className',
  for: 'htmlFor',
  tabindex: 'tabIndex',
  readonly: 'readOnly',
  maxlength: 'maxLength',
  minlength: 'minLength',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  autocomplete: 'autoComplete',
  autofocus: 'autoFocus',
  autoplay: 'autoPlay',
  contenteditable: 'contentEditable',
  crossorigin: 'crossOrigin',
  spellcheck: 'spellCheck',
  novalidate: 'noValidate',
  srcset: 'srcSet',
  frameborder: 'frameBorder',
  allowfullscreen: 'allowFullScreen',
  datetime: 'dateTime',
  enctype: 'encType',
  viewbox: 'viewBox',
  preserveaspectratio: 'preserveAspectRatio',
  'xmlns:xlink': 'xmlnsXlink',
  'xlink:href': 'xlinkHref',
  'xml:space': 'xmlSpace',
}

const EVENT_ATTRS = new Set([
  'onclick',
  'onchange',
  'oninput',
  'onsubmit',
  'onfocus',
  'onblur',
  'onkeydown',
  'onkeyup',
  'onkeypress',
  'onmouseenter',
  'onmouseleave',
  'onmouseover',
  'onmouseout',
  'onload',
  'onerror',
])

const EVENT_MAP: Record<string, string> = {
  onclick: 'onClick',
  onchange: 'onChange',
  oninput: 'onInput',
  onsubmit: 'onSubmit',
  onfocus: 'onFocus',
  onblur: 'onBlur',
  onkeydown: 'onKeyDown',
  onkeyup: 'onKeyUp',
  onkeypress: 'onKeyPress',
  onmouseenter: 'onMouseEnter',
  onmouseleave: 'onMouseLeave',
  onmouseover: 'onMouseOver',
  onmouseout: 'onMouseOut',
  onload: 'onLoad',
  onerror: 'onError',
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

function cssPropToCamel(prop: string): string {
  const clean = prop.trim()
  if (clean.startsWith('--')) return `'${clean}'`
  return clean.toLowerCase().replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase())
}

function convertInlineStyle(styleValue: string): string {
  const entries: string[] = []
  for (const decl of styleValue.split(';')) {
    const idx = decl.indexOf(':')
    if (idx === -1) continue
    const prop = decl.slice(0, idx).trim()
    const val = decl.slice(idx + 1).trim()
    if (!prop || !val) continue
    const jsProp = cssPropToCamel(prop)
    const numeric = /^-?\d+(?:\.\d+)?$/.test(val)
    const jsVal = numeric ? val : `'${val.replace(/'/g, "\\'")}'`
    entries.push(`${jsProp}: ${jsVal}`)
  }
  return `{{ ${entries.join(', ')} }}`
}

function svgAttrToCamel(attr: string): string {
  const lower = attr.toLowerCase()
  if (HTML_ATTR_MAP[lower]) return HTML_ATTR_MAP[lower]
  if (EVENT_ATTRS.has(lower)) return EVENT_MAP[lower]
  if (lower.startsWith('data-') || lower.startsWith('aria-')) return lower
  if (lower.includes('-')) {
    return lower.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase())
  }
  return attr
}

export interface HtmlToJsxOptions {
  wrapComponent?: boolean
  componentName?: string
}

export function htmlToJsx(html: string, opts: HtmlToJsxOptions = {}): string {
  let out = html.replace(/\r\n/g, '\n').trim()
  if (!out) return ''

  // 1. Convert HTML comments <!-- ... --> to {/* ... */}
  out = out.replace(/<!--([\s\S]*?)-->/g, (_, body: string) => `{/*${body}*/}`)

  // 2. Transform tags and their attributes
  out = out.replace(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g, (_full, slash: string, tag: string, attrs: string, selfClose: string) => {
    if (slash) return `</${tag}>`

    let transformedAttrs = attrs
      // style="..." or style='...'
      .replace(/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (_, dq: string, sq: string) => {
        const val = dq ?? sq ?? ''
        return ` style=${convertInlineStyle(val)}`
      })
      // attribute="value" or attribute='value'
      .replace(
        /\s([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
        (m, name: string, dq: string, sq: string) => {
          if (name.toLowerCase() === 'style') return m
          const mapped = svgAttrToCamel(name)
          const quote = dq !== undefined ? '"' : "'"
          const val = dq ?? sq ?? ''
          return ` ${mapped}=${quote}${val}${quote}`
        },
      )
      // standalone boolean attributes (e.g. readonly, disabled, checked)
      .replace(/\s(readonly|autofocus|novalidate|allowfullscreen|autoplay|contenteditable)(?=[\s/>]|$)/gi, (_, name: string) => {
        return ` ${svgAttrToCamel(name)}`
      })

    const isVoid = VOID_TAGS.has(tag.toLowerCase())
    const closing = selfClose || isVoid ? ' />' : '>'
    transformedAttrs = transformedAttrs.replace(/\s+$/, '')
    return `<${tag}${transformedAttrs}${closing}`
  })

  if (opts.wrapComponent) {
    const compName = (opts.componentName || 'MyComponent').replace(/[^a-zA-Z0-9_$]/g, '') || 'MyComponent'
    const indented = out
      .split('\n')
      .map((line) => `    ${line}`)
      .join('\n')
    return `export function ${compName}() {\n  return (\n${indented}\n  )\n}\n`
  }

  return out
}

/* ============================================================================
 * 4. HTML Minifier (preserves pre/code/script/style)
 * ========================================================================== */

export function minifyHtml(html: string): string {
  const preserved: string[] = []
  let out = html.replace(/<(pre|code|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = preserved.push(match) - 1
    return `<__devbox_keep_${idx}__/>`
  })
  out = out
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return out.replace(/<__devbox_keep_(\d+)__\/>/g, (_, i: string) => preserved[Number(i)] ?? '')
}

/* ============================================================================
 * 5. String Inspector (Invisible chars, Line endings, Unicode/UTF-8, Word freq)
 * ========================================================================== */

const INVISIBLE_CHAR_NAMES: Record<number, string> = {
  0x0009: 'TAB (制表符)',
  0x000a: 'LF (换行)',
  0x000d: 'CR (回车)',
  0x00a0: 'NBSP (不间断空格)',
  0x00ad: 'SHY (软连字符)',
  0x200b: 'ZWSP (零宽空格)',
  0x200c: 'ZWNJ (零宽非连字)',
  0x200d: 'ZWJ (零宽连字)',
  0x200e: 'LRM (从左到右标记)',
  0x200f: 'RLM (从右到左标记)',
  0x2028: 'LS (行分隔符)',
  0x2029: 'PS (段分隔符)',
  0x202a: 'LRE',
  0x202b: 'RLE',
  0x202c: 'PDF',
  0x202d: 'LRO',
  0x202e: 'RLO (双向覆盖)',
  0x2060: 'WJ (词连接符)',
  0xfeff: 'BOM / ZWNBSP',
}

export interface CharInspection {
  index: number
  char: string
  codePointHex: string
  utf8Hex: string
  utf8Bytes: number
  isInvisible: boolean
  label?: string
}

export interface StringInspectionReport {
  charCount: number
  codeUnitCount: number
  utf8ByteCount: number
  lineCount: number
  wordCount: number
  lineEndings: {
    crlf: number
    lf: number
    cr: number
    style: 'LF' | 'CRLF' | 'CR' | 'MIXED' | 'NONE'
  }
  invisibleChars: CharInspection[]
  chars: CharInspection[]
  topWords: Array<{ word: string; count: number }>
}

export function inspectString(input: string, maxChars = 500): StringInspectionReport {
  const encoder = new TextEncoder()
  const allBytes = encoder.encode(input)

  const crlf = (input.match(/\r\n/g) ?? []).length
  const lf = (input.match(/(?<!\r)\n/g) ?? []).length
  const cr = (input.match(/\r(?!\n)/g) ?? []).length

  const typesPresent = [crlf > 0, lf > 0, cr > 0].filter(Boolean).length
  const style =
    typesPresent === 0
      ? 'NONE'
      : typesPresent > 1
        ? 'MIXED'
        : crlf > 0
          ? 'CRLF'
          : lf > 0
            ? 'LF'
            : 'CR'

  const chars: CharInspection[] = []
  const invisibleChars: CharInspection[] = []
  const codePoints = Array.from(input)

  for (let i = 0; i < codePoints.length; i++) {
    const ch = codePoints[i]
    const cp = ch.codePointAt(0) ?? 0
    const isSuspiciousInvisible =
      (cp in INVISIBLE_CHAR_NAMES && cp !== 0x000a && cp !== 0x000d && cp !== 0x0009) ||
      (cp < 0x20 && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) ||
      cp === 0x7f

    if (i < maxChars || isSuspiciousInvisible) {
      const b = encoder.encode(ch)
      const entry: CharInspection = {
        index: i,
        char: ch,
        codePointHex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
        utf8Hex: Array.from(b, (x) => x.toString(16).toUpperCase().padStart(2, '0')).join(' '),
        utf8Bytes: b.length,
        isInvisible: isSuspiciousInvisible,
        label: INVISIBLE_CHAR_NAMES[cp] ?? (cp < 0x20 ? `CTRL 0x${cp.toString(16).toUpperCase()}` : undefined),
      }
      if (i < maxChars) chars.push(entry)
      if (isSuspiciousInvisible) invisibleChars.push(entry)
    }
  }

  // Word frequency (ASCII words + CJK runs)
  const wordMatches = input.toLowerCase().match(/[a-z0-9_'-]+|[\u4e00-\u9fff]/g) ?? []
  const freq = new Map<string, number>()
  for (const w of wordMatches) {
    freq.set(w, (freq.get(w) ?? 0) + 1)
  }
  const topWords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 15)
    .map(([word, count]) => ({ word, count }))

  return {
    charCount: codePoints.length,
    codeUnitCount: input.length,
    utf8ByteCount: allBytes.length,
    lineCount: input.length === 0 ? 0 : input.split(/\r\n|\n|\r/).length,
    wordCount: wordMatches.length,
    lineEndings: { crlf, lf, cr, style },
    invisibleChars,
    chars,
    topWords,
  }
}

export function convertLineEndings(input: string, target: 'LF' | 'CRLF' | 'CR'): string {
  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (target === 'LF') return normalized
  if (target === 'CRLF') return normalized.replace(/\n/g, '\r\n')
  return normalized.replace(/\n/g, '\r')
}

export function stripInvisibleChars(input: string): string {
  return input.replace(/[\u00A0\u00AD\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060\uFEFF]/g, '')
}
