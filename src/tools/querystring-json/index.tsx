import { useState, useMemo, useEffect } from 'react'
import { ArrowLeftRight, AlertCircle, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { queryStringToJson, jsonToQueryString } from '@core/devutils-p1'
import { consumeSmartInput } from '@/lib/smart-input'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type Direction = 'qs-to-json' | 'json-to-qs'
type ArrayFormat = 'brackets' | 'indices' | 'repeat'

const SAMPLE_QS =
  'https://api.example.com/search?q=devbox&page=2&active=true&user[name]=Alice&user[role]=admin&tags[]=ts&tags[]=react'

const SAMPLE_JSON = JSON.stringify(
  {
    q: 'devbox',
    page: 2,
    active: true,
    user: { name: 'Alice', role: 'admin' },
    tags: ['ts', 'react'],
  },
  null,
  2,
)

export default function QueryStringJsonTool() {
  const [direction, setDirection] = useState<Direction>('qs-to-json')
  const [input, setInput] = useState('')
  const [coercePrimitives, setCoercePrimitives] = useState(true)
  const [arrayFormat, setArrayFormat] = useState<ArrayFormat>('brackets')
  const [encode, setEncode] = useState(true)
  const [addPrefix, setAddPrefix] = useState(false)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) {
      setInput(prefill)
      setDirection(prefill.trim().startsWith('{') ? 'json-to-qs' : 'qs-to-json')
    }
  }, [])

  const result = useMemo(() => {
    if (!input.trim()) return { ok: true as const, value: '' }
    if (direction === 'qs-to-json') {
      const res = queryStringToJson(input, { coercePrimitives })
      if (!res.ok) return res
      return { ok: true as const, value: JSON.stringify(res.value, null, 2) }
    }
    return jsonToQueryString(input, { arrayFormat, encode, addPrefix })
  }, [direction, input, coercePrimitives, arrayFormat, encode, addPrefix])

  const output = result.ok ? result.value : ''
  const error = result.ok ? '' : result.error

  const swap = () => {
    const next: Direction = direction === 'qs-to-json' ? 'json-to-qs' : 'qs-to-json'
    setDirection(next)
    if (output) setInput(output)
  }

  return (
    <ToolLayout meta={meta} onReset={() => setInput('')} outputValue={output}>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base">
          <button
            type="button"
            onClick={() => setDirection('qs-to-json')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              direction === 'qs-to-json'
                ? 'bg-accent text-bg-base'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            Query String → JSON
          </button>
          <button
            type="button"
            onClick={() => setDirection('json-to-qs')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              direction === 'json-to-qs'
                ? 'bg-accent text-bg-base'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            JSON → Query String
          </button>
        </div>

        <button type="button" onClick={swap} className="btn-ghost text-xs">
          <ArrowLeftRight className="w-3.5 h-3.5" />
          互换方向
        </button>

        {direction === 'qs-to-json' ? (
          <label className="flex items-center gap-1.5 text-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={coercePrimitives}
              onChange={(e) => setCoercePrimitives(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            自动推断数字 / 布尔 / null
          </label>
        ) : (
          <div className="flex items-center gap-3 flex-wrap text-xs text-text-secondary">
            <select
              value={arrayFormat}
              onChange={(e) => setArrayFormat(e.target.value as ArrayFormat)}
              className="px-2 py-1.5 rounded-md bg-bg-surface border border-border-base text-xs text-text-primary focus:outline-none focus:border-accent"
            >
              <option value="brackets">数组: tags[]=a</option>
              <option value="indices">数组: tags[0]=a</option>
              <option value="repeat">数组: tags=a&amp;tags=b</option>
            </select>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={encode}
                onChange={(e) => setEncode(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-accent"
              />
              URL 编码
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={addPrefix}
                onChange={(e) => setAddPrefix(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-accent"
              />
              带 ? 前缀
            </label>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setInput(direction === 'qs-to-json' ? SAMPLE_QS : SAMPLE_JSON)
            addRecentTool(meta.id)
          }}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          示例数据
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-19rem)] min-h-[340px]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {direction === 'qs-to-json' ? 'Query String 或完整 URL' : 'JSON 对象输入'}
          </label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder={
              direction === 'qs-to-json'
                ? '粘贴完整 URL 或 a=1&user[name]=Bob&tags[]=x...'
                : '粘贴 JSON 对象...'
            }
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            {direction === 'qs-to-json' ? 'JSON 输出' : 'Query String 输出'}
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
        </div>
      </div>
    </ToolLayout>
  )
}
