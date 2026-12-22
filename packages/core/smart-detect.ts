/**
 * Smart Detection engine (DevUtils / DevToys inspired):
 * Analyzes any pasted string and recommends the best matching DevBox tools
 * with optional inline previews (0 third-party dependencies).
 */

export interface SmartSuggestion {
  toolId: string
  toolName: string
  detectedType: string
  preview?: string
  colorSwatch?: string
  confidence: number
}

function tryDecodeBase64Utf8(str: string): string | null {
  try {
    const clean = str.replace(/\s+/g, '')
    if (clean.length < 4 || clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
      return null
    }
    const bin = atob(clean)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

function tryDecodeJwtPreview(token: string): string | undefined {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return undefined
    const b64 = (s: string) => {
      const norm = s.replace(/-/g, '+').replace(/_/g, '/')
      const pad = norm.length % 4 ? norm + '='.repeat(4 - (norm.length % 4)) : norm
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(pad), (c) => c.charCodeAt(0))))
    }
    const header = b64(parts[0]) as Record<string, unknown>
    const payload = b64(parts[1]) as Record<string, unknown>
    const bits: string[] = []
    if (header.alg) bits.push(`alg=${String(header.alg)}`)
    if (payload.sub) bits.push(`sub=${String(payload.sub)}`)
    if (typeof payload.exp === 'number') {
      const d = new Date(payload.exp * 1000)
      const expired = d.getTime() < Date.now()
      bits.push(`exp=${d.toLocaleString('zh-CN')}${expired ? '（已过期）' : ''}`)
    }
    return bits.join(' · ') || '有效 3 段式 JWT'
  } catch {
    return undefined
  }
}

function countInvisibleChars(raw: string): number {
  const matches = raw.match(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u00A0]/g)
  return matches ? matches.length : 0
}

export function detectInputContent(rawInput: string): SmartSuggestion[] {
  const trimmed = rawInput.trim()
  if (!trimmed) return []

  const results: SmartSuggestion[] = []
  const push = (item: SmartSuggestion) => {
    if (!results.some((r) => r.toolId === item.toolId)) {
      results.push(item)
    }
  }

  // 1. Invisible / zero-width chars detection (runs on rawInput)
  const invisibleCount = countInvisibleChars(rawInput)
  if (invisibleCount > 0) {
    push({
      toolId: 'string-inspector',
      toolName: '字符串深度检测',
      detectedType: '含隐藏/零宽字符',
      preview: `检测到 ${invisibleCount} 个不可见/零宽字符`,
      confidence: 96,
    })
  }

  // 2. JWT
  if (/^eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(trimmed)) {
    push({
      toolId: 'jwt-decoder',
      toolName: 'JWT 解析',
      detectedType: 'JWT Token',
      preview: tryDecodeJwtPreview(trimmed),
      confidence: 99,
    })
  }

  // 3. X.509 PEM Certificate
  if (/-----BEGIN (?:TRUSTED )?CERTIFICATE-----/.test(trimmed)) {
    push({
      toolId: 'cert-decoder',
      toolName: 'X.509 证书解析',
      detectedType: 'PEM 证书',
      preview: '可解析颁发者、主体、有效期与 SAN 域名',
      confidence: 99,
    })
  }

  // 4. cURL command
  if (/^curl\s+/i.test(trimmed)) {
    push({
      toolId: 'curl-converter',
      toolName: 'cURL 转代码',
      detectedType: 'cURL 命令',
      preview: '可转为 fetch / axios / Python / Go 代码',
      confidence: 98,
    })
  }

  // 5. Unix Timestamp (10-digit seconds or 13-digit ms)
  if (/^-?\d{10}$/.test(trimmed) || /^-?\d{13}$/.test(trimmed)) {
    const num = Number(trimmed)
    const ms = trimmed.length === 13 ? num : num * 1000
    const d = new Date(ms)
    if (!Number.isNaN(d.getTime()) && d.getUTCFullYear() >= 1970 && d.getUTCFullYear() <= 2200) {
      push({
        toolId: 'timestamp',
        toolName: '时间戳转换',
        detectedType: trimmed.length === 13 ? '毫秒时间戳' : '秒级时间戳',
        preview: `${d.toLocaleString('zh-CN')} (${d.toISOString()})`,
        confidence: 95,
      })
    }
  }

  // 6. Color (HEX / RGB / HSL)
  if (
    /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed) ||
    /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*[\d.]+)?\s*\)$/i.test(trimmed) ||
    /^hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*[\d.]+)?\s*\)$/i.test(trimmed)
  ) {
    push({
      toolId: 'color-picker',
      toolName: '颜色选择器与转换',
      detectedType: '颜色值',
      preview: trimmed,
      colorSwatch: trimmed,
      confidence: 95,
    })
  }

  // 7. MAC Address
  if (
    /^(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}$/.test(trimmed) ||
    /^(?:[0-9a-fA-F]{4}\.){2}[0-9a-fA-F]{4}$/.test(trimmed)
  ) {
    push({
      toolId: 'mac-lookup',
      toolName: 'MAC 地址厂商查询',
      detectedType: 'MAC 地址',
      preview: `查询 ${trimmed.toUpperCase()} 所属厂商 (IEEE OUI)`,
      confidence: 96,
    })
  }

  // 8. IPv4 CIDR / IPv4
  if (/^(?:\d{1,3}\.){3}\d{1,3}\/(?:[0-9]|[1-2][0-9]|3[0-2])$/.test(trimmed)) {
    push({
      toolId: 'ip-subnet',
      toolName: 'IP 子网计算器',
      detectedType: 'IPv4 CIDR',
      preview: `计算 ${trimmed} 掩码、广播地址与可用主机数`,
      confidence: 95,
    })
  } else if (/^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(trimmed)) {
    push({
      toolId: 'ip-lookup',
      toolName: 'IP 归属地查询',
      detectedType: 'IPv4 地址',
      preview: `查询 ${trimmed} 归属地与 ASN`,
      confidence: 90,
    })
    push({
      toolId: 'ip-subnet',
      toolName: 'IP 子网计算器',
      detectedType: 'IPv4 进制转换',
      confidence: 80,
    })
  }

  // 9. UUID / ULID
  if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/.test(trimmed)) {
    push({
      toolId: 'uuid-generator',
      toolName: 'UUID 生成与解析',
      detectedType: 'UUID',
      preview: `UUID v${trimmed[14]}`,
      confidence: 94,
    })
  }

  // 10. Cron expression (5 whitespace-separated fields)
  if (
    /^(\*|\d+(-\d+)?(\/\d+)?|\*\/\d+)(,(\*|\d+(-\d+)?(\/\d+)?|\*\/\d+))*(\s+(\*|\d+(-\d+)?(\/\d+)?|\*\/\d+)(,(\*|\d+(-\d+)?(\/\d+)?|\*\/\d+))*){4}$/.test(
      trimmed,
    ) &&
    /[*/,-]/.test(trimmed)
  ) {
    push({
      toolId: 'cron-parser',
      toolName: 'Cron 表达式解析',
      detectedType: 'Cron 表达式',
      preview: '解析定时规则并预览接下来触发时间',
      confidence: 93,
    })
  }

  // 11. JSON Object / Array
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      const parsed = JSON.parse(trimmed)
      const summary = Array.isArray(parsed)
        ? `数组（${parsed.length} 项）`
        : `对象（${Object.keys(parsed as Record<string, unknown>).length} 个键）`
      push({
        toolId: 'json-formatter',
        toolName: 'JSON 格式化',
        detectedType: 'JSON',
        preview: summary,
        confidence: 97,
      })
      push({
        toolId: 'json-to-type',
        toolName: 'JSON 转 TypeScript',
        detectedType: 'JSON 类型生成',
        confidence: 84,
      })
      push({
        toolId: 'json-path',
        toolName: 'JSONPath 查询',
        detectedType: 'JSON 查询',
        confidence: 78,
      })
    } catch {
      // Malformed JSON still useful to open formatter for error locating
      if (trimmed.length > 6 && /"[^"]+"\s*:/.test(trimmed)) {
        push({
          toolId: 'json-formatter',
          toolName: 'JSON 格式化与校验',
          detectedType: '疑似 JSON（存在语法错误）',
          confidence: 82,
        })
      }
    }
  }

  // 12. Full URL & Query String
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    try {
      const u = new URL(trimmed)
      const paramCount = [...u.searchParams.keys()].length
      push({
        toolId: 'url-parser',
        toolName: 'URL 解析器',
        detectedType: 'URL 链接',
        preview: `${u.host}${u.pathname}${paramCount ? ` · ${paramCount} 个查询参数` : ''}`,
        confidence: 94,
      })
      if (paramCount > 0) {
        push({
          toolId: 'querystring-json',
          toolName: 'Query String ↔ JSON',
          detectedType: 'URL 查询参数',
          preview: `${paramCount} 个参数可转为 JSON`,
          confidence: 88,
        })
      }
      if (/safelinks\.protection\.outlook\.com/i.test(u.host)) {
        push({
          toolId: 'safelink-decoder',
          toolName: 'Outlook SafeLink 解码',
          detectedType: 'Outlook SafeLink',
          confidence: 99,
        })
      }
    } catch {
      // ignore invalid URL
    }
  } else if (
    /^\??[A-Za-z0-9_[\].%-]+=[^&\s]*(?:&[A-Za-z0-9_[\].%-]+=[^&\s]*)+$/.test(trimmed)
  ) {
    const pairs = trimmed.replace(/^\?/, '').split('&').length
    push({
      toolId: 'querystring-json',
      toolName: 'Query String ↔ JSON',
      detectedType: 'Query String',
      preview: `包含 ${pairs} 组键值对`,
      confidence: 92,
    })
  }

  // 13. HTML / SVG / XML
  if (/^<svg[\s>]/i.test(trimmed)) {
    push({
      toolId: 'svg-optimizer',
      toolName: 'SVG 优化压缩',
      detectedType: 'SVG 矢量代码',
      confidence: 94,
    })
    push({
      toolId: 'html-to-jsx',
      toolName: 'HTML / SVG 转 JSX',
      detectedType: 'SVG → React JSX',
      confidence: 90,
    })
  } else if (/^<\?xml[\s>]/i.test(trimmed)) {
    push({
      toolId: 'xml-formatter',
      toolName: 'XML 格式化',
      detectedType: 'XML 文档',
      confidence: 94,
    })
    push({
      toolId: 'xpath-tester',
      toolName: 'XPath 实时查询',
      detectedType: 'XML XPath 检索',
      confidence: 88,
    })
  } else if (/^<!doctype\s+html|^<(?:html|head|body|div|section|main|header|form|table|ul|p|span)\b/i.test(trimmed)) {
    push({
      toolId: 'html-formatter',
      toolName: 'HTML 格式化与压缩',
      detectedType: 'HTML 片段',
      confidence: 92,
    })
    push({
      toolId: 'html-to-jsx',
      toolName: 'HTML / SVG 转 JSX',
      detectedType: 'HTML → React JSX',
      confidence: 89,
    })
  }

  // 14. GZIP Base64 magic (`H4sI` = 1f 8b 08)
  if (/^H4sI[A-Za-z0-9+/=]{8,}$/.test(trimmed)) {
    push({
      toolId: 'gzip-compress',
      toolName: 'GZIP / Deflate 解压',
      detectedType: 'GZIP Base64 压缩数据',
      preview: '检测到 GZIP 魔数 (1F 8B 08)，可直接解压',
      confidence: 98,
    })
  }

  // 15. Base64 string (non-trivial)
  if (
    trimmed.length >= 12 &&
    trimmed.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(trimmed) &&
    /[+/=]/.test(trimmed)
  ) {
    const decoded = tryDecodeBase64Utf8(trimmed)
    if (decoded && /^[\x20-\x7E\r\n\t\u4e00-\u9fff]+$/.test(decoded)) {
      push({
        toolId: 'base64',
        toolName: 'Base64 编解码',
        detectedType: 'Base64 编码文本',
        preview: `解码预览：${decoded.slice(0, 60)}${decoded.length > 60 ? '…' : ''}`,
        confidence: 89,
      })
    }
  }

  // 16. Hex byte stream (for Protobuf / Hex Dump)
  const compactHex = trimmed.replace(/[\s:-]/g, '')
  if (
    compactHex.length >= 8 &&
    compactHex.length % 2 === 0 &&
    /^[0-9a-fA-F]+$/.test(compactHex) &&
    !/^\d+$/.test(compactHex)
  ) {
    push({
      toolId: 'protobuf-hex',
      toolName: 'Protobuf 解码 & Hex 查看',
      detectedType: '十六进制字节流',
      preview: `${compactHex.length / 2} 字节`,
      confidence: 82,
    })
    push({
      toolId: 'hex-encode',
      toolName: 'Hex 编解码',
      detectedType: 'Hex 字符串',
      confidence: 78,
    })
  }

  // 17. URL-encoded string
  if (/%[0-9a-fA-F]{2}/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    try {
      const dec = decodeURIComponent(trimmed)
      if (dec !== trimmed) {
        push({
          toolId: 'url-encode',
          toolName: 'URL 编解码',
          detectedType: 'URL 编码文本',
          preview: `解码预览：${dec.slice(0, 60)}${dec.length > 60 ? '…' : ''}`,
          confidence: 88,
        })
      }
    } catch {
      // ignore
    }
  }

  results.sort((a, b) => b.confidence - a.confidence)
  return results.slice(0, 5)
}
