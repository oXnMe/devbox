import { useState, useMemo, useEffect } from 'react'
import { Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { htmlToJsx } from '@core/devutils-p0'
import { consumeSmartInput } from '@/lib/smart-input'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

const SAMPLE_HTML = `<!-- 表单卡片 -->
<div class="card shadow-sm" style="background-color: #111; margin-top: 12px;">
  <label for="email">邮箱地址</label>
  <input id="email" type="email" tabindex="1" readonly placeholder="you@example.com">
  <br>
  <button onclick="handleSubmit()" class="btn-primary">提交</button>
</div>`

const SAMPLE_SVG = `<svg viewbox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon">
  <circle cx="12" cy="12" r="10"></circle>
  <path d="M12 6v6l4 2" fill-rule="evenodd"></path>
</svg>`

export default function HtmlToJsxTool() {
  const [input, setInput] = useState('')
  const [wrapComponent, setWrapComponent] = useState(false)
  const [componentName, setComponentName] = useState('MyComponent')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) setInput(prefill)
  }, [])

  const output = useMemo(() => {
    if (!input.trim()) return ''
    return htmlToJsx(input, { wrapComponent, componentName })
  }, [input, wrapComponent, componentName])

  const reset = () => {
    setInput('')
    setWrapComponent(false)
    setComponentName('MyComponent')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={output}>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={wrapComponent}
            onChange={(e) => setWrapComponent(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-accent"
          />
          包裹为 React 函数组件
        </label>

        {wrapComponent && (
          <input
            type="text"
            value={componentName}
            onChange={(e) => setComponentName(e.target.value)}
            placeholder="组件名称"
            className="px-2.5 py-1 rounded-md bg-bg-surface border border-border-base text-xs font-mono text-text-primary w-40 focus:outline-none focus:border-accent"
          />
        )}

        <button
          type="button"
          onClick={() => {
            setInput(SAMPLE_HTML)
            addRecentTool(meta.id)
          }}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          HTML 示例
        </button>

        <button
          type="button"
          onClick={() => {
            setInput(SAMPLE_SVG)
            addRecentTool(meta.id)
          }}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          SVG 示例
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-18rem)] min-h-[360px]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            HTML / SVG 输入
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder="粘贴 HTML 或 SVG 代码，实时转换为 JSX..."
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            React JSX 输出
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={output}
            readOnly
            placeholder="转换后的 JSX 将在此显示..."
            spellCheck={false}
          />
        </div>
      </div>
    </ToolLayout>
  )
}
