import { useState, useEffect, useCallback } from 'react'
import { Minimize2, ArrowLeftRight, AlertCircle, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import {
  compressText,
  decompressText,
  type CompressionAlgo,
  type BinaryEncoding,
} from '@core/devutils-p0'
import { consumeSmartInput } from '@/lib/smart-input'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Mode = 'compress' | 'decompress'

const SAMPLE_TEXT = JSON.stringify(
  {
    service: 'devbox',
    version: '2.0.0',
    features: ['smart-detection', 'gzip-compress', 'offline-first'],
    message: 'Repeat text compresses very well with GZIP! '.repeat(4),
  },
  null,
  2,
)

export default function GzipCompressTool() {
  const [mode, setMode] = useState<Mode>('compress')
  const [algo, setAlgo] = useState<CompressionAlgo>('gzip')
  const [encoding, setEncoding] = useState<BinaryEncoding>('base64')
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [stats, setStats] = useState<{ before: number; after: number; ratio?: number } | null>(null)
  const [error, setError] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) {
      setInput(prefill)
      if (/^H4sI/i.test(prefill.trim())) {
        setMode('decompress')
        setAlgo('gzip')
        setEncoding('base64')
      }
    }
  }, [])

  const run = useCallback(async () => {
    if (!input) {
      setOutput('')
      setStats(null)
      setError('')
      return
    }
    addRecentTool(meta.id)
    if (mode === 'compress') {
      const res = await compressText(input, algo, encoding)
      if (res.ok) {
        setOutput(res.value.encoded)
        setStats({
          before: res.value.originalBytes,
          after: res.value.compressedBytes,
          ratio: res.value.ratioPercent,
        })
        setError('')
      } else {
        setOutput('')
        setStats(null)
        setError(res.error)
      }
    } else {
      const res = await decompressText(input, algo, encoding)
      if (res.ok) {
        setOutput(res.value.text)
        setStats({
          before: res.value.compressedBytes,
          after: res.value.decompressedBytes,
        })
        setError('')
      } else {
        setOutput('')
        setStats(null)
        setError(res.error)
      }
    }
  }, [input, mode, algo, encoding, addRecentTool])

  useEffect(() => {
    void run()
  }, [run])

  const swapMode = () => {
    const nextMode: Mode = mode === 'compress' ? 'decompress' : 'compress'
    setMode(nextMode)
    if (output) {
      setInput(output)
      setOutput('')
    }
  }

  const reset = () => {
    setInput('')
    setOutput('')
    setStats(null)
    setError('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          {(['compress', 'decompress'] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                mode === m ? 'bg-accent text-bg-base' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {m === 'compress' ? '压缩 (Compress)' : '解压 (Decompress)'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          {(['gzip', 'deflate', 'deflate-raw'] as CompressionAlgo[]).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAlgo(a)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors ${
                algo === a ? 'bg-bg-surface text-text-primary shadow-sm' : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          {(['base64', 'hex'] as BinaryEncoding[]).map((enc) => (
            <button
              key={enc}
              type="button"
              onClick={() => setEncoding(enc)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-mono uppercase transition-colors ${
                encoding === enc
                  ? 'bg-bg-surface text-text-primary shadow-sm'
                  : 'text-text-muted hover:text-text-primary'
              }`}
            >
              {enc}
            </button>
          ))}
        </div>

        <button type="button" onClick={swapMode} className="btn-ghost text-xs">
          <ArrowLeftRight className="w-3.5 h-3.5" />
          互换输入输出
        </button>

        <button
          type="button"
          onClick={() => {
            setMode('compress')
            setInput(SAMPLE_TEXT)
          }}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          示例数据
        </button>
      </div>

      {stats && !error && (
        <div className="mb-4 flex items-center gap-4 px-3.5 py-2 rounded-lg bg-bg-surface border border-border-base text-xs text-text-secondary flex-wrap">
          <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
            <Minimize2 className="w-3.5 h-3.5 text-accent" />
            {mode === 'compress' ? '压缩统计' : '解压统计'}
          </span>
          <span className="font-mono">
            {mode === 'compress' ? '原始' : '压缩体'}: <strong>{stats.before} B</strong>
          </span>
          <span className="font-mono">
            {mode === 'compress' ? '压缩后' : '解压后'}: <strong>{stats.after} B</strong>
          </span>
          {stats.ratio !== undefined && (
            <span className="font-mono text-accent">
              体积变化: {stats.ratio >= 0 ? `减少 ${stats.ratio}%` : `增加 ${Math.abs(stats.ratio)}%`}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-20rem)] min-h-[340px]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'compress' ? '原始文本' : `压缩后的 ${encoding.toUpperCase()} 数据`}
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === 'compress'
                ? '输入任意文本或 JSON，实时压缩为 Base64 / Hex...'
                : '粘贴 GZIP / Deflate 的 Base64（如 H4sI...）或 Hex 字符串...'
            }
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {mode === 'compress' ? `${algo.toUpperCase()} (${encoding.toUpperCase()}) 输出` : '解压后文本'}
          </label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">处理失败</p>
                <p className="text-xs text-rose-400/90 font-mono">{error}</p>
              </div>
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
        </div>
      </div>
    </ToolLayout>
  )
}
