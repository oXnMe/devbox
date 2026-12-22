import { useState, useMemo, useEffect } from 'react'
import { AlertCircle, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  parseBinaryInput,
  decodeProtobufRaw,
  formatHexDump,
  type ProtoField,
} from '@core/devutils-p1'
import { consumeSmartInput } from '@/lib/smart-input'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

// Field 1: varint 150 (08 96 01)
// Field 2: string "DevBox" (12 06 44 65 76 42 6f 78)
// Field 3: nested message { Field 1: varint 42, Field 2: "ok" } (1a 06 08 2a 12 02 6f 6b)
const SAMPLE_HEX = '08 96 01 12 06 44 65 76 42 6f 78 1a 06 08 2a 12 02 6f 6b'

function ProtoFieldTree({ fields, depth = 0 }: { fields: ProtoField[]; depth?: number }) {
  return (
    <div className={depth > 0 ? 'ml-4 pl-3 border-l border-border-base mt-1.5 space-y-1.5' : 'space-y-2'}>
      {fields.map((f, i) => (
        <div
          key={`${depth}-${f.fieldNumber}-${f.offset}-${i}`}
          className="rounded-lg bg-bg-base/70 border border-border-base px-3 py-2 text-xs font-mono"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-accent/15 text-accent font-semibold">
                Field #{f.fieldNumber}
              </span>
              <span className="text-text-muted">
                wire={f.wireType} ({f.wireTypeName})
              </span>
            </div>
            <span className="text-[11px] text-text-muted">
              offset 0x{f.offset.toString(16)} · {f.byteLength} B
            </span>
          </div>
          <div className="mt-1.5 text-text-primary break-all">{f.value}</div>
          {f.hex && (
            <div className="mt-1 text-[11px] text-text-muted break-all">hex: {f.hex}</div>
          )}
          {f.nested && f.nested.length > 0 && (
            <div className="mt-2">
              <div className="text-[11px] text-accent font-sans mb-1">嵌套消息（尝试递归解码）:</div>
              <ProtoFieldTree fields={f.nested} depth={depth + 1} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function ProtobufHexTool() {
  const [format, setFormat] = useState<'hex' | 'base64'>('hex')
  const [input, setInput] = useState('')
  const [activeView, setActiveView] = useState<'proto' | 'hex'>('proto')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) {
      setInput(prefill)
      const compact = prefill.trim().replace(/[\s:-]/g, '')
      setFormat(/^[0-9a-fA-F]+$/.test(compact) && compact.length % 2 === 0 ? 'hex' : 'base64')
    }
  }, [])

  const parsed = useMemo(() => {
    if (!input.trim()) return null
    return parseBinaryInput(input, format)
  }, [input, format])

  const protoRes = useMemo(() => {
    if (!parsed || !parsed.ok) return null
    return decodeProtobufRaw(parsed.value)
  }, [parsed])

  const hexDump = useMemo(() => {
    if (!parsed || !parsed.ok) return ''
    return formatHexDump(parsed.value)
  }, [parsed])

  const copyValue =
    activeView === 'hex'
      ? hexDump
      : protoRes?.ok
        ? JSON.stringify(protoRes.value, null, 2)
        : hexDump

  return (
    <ToolLayout meta={meta} onReset={() => setInput('')} outputValue={copyValue}>
      <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
            {(['hex', 'base64'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono uppercase transition-colors ${
                  format === fmt
                    ? 'bg-accent text-bg-base font-medium'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setFormat('hex')
              setInput(SAMPLE_HEX)
              addRecentTool(meta.id)
            }}
            className="btn-ghost text-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            示例 Protobuf
          </button>
        </div>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          <button
            type="button"
            onClick={() => setActiveView('proto')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              activeView === 'proto'
                ? 'bg-bg-surface text-text-primary shadow-sm'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            Protobuf 字段树
          </button>
          <button
            type="button"
            onClick={() => setActiveView('hex')}
            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
              activeView === 'hex'
                ? 'bg-bg-surface text-text-primary shadow-sm'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            Hex Dump
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-[420px]">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <label className="font-medium text-text-muted uppercase tracking-wider">
              二进制输入 ({format.toUpperCase()})
            </label>
            {parsed?.ok && (
              <span className="font-mono text-text-muted">{parsed.value.length} 字节</span>
            )}
          </div>
          <textarea
            className="tool-input flex-1 min-h-[340px] font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder={
              format === 'hex'
                ? '粘贴十六进制字节流（支持空格、0x、冒号分隔），如 08 96 01 12 06 44 65 76 42 6f 78...'
                : '粘贴 Base64 编码的 Protobuf / 二进制负载...'
            }
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {activeView === 'proto' ? 'Protobuf Wire Format 解析结果' : '16 字节 Hex Dump'}
          </label>

          {!parsed ? (
            <div className="surface-panel flex-1 flex items-center justify-center text-xs text-text-muted p-6">
              在左侧输入 Hex 或 Base64 数据以实时解析
            </div>
          ) : !parsed.ok ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-rose-400 font-mono">{parsed.error}</p>
            </div>
          ) : activeView === 'hex' ? (
            <pre className="tool-input flex-1 overflow-auto font-mono text-xs leading-relaxed whitespace-pre">
              {hexDump}
            </pre>
          ) : protoRes?.ok ? (
            <div className="surface-panel flex-1 p-3.5 overflow-auto max-h-[540px]">
              <ProtoFieldTree fields={protoRes.value} />
            </div>
          ) : (
            <div className="flex-1 rounded-lg bg-amber-500/10 border border-amber-500/30 p-4 flex flex-col gap-2">
              <div className="flex items-start gap-2.5 text-amber-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{protoRes?.ok === false ? protoRes.error : '无法解析为 Protobuf'}</span>
              </div>
              <pre className="mt-2 p-3 rounded bg-bg-base/80 border border-border-base font-mono text-xs overflow-auto">
                {hexDump}
              </pre>
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
