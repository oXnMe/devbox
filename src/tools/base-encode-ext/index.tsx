import { useState, useMemo } from 'react'
import { ArrowLeftRight, AlertCircle, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  base32Encode,
  base32Decode,
  base58Encode,
  base58Decode,
  base85Encode,
  base85Decode,
} from '@core/devutils-p1'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Algo = 'base32' | 'base58' | 'base85'
type Mode = 'encode' | 'decode'

const ALGO_INFO: Record<Algo, { label: string; desc: string }> = {
  base32: { label: 'Base32', desc: 'RFC 4648 标准字母表 (A-Z, 2-7)，常用于 2FA / TOTP 密钥' },
  base58: { label: 'Base58', desc: '去除易混淆字符 0/O/I/l，常用于比特币地址与短链 ID' },
  base85: { label: 'Base85 (Ascii85)', desc: '比 Base64 更紧凑（体积仅增加 25%），支持 z 压缩' },
}

export default function BaseEncodeExtTool() {
  const [algo, setAlgo] = useState<Algo>('base32')
  const [mode, setMode] = useState<Mode>('encode')
  const [input, setInput] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const computed = useMemo(() => {
    if (!input) return { ok: true as const, value: '' }
    if (mode === 'encode') {
      if (algo === 'base32') return { ok: true as const, value: base32Encode(input) }
      if (algo === 'base58') return { ok: true as const, value: base58Encode(input) }
      return { ok: true as const, value: base85Encode(input) }
    }
    if (algo === 'base32') return base32Decode(input)
    if (algo === 'base58') return base58Decode(input)
    return base85Decode(input)
  }, [algo, mode, input])

  const output = computed.ok ? computed.value : ''
  const error = computed.ok ? '' : computed.error

  const swap = () => {
    const nextMode: Mode = mode === 'encode' ? 'decode' : 'encode'
    setMode(nextMode)
    if (output) setInput(output)
  }

  return (
    <ToolLayout meta={meta} onReset={() => setInput('')} outputValue={output}>
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          {(['base32', 'base58', 'base85'] as Algo[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAlgo(a)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                algo === a ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {ALGO_INFO[a].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          {(['encode', 'decode'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                mode === m
                  ? 'bg-bg-surface text-text-primary shadow-sm'
                  : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {m === 'encode' ? '编码' : '解码'}
            </button>
          ))}
        </div>

        <button type="button" onClick={swap} className="btn-ghost text-xs">
          <ArrowLeftRight className="w-3.5 h-3.5" />
          互换
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('encode')
            setInput('Hello DevBox 2026!')
            addRecentTool(meta.id)
          }}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          示例文本
        </button>
      </div>

      <p className="text-xs text-text-muted mb-4">{ALGO_INFO[algo].desc}</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-20rem)] min-h-[340px]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'encode' ? '明文输入' : `${ALGO_INFO[algo].label} 编码输入`}
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder={
              mode === 'encode'
                ? '输入任意 UTF-8 文本，实时编码...'
                : `输入 ${ALGO_INFO[algo].label} 字符串，实时解码...`
            }
            spellCheck={false}
          />
          <div className="text-xs text-text-muted font-mono">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'encode' ? `${ALGO_INFO[algo].label} 编码输出` : '解码结果'}
          </label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-rose-400 font-mono">{error}</p>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="结果将在此实时显示..."
              spellCheck={false}
            />
          )}
          {output && !error && (
            <div className="text-xs text-text-muted font-mono">{output.length} 字符</div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
