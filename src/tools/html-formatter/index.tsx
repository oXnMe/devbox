import { useState, useCallback, useEffect } from 'react'
import { Wand2, Minimize2, AlertCircle, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { minifyHtml } from '@core/devutils-p0'
import { consumeSmartInput } from '@/lib/smart-input'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

const SAMPLE_HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>DevBox</title></head><body><main class="container"><h1>Hello DevBox</h1><!-- 注释说明 --><p>格式化与压缩示例</p><pre>const a =   1;\nconsole.log(a);</pre></main></body></html>`

export default function HtmlFormatterTool() {
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState('')
  const [tabWidth, setTabWidth] = useState(2)
  const [printWidth, setPrintWidth] = useState(100)
  const [loading, setLoading] = useState(false)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) setInput(prefill)
  }, [])

  const formatHtml = useCallback(async () => {
    if (!input.trim()) return
    setLoading(true)
    setError('')
    addRecentTool(meta.id)
    try {
      const [prettier, htmlPlugin] = await Promise.all([
        import('prettier/standalone'),
        import('prettier/plugins/html'),
      ])
      const formatted = await prettier.format(input, {
        parser: 'html',
        plugins: [htmlPlugin.default ?? htmlPlugin],
        tabWidth,
        printWidth,
      })
      setOutput(formatted)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'HTML 格式化失败')
      setOutput('')
    } finally {
      setLoading(false)
    }
  }, [input, tabWidth, printWidth, addRecentTool])

  const handleMinify = () => {
    if (!input.trim()) return
    addRecentTool(meta.id)
    setError('')
    setOutput(minifyHtml(input))
  }

  const reset = () => {
    setInput('')
    setOutput('')
    setError('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button
          type="button"
          onClick={() => void formatHtml()}
          disabled={loading || !input.trim()}
          className="btn-primary disabled:opacity-50"
        >
          <Wand2 className="w-4 h-4" />
          {loading ? '格式化中...' : '格式化'}
        </button>

        <button
          type="button"
          onClick={handleMinify}
          disabled={!input.trim()}
          className="btn-ghost disabled:opacity-50"
        >
          <Minimize2 className="w-4 h-4" />
          压缩
        </button>

        <div className="flex items-center gap-1.5 ml-1 text-xs text-text-secondary">
          <span>缩进</span>
          <select
            value={tabWidth}
            onChange={(e) => setTabWidth(Number(e.target.value))}
            className="px-2 py-1.5 rounded-md bg-bg-surface border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
          >
            <option value={2}>2 空格</option>
            <option value={4}>4 空格</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-text-secondary">
          <span>行宽</span>
          <select
            value={printWidth}
            onChange={(e) => setPrintWidth(Number(e.target.value))}
            className="px-2 py-1.5 rounded-md bg-bg-surface border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
          >
            <option value={80}>80</option>
            <option value={100}>100</option>
            <option value={120}>120</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setInput(SAMPLE_HTML)}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          示例 HTML
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-18rem)] min-h-[360px]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输入 HTML</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setError('')
            }}
            placeholder="粘贴需要格式化或压缩的 HTML..."
            spellCheck={false}
          />
          <div className="text-xs text-text-muted font-mono">{input.length} 字符</div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">输出结果</label>
          {error ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">格式化错误</p>
                <p className="text-xs text-rose-400/90 font-mono whitespace-pre-wrap">{error}</p>
              </div>
            </div>
          ) : (
            <textarea
              className="tool-input flex-1 font-mono text-xs leading-relaxed"
              value={output}
              readOnly
              placeholder="点击上方「格式化」或「压缩」查看结果..."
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
