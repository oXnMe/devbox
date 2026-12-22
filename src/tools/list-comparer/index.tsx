import { useState, useMemo } from 'react'
import { Copy, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { compareLists } from '@core/devutils-p0'
import { useClipboard } from '@/hooks/useClipboard'
import { toast } from '@/lib/toast'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

type ActiveSet = 'intersection' | 'onlyA' | 'onlyB' | 'symmetricDiff' | 'union'

const SAMPLE_A = ['apple', 'banana', 'cherry', 'docker', 'git', 'nginx'].join('\n')
const SAMPLE_B = ['banana', 'docker', 'kubernetes', 'nginx', 'redis', 'rust'].join('\n')

const TABS: Array<{ id: ActiveSet; label: string; expr: string }> = [
  { id: 'intersection', label: '交集', expr: 'A ∩ B' },
  { id: 'onlyA', label: '仅列表 A', expr: 'A − B' },
  { id: 'onlyB', label: '仅列表 B', expr: 'B − A' },
  { id: 'symmetricDiff', label: '对称差集', expr: 'A △ B' },
  { id: 'union', label: '并集', expr: 'A ∪ B' },
]

export default function ListComparerTool() {
  const [listA, setListA] = useState('')
  const [listB, setListB] = useState('')
  const [trim, setTrim] = useState(true)
  const [ignoreCase, setIgnoreCase] = useState(false)
  const [ignoreEmpty, setIgnoreEmpty] = useState(true)
  const [sortResult, setSortResult] = useState(true)
  const [activeTab, setActiveTab] = useState<ActiveSet>('intersection')
  const { copy } = useClipboard()
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  const result = useMemo(
    () => compareLists(listA, listB, { trim, ignoreCase, ignoreEmpty, sortResult }),
    [listA, listB, trim, ignoreCase, ignoreEmpty, sortResult],
  )

  const activeLines = result[activeTab]
  const activeOutput = activeLines.join('\n')

  const handleLoadSample = () => {
    setListA(SAMPLE_A)
    setListB(SAMPLE_B)
    addRecentTool(meta.id)
  }

  const handleCopyTab = async (lines: string[], label: string) => {
    const ok = await copy(lines.join('\n'))
    if (ok) toast.success(`已复制「${label}」(${lines.length} 项)`)
  }

  const reset = () => {
    setListA('')
    setListB('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={activeOutput}>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap text-xs text-text-secondary">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={trim}
              onChange={(e) => setTrim(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            去除首尾空格
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            忽略大小写
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={ignoreEmpty}
              onChange={(e) => setIgnoreEmpty(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            忽略空行
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={sortResult}
              onChange={(e) => setSortResult(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-accent"
            />
            结果排序
          </label>
        </div>

        <button type="button" onClick={handleLoadSample} className="btn-ghost text-xs">
          <Sparkles className="w-3.5 h-3.5" />
          示例列表
        </button>
      </div>

      {/* Dual Inputs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-text-muted uppercase tracking-wider">列表 A（每行一项）</span>
            <span className="text-text-muted font-mono">
              {result.countA} 行 · 去重 {result.uniqueA} 项
            </span>
          </div>
          <textarea
            className="tool-input h-44 font-mono text-xs leading-relaxed"
            value={listA}
            onChange={(e) => {
              setListA(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder="输入列表 A，每行一条记录..."
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-text-muted uppercase tracking-wider">列表 B（每行一项）</span>
            <span className="text-text-muted font-mono">
              {result.countB} 行 · 去重 {result.uniqueB} 项
            </span>
          </div>
          <textarea
            className="tool-input h-44 font-mono text-xs leading-relaxed"
            value={listB}
            onChange={(e) => {
              setListB(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder="输入列表 B，每行一条记录..."
            spellCheck={false}
          />
        </div>
      </div>

      {/* Set Operation Summary Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3">
        {TABS.map((tab) => {
          const count = result[tab.id].length
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-start p-3 rounded-lg border text-left transition-colors ${
                isActive
                  ? 'bg-accent/10 border-accent/50 text-text-primary'
                  : 'bg-bg-surface border-border-base text-text-secondary hover:bg-bg-raised'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-medium">{tab.label}</span>
                <span className="text-[10px] font-mono text-text-muted">{tab.expr}</span>
              </div>
              <span className="text-lg font-semibold font-mono mt-1">{count}</span>
            </button>
          )
        })}
      </div>

      {/* Active Result Panel */}
      <div className="surface-panel p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-text-secondary">
            {TABS.find((t) => t.id === activeTab)?.label}结果（{activeLines.length} 项）
          </span>
          <button
            type="button"
            disabled={activeLines.length === 0}
            onClick={() =>
              void handleCopyTab(activeLines, TABS.find((t) => t.id === activeTab)?.label ?? '')
            }
            className="btn-ghost text-xs disabled:opacity-40"
          >
            <Copy className="w-3.5 h-3.5" />
            复制当前集合
          </button>
        </div>
        <textarea
          className="tool-input h-52 font-mono text-xs leading-relaxed"
          value={activeOutput}
          readOnly
          placeholder="当前集合为空"
          spellCheck={false}
        />
      </div>
    </ToolLayout>
  )
}
