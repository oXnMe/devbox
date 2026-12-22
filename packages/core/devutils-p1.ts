import type { Result } from './common'

/* ============================================================================
 * 1. Protobuf Raw Wire-Format Decoder & Hex Dump (0 dependencies)
 * ========================================================================== */

export interface ProtoField {
  fieldNumber: number
  wireType: number
  wireTypeName: string
  offset: number
  byteLength: number
  value: string
  utf8?: string
  nested?: ProtoField[]
  hex?: string
}

export function parseBinaryInput(raw: string, format: 'hex' | 'base64'): Result<Uint8Array> {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, error: '请输入内容' }
  try {
    if (format === 'base64') {
      const clean = trimmed.replace(/\s+/g, '')
      const bin = atob(clean)
      const out = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
      return { ok: true, value: out }
    }
    const clean = trimmed.replace(/0x/gi, '').replace(/[\s,:-]/g, '')
    if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) {
      return { ok: false, error: '无效的十六进制数据（长度需为偶数且仅含 0-9 / a-f）' }
    }
    const out = new Uint8Array(clean.length / 2)
    for (let i = 0; i < out.length; i++) {
      out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
    }
    return { ok: true, value: out }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '二进制解析失败' }
  }
}

export function formatHexDump(bytes: Uint8Array, bytesPerLine = 16): string {
  const lines: string[] = []
  for (let offset = 0; offset < bytes.length; offset += bytesPerLine) {
    const slice = bytes.slice(offset, offset + bytesPerLine)
    const addr = offset.toString(16).padStart(8, '0')
    const hexParts: string[] = []
    let ascii = ''
    for (let i = 0; i < bytesPerLine; i++) {
      if (i < slice.length) {
        hexParts.push(slice[i].toString(16).padStart(2, '0'))
        ascii += slice[i] >= 0x20 && slice[i] <= 0x7e ? String.fromCharCode(slice[i]) : '.'
      } else {
        hexParts.push('  ')
      }
    }
    const leftHex = hexParts.slice(0, 8).join(' ')
    const rightHex = hexParts.slice(8).join(' ')
    lines.push(`${addr}  ${leftHex}  ${rightHex}  |${ascii}|`)
  }
  return lines.join('\n')
}

function readVarint(bytes: Uint8Array, pos: number): { value: bigint; next: number } | null {
  let result = 0n
  let shift = 0n
  let cur = pos
  while (cur < bytes.length && shift <= 63n) {
    const b = bytes[cur++]
    result |= BigInt(b & 0x7f) << shift
    if ((b & 0x80) === 0) return { value: result, next: cur }
    shift += 7n
  }
  return null
}

function tryUtf8Printable(bytes: Uint8Array): string | undefined {
  if (bytes.length === 0) return ''
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    // Reject strings with control chars (other than \t, \n, \r)
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i)
      if ((code >= 0 && code <= 8) || (code >= 14 && code <= 31) || code === 127) {
        return undefined
      }
    }
    return text
  } catch {
    return undefined
  }
}

function decodeProtoBuffer(bytes: Uint8Array, depth = 0): ProtoField[] | null {
  if (depth > 8) return null
  const fields: ProtoField[] = []
  let pos = 0

  while (pos < bytes.length) {
    const startOffset = pos
    const tagRes = readVarint(bytes, pos)
    if (!tagRes) return null
    const tag = tagRes.value
    pos = tagRes.next

    const fieldNumber = Number(tag >> 3n)
    const wireType = Number(tag & 7n)
    if (fieldNumber <= 0 || fieldNumber > 536870911) return null

    if (wireType === 0) {
      const valRes = readVarint(bytes, pos)
      if (!valRes) return null
      pos = valRes.next
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: 'Varint',
        offset: startOffset,
        byteLength: pos - startOffset,
        value: valRes.value.toString(),
      })
    } else if (wireType === 1) {
      if (pos + 8 > bytes.length) return null
      const view = new DataView(bytes.buffer, bytes.byteOffset + pos, 8)
      const u64 = view.getBigUint64(0, true)
      const f64 = view.getFloat64(0, true)
      pos += 8
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: '64-bit',
        offset: startOffset,
        byteLength: pos - startOffset,
        value: `uint64=${u64.toString()} / double=${Number.isFinite(f64) ? f64 : 'NaN'}`,
      })
    } else if (wireType === 2) {
      const lenRes = readVarint(bytes, pos)
      if (!lenRes) return null
      const len = Number(lenRes.value)
      pos = lenRes.next
      if (len < 0 || pos + len > bytes.length) return null
      const slice = bytes.slice(pos, pos + len)
      pos += len

      const hex = Array.from(slice, (b) => b.toString(16).padStart(2, '0')).join(' ')
      const utf8 = tryUtf8Printable(slice)
      const nested = slice.length >= 2 ? decodeProtoBuffer(slice, depth + 1) : null

      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: 'Length-delimited',
        offset: startOffset,
        byteLength: pos - startOffset,
        value: utf8 !== undefined ? `"${utf8}"` : `${slice.length} bytes`,
        utf8,
        nested: nested && nested.length > 0 ? nested : undefined,
        hex,
      })
    } else if (wireType === 5) {
      if (pos + 4 > bytes.length) return null
      const view = new DataView(bytes.buffer, bytes.byteOffset + pos, 4)
      const u32 = view.getUint32(0, true)
      const f32 = view.getFloat32(0, true)
      pos += 4
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: '32-bit',
        offset: startOffset,
        byteLength: pos - startOffset,
        value: `uint32=${u32} / float=${Number.isFinite(f32) ? Number(f32.toPrecision(6)) : 'NaN'}`,
      })
    } else {
      return null
    }
  }

  return fields
}

export function decodeProtobufRaw(bytes: Uint8Array): Result<ProtoField[]> {
  if (bytes.length === 0) return { ok: false, error: '字节流为空' }
  const fields = decodeProtoBuffer(bytes, 0)
  if (!fields || fields.length === 0) {
    return { ok: false, error: '无法按 Protobuf Wire Format 解码（可能不是有效的 Protobuf 消息，可查看 Hex Dump）' }
  }
  return { ok: true, value: fields }
}

/* ============================================================================
 * 2. Extended Base Encodings: Base32 (RFC 4648), Base58 (Bitcoin), Base85 (Ascii85)
 * ========================================================================== */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

export function base32Encode(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let bits = 0
  let value = 0
  let output = ''
  for (const b of bytes) {
    value = (value << 8) | b
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }
  while (output.length % 8 !== 0) output += '='
  return output
}

export function base32Decode(input: string): Result<string> {
  const clean = input.toUpperCase().replace(/[\s=-]/g, '')
  if (!clean) return { ok: true, value: '' }
  let bits = 0
  let value = 0
  const bytes: number[] = []
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch)
    if (idx === -1) return { ok: false, error: `包含非法 Base32 字符：${ch}` }
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  try {
    return { ok: true, value: new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes)) }
  } catch {
    return { ok: false, error: '解码结果不是有效的 UTF-8 文本' }
  }
}

export function base58Encode(input: string): string {
  const bytes = new TextEncoder().encode(input)
  if (bytes.length === 0) return ''
  let zeros = 0
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++

  let num = 0n
  for (const b of bytes) num = (num << 8n) + BigInt(b)

  let encoded = ''
  while (num > 0n) {
    const rem = Number(num % 58n)
    num /= 58n
    encoded = BASE58_ALPHABET[rem] + encoded
  }
  return '1'.repeat(zeros) + encoded
}

export function base58Decode(input: string): Result<string> {
  const clean = input.trim()
  if (!clean) return { ok: true, value: '' }

  let zeros = 0
  while (zeros < clean.length && clean[zeros] === '1') zeros++

  let num = 0n
  for (const ch of clean) {
    const idx = BASE58_ALPHABET.indexOf(ch)
    if (idx === -1) return { ok: false, error: `包含非法 Base58 字符：${ch}` }
    num = num * 58n + BigInt(idx)
  }

  const bytes: number[] = []
  while (num > 0n) {
    bytes.unshift(Number(num & 255n))
    num >>= 8n
  }
  const full = new Uint8Array([...new Array<number>(zeros).fill(0), ...bytes])
  try {
    return { ok: true, value: new TextDecoder('utf-8', { fatal: true }).decode(full) }
  } catch {
    return { ok: false, error: '解码结果不是有效的 UTF-8 文本' }
  }
}

export function base85Encode(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let out = ''
  for (let i = 0; i < bytes.length; i += 4) {
    const chunkLen = Math.min(4, bytes.length - i)
    let val = 0
    for (let j = 0; j < 4; j++) {
      val = val * 256 + (j < chunkLen ? bytes[i + j] : 0)
    }
    if (chunkLen === 4 && val === 0) {
      out += 'z'
      continue
    }
    const chars = new Array<string>(5)
    let tmp = val
    for (let j = 4; j >= 0; j--) {
      chars[j] = String.fromCharCode((tmp % 85) + 33)
      tmp = Math.floor(tmp / 85)
    }
    out += chars.slice(0, chunkLen + 1).join('')
  }
  return out
}

export function base85Decode(input: string): Result<string> {
  const stripped = input.trim().replace(/^<~/, '').replace(/~>$/, '').replace(/\s+/g, '')
  if (!stripped) return { ok: true, value: '' }

  const out: number[] = []
  let group: number[] = []

  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i]
    if (ch === 'z') {
      if (group.length !== 0) return { ok: false, error: 'Ascii85 压缩符 z 不能出现在分组中间' }
      out.push(0, 0, 0, 0)
      continue
    }
    const code = ch.charCodeAt(0) - 33
    if (code < 0 || code > 84) return { ok: false, error: `包含非法 Ascii85 字符：${ch}` }
    group.push(code)
    if (group.length === 5) {
      let val = 0
      for (const n of group) val = val * 85 + n
      if (val > 0xffffffff) return { ok: false, error: 'Ascii85 数值溢出' }
      out.push((val >>> 24) & 255, (val >>> 16) & 255, (val >>> 8) & 255, val & 255)
      group = []
    }
  }

  if (group.length === 1) return { ok: false, error: 'Ascii85 末尾分组长度无效（不能仅剩 1 字符）' }
  if (group.length > 1) {
    const padCount = 5 - group.length
    for (let i = 0; i < padCount; i++) group.push(84)
    let val = 0
    for (const n of group) val = val * 85 + n
    const bytes = [(val >>> 24) & 255, (val >>> 16) & 255, (val >>> 8) & 255, val & 255]
    out.push(...bytes.slice(0, 4 - padCount))
  }

  try {
    return { ok: true, value: new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(out)) }
  } catch {
    return { ok: false, error: '解码结果不是有效的 UTF-8 文本' }
  }
}

/* ============================================================================
 * 3. Query String <-> JSON (Nested bracket notation support, 0 dependencies)
 * ========================================================================== */

function parseValue(val: string, coercePrimitives: boolean): unknown {
  if (!coercePrimitives) return val
  if (val === 'true') return true
  if (val === 'false') return false
  if (val === 'null') return null
  if (val !== '' && /^-?\d+(?:\.\d+)?$/.test(val) && Math.abs(Number(val)) <= Number.MAX_SAFE_INTEGER) {
    return Number(val)
  }
  return val
}

function setNestedPath(root: Record<string, unknown>, rawKey: string, val: unknown): void {
  const parts: string[] = []
  const bracketRe = /([^[\]]+)|\[([^\]]*)\]/g
  let m: RegExpExecArray | null
  while ((m = bracketRe.exec(rawKey)) !== null) {
    parts.push(m[1] !== undefined ? m[1] : m[2])
  }
  if (parts.length === 0) return

  let cur: Record<string, unknown> | unknown[] = root
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i]
    const isLast = i === parts.length - 1
    const nextKey = parts[i + 1]
    const nextIsArray = nextKey === '' || /^\d+$/.test(nextKey ?? '')

    if (Array.isArray(cur)) {
      const idx = key === '' ? cur.length : Number(key)
      if (isLast) {
        if (key === '') cur.push(val)
        else cur[idx] = val
      } else {
        if (!cur[idx] || typeof cur[idx] !== 'object') {
          cur[idx] = nextIsArray ? [] : {}
        }
        cur = cur[idx] as Record<string, unknown> | unknown[]
      }
    } else {
      if (isLast) {
        if (key in cur) {
          const existing = cur[key]
          cur[key] = Array.isArray(existing) ? [...existing, val] : [existing, val]
        } else {
          cur[key] = val
        }
      } else {
        if (!(key in cur) || typeof cur[key] !== 'object' || cur[key] === null) {
          cur[key] = nextIsArray ? [] : {}
        }
        cur = cur[key] as Record<string, unknown> | unknown[]
      }
    }
  }
}

export function queryStringToJson(
  input: string,
  opts: { coercePrimitives?: boolean } = {},
): Result<Record<string, unknown>> {
  const trimmed = input.trim()
  if (!trimmed) return { ok: true, value: {} }

  try {
    let qs = trimmed
    if (/^https?:\/\//i.test(qs)) {
      qs = new URL(qs).search
    }
    qs = qs.replace(/^\?/, '')
    if (!qs) return { ok: true, value: {} }

    const root: Record<string, unknown> = {}
    for (const pair of qs.split('&')) {
      if (!pair) continue
      const eqIdx = pair.indexOf('=')
      const rawKey = eqIdx === -1 ? pair : pair.slice(0, eqIdx)
      const rawVal = eqIdx === -1 ? '' : pair.slice(eqIdx + 1)
      const key = decodeURIComponent(rawKey.replace(/\+/g, ' '))
      const val = decodeURIComponent(rawVal.replace(/\+/g, ' '))
      setNestedPath(root, key, parseValue(val, opts.coercePrimitives ?? false))
    }
    return { ok: true, value: root }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? `解析失败：${e.message}` : 'Query String 解析失败' }
  }
}

function flattenToQueryPairs(
  obj: unknown,
  prefix: string,
  arrayFormat: 'brackets' | 'indices' | 'repeat',
  out: Array<[string, string]>,
): void {
  if (obj === null || obj === undefined) {
    if (prefix) out.push([prefix, ''])
    return
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const nextKey =
        arrayFormat === 'brackets'
          ? `${prefix}[]`
          : arrayFormat === 'indices'
            ? `${prefix}[${idx}]`
            : prefix
      flattenToQueryPairs(item, nextKey, arrayFormat, out)
    })
    return
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const nextKey = prefix ? `${prefix}[${k}]` : k
      flattenToQueryPairs(v, nextKey, arrayFormat, out)
    }
    return
  }
  if (prefix) out.push([prefix, String(obj)])
}

export function jsonToQueryString(
  jsonText: string,
  opts: { arrayFormat?: 'brackets' | 'indices' | 'repeat'; encode?: boolean; addPrefix?: boolean } = {},
): Result<string> {
  const { arrayFormat = 'brackets', encode = true, addPrefix = false } = opts
  try {
    const parsed: unknown = JSON.parse(jsonText)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '顶层 JSON 必须是对象（如 {"a": 1}）' }
    }
    const pairs: Array<[string, string]> = []
    flattenToQueryPairs(parsed, '', arrayFormat, pairs)
    const body = pairs
      .map(([k, v]) => (encode ? `${encodeURIComponent(k)}=${encodeURIComponent(v)}` : `${k}=${v}`))
      .join('&')
    return { ok: true, value: addPrefix && body ? `?${body}` : body }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? `JSON 格式错误：${e.message}` : '无效 JSON' }
  }
}
