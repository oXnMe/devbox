import { describe, it, expect } from 'vitest'
import { detectInputContent } from '@core/smart-detect'
import {
  compareLists,
  compressText,
  convertLineEndings,
  decompressText,
  htmlToJsx,
  inspectString,
  minifyHtml,
  stripInvisibleChars,
} from '@core/devutils-p0'
import {
  base32Decode,
  base32Encode,
  base58Decode,
  base58Encode,
  base85Decode,
  base85Encode,
  decodeProtobufRaw,
  formatHexDump,
  jsonToQueryString,
  parseBinaryInput,
  queryStringToJson,
} from '@core/devutils-p1'

describe('smart-detect', () => {
  it('detects JWT, timestamp, JSON, color, MAC, cron, GZIP base64, and invisible chars', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123'
    expect(detectInputContent(jwt)[0].toolId).toBe('jwt-decoder')

    expect(detectInputContent('1734850000')[0].toolId).toBe('timestamp')
    expect(detectInputContent('{"a":1,"b":[2,3]}')[0].toolId).toBe('json-formatter')
    expect(detectInputContent('#6366f1')[0].toolId).toBe('color-picker')
    expect(detectInputContent('F0:18:98:00:11:22')[0].toolId).toBe('mac-lookup')
    expect(detectInputContent('0 4 * * 1')[0].toolId).toBe('cron-parser')
    expect(detectInputContent('H4sIAAAAAAAAA8tIzcnJBwCGphA2BQAAAA==')[0].toolId).toBe('gzip-compress')
    expect(detectInputContent('hello\u200Bworld')[0].toolId).toBe('string-inspector')
    expect(detectInputContent('filter[role]=admin&ids[]=1')[0].toolId).toBe('querystring-json')
  })
})

describe('devutils-p0', () => {
  it('compresses and decompresses gzip / deflate cleanly', async () => {
    const input = 'Hello DevBox! '.repeat(20)
    const comp = await compressText(input, 'gzip', 'base64')
    expect(comp.ok).toBe(true)
    if (!comp.ok) return
    expect(comp.value.compressedBytes).toBeLessThan(comp.value.originalBytes)

    const decomp = await decompressText(comp.value.encoded, 'gzip', 'base64')
    expect(decomp.ok).toBe(true)
    if (decomp.ok) expect(decomp.value.text).toBe(input)
  })

  it('computes list set operations accurately', () => {
    const res = compareLists('apple\nbanana\ncherry\napple', 'banana\ndate\nCHERRY', {
      ignoreCase: true,
      sortResult: true,
    })
    expect(res.intersection).toEqual(['banana', 'cherry'])
    expect(res.onlyA).toEqual(['apple'])
    expect(res.onlyB).toEqual(['date'])
    expect(res.symmetricDiff).toEqual(['apple', 'date'])
    expect(res.union).toEqual(['apple', 'banana', 'cherry', 'date'])
  })

  it('converts HTML & SVG into valid React JSX', () => {
    const jsx = htmlToJsx(
      '<!-- icon --><div class="card" style="margin-top: 8px; color: #fff"><label for="x">Hi</label><input type="text" readonly><svg viewbox="0 0 24 24" stroke-width="2"></svg></div>',
    )
    expect(jsx).toContain('{/* icon */}')
    expect(jsx).toContain('className="card"')
    expect(jsx).toContain("style={{ marginTop: '8px', color: '#fff' }}")
    expect(jsx).toContain('htmlFor="x"')
    expect(jsx).toContain('<input type="text" readOnly />')
    expect(jsx).toContain('viewBox="0 0 24 24"')
    expect(jsx).toContain('strokeWidth="2"')
  })

  it('minifies HTML while preserving <pre> whitespace', () => {
    const min = minifyHtml('<div>  <!-- note --> <p>hi</p>  <pre>a   b</pre> </div>')
    expect(min).toBe('<div><p>hi</p><pre>a   b</pre></div>')
  })

  it('inspects invisible characters, UTF-8 bytes, and line endings', () => {
    const raw = 'hi\u200B\r\nworld\n'
    const report = inspectString(raw)
    expect(report.invisibleChars).toHaveLength(1)
    expect(report.invisibleChars[0].codePointHex).toBe('U+200B')
    expect(report.lineEndings.style).toBe('MIXED')
    expect(convertLineEndings(raw, 'LF')).toBe('hi\u200B\nworld\n')
    expect(stripInvisibleChars(raw)).toBe('hi\r\nworld\n')
  })
})

describe('devutils-p1', () => {
  it('decodes raw Protobuf wire format and formats hex dump', () => {
    // field 1 (varint = 150): 08 96 01; field 2 (string = "testing"): 12 07 74 65 73 74 69 6e 67
    const parsed = parseBinaryInput('08 96 01 12 07 74 65 73 74 69 6e 67', 'hex')
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const decoded = decodeProtobufRaw(parsed.value)
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    expect(decoded.value).toHaveLength(2)
    expect(decoded.value[0]).toMatchObject({ fieldNumber: 1, wireType: 0, value: '150' })
    expect(decoded.value[1]).toMatchObject({ fieldNumber: 2, wireType: 2, utf8: 'testing' })

    const dump = formatHexDump(parsed.value)
    expect(dump).toContain('00000000')
    expect(dump).toContain('testing')
  })

  it('round-trips Base32, Base58, and Base85 (Ascii85)', () => {
    const sample = 'Hello DevBox 2026!'
    expect(base32Decode(base32Encode(sample))).toEqual({ ok: true, value: sample })
    expect(base58Decode(base58Encode(sample))).toEqual({ ok: true, value: sample })
    expect(base85Decode(base85Encode(sample))).toEqual({ ok: true, value: sample })
  })

  it('converts nested Query String <-> JSON cleanly', () => {
    const res = queryStringToJson('?filter[role]=admin&tags[]=ts&tags[]=react&page=2', {
      coercePrimitives: true,
    })
    expect(res).toEqual({
      ok: true,
      value: {
        filter: { role: 'admin' },
        tags: ['ts', 'react'],
        page: 2,
      },
    })

    const back = jsonToQueryString(JSON.stringify({ filter: { role: 'admin' }, tags: ['ts', 'react'] }), {
      encode: false,
      addPrefix: true,
    })
    expect(back).toEqual({ ok: true, value: '?filter[role]=admin&tags[]=ts&tags[]=react' })
  })
})
