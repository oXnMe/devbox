import { useState, useMemo, useEffect } from 'react'
import { AlertTriangle, Eraser, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { inspectString, convertLineEndings, stripInvisibleChars } from '@core/devutils-p0'
import { consumeSmartInput } from '@/lib/smart-input'
import { toast } from '@/lib/toast'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

const SAMPLE_TEXT = `Hello\u200BWorld!\r\n第二行含\u00A0不间断空格和\uFEFFBOM标记\nEmoji: 🚀 DevBox`

export default function StringInspectorTool() {
  const [input, setInput] = useState('')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) setInput(prefill)
  }, [])

  const report = useMemo(() => inspectString(input, 300), [input])

  const handleStripInvisible = () => {
    const cleaned = stripInvisibleChars(input)
    const removed = report.invisibleChars.length
    setInput(cleaned)
    addRecentTool(meta.id)
    toast.success(`已清除 ${removed} 个隐藏/零宽字符`)
  }

  const handleConvertEol = (target: 'LF' | 'CRLF' | 'CR') => {
    setInput(convertLineEndings(input, target))
    addRecentTool(meta.id)
    toast.success(`已将全部换行符统一转换为 ${target}`)
  }

  return (
    <ToolLayout meta={meta} onReset={() => setInput('')} outputValue={input}>
      {/* Action Bar */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <button
          type="button"
          onClick={handleStripInvisible}
          disabled={report.invisibleChars.length === 0}
          className="btn-primary text-xs disabled:opacity-40"
        >
          <Eraser className="w-3.5 h-3.5" />
          清除隐藏字符 ({report.invisibleChars.length})
        </button>

        <div className="flex items-center gap-1 bg-bg-raised rounded-lg p-1 border border-border-base text-xs">
          <span className="px-2 text-text-muted">换行转换:</span>
          {(['LF', 'CRLF', 'CR'] as const).map((eol) => (
            <button
              key={eol}
              type="button"
              disabled={!input}
              onClick={() => handleConvertEol(eol)}
              className="px-2 py-1 rounded hover:bg-bg-surface text-text-secondary hover:text-text-primary font-mono disabled:opacity-40 transition-colors"
            >
              {eol}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setInput(SAMPLE_TEXT)
            addRecentTool(meta.id)
          }}
          className="btn-ghost text-xs"
        >
          <Sparkles className="w-3.5 h-3.5" />
          加载含隐藏字符示例
        </button>
      </div>

      {/* Input Area */}
      <textarea
        className="tool-input w-full h-36 font-mono text-xs leading-relaxed mb-4"
        value={input}
        onChange={(e) => {
          setInput(e.target.value)
          addRecentTool(meta.id)
        }}
        placeholder="粘贴需要排查的字符串，实时检测零宽字符、BOM、混合换行符与 UTF-8 编码..."
        spellCheck={false}
      />

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-4">
        {[
          { label: 'Unicode 字符', value: report.charCount },
          { label: 'UTF-16 长度', value: report.codeUnitCount },
          { label: 'UTF-8 字节', value: `${report.utf8ByteCount} B` },
          { label: '行数', value: report.lineCount },
          { label: '换行风格', value: report.lineEndings.style },
          {
            label: '隐藏/零宽字符',
            value: report.invisibleChars.length,
            warn: report.invisibleChars.length > 0,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className={`surface-panel p-3 ${
              stat.warn ? 'border-amber-500/50 bg-amber-500/5' : ''
            }`}
          >
            <div className="text-[11px] text-text-muted">{stat.label}</div>
            <div
              className={`text-base font-semibold font-mono mt-0.5 ${
                stat.warn ? 'text-amber-400' : 'text-text-primary'
              }`}
            >
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Invisible Characters Warning */}
      {report.invisibleChars.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-amber-400 mb-2">
            <AlertTriangle className="w-4 h-4" />
            <span>
              发现 {report.invisibleChars.length} 个可疑隐藏/零宽字符（常导致代码报错、签名校验或正则匹配失败）
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {report.invisibleChars.slice(0, 30).map((c) => (
              <span
                key={`${c.index}-${c.codePointHex}`}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-bg-base/80 border border-amber-500/30 text-[11px] font-mono text-text-primary"
              >
                <span className="text-text-muted">#{c.index}</span>
                <span className="text-amber-400">{c.codePointHex}</span>
                <span>{c.label ?? '不可见'}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Line Ending Breakdown + Top Words */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div className="surface-panel p-3.5 text-xs">
          <div className="font-medium text-text-primary mb-2">换行符分布</div>
          <div className="flex items-center gap-4 font-mono text-text-secondary">
            <span>CRLF (\r\n): {report.lineEndings.crlf}</span>
            <span>LF (\n): {report.lineEndings.lf}</span>
            <span>CR (\r): {report.lineEndings.cr}</span>
          </div>
        </div>

        <div className="surface-panel p-3.5 text-xs">
          <div className="font-medium text-text-primary mb-2">高频词统计</div>
          {report.topWords.length === 0 ? (
            <span className="text-text-muted">暂无内容</span>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {report.topWords.map((w) => (
                <span
                  key={w.word}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-bg-raised border border-border-base font-mono text-[11px]"
                >
                  <span className="text-text-primary">{w.word}</span>
                  <span className="text-text-muted">×{w.count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Unicode / UTF-8 Character Table */}
      <div className="surface-panel overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border-subtle text-xs">
          <span className="font-medium text-text-primary">逐字符 Unicode / UTF-8 详情</span>
          <span className="text-text-muted">
            显示前 {report.chars.length} / {report.charCount} 个字符
          </span>
        </div>
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-xs text-left font-mono">
            <thead className="bg-bg-base/70 text-text-muted sticky top-0">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">字符</th>
                <th className="px-3 py-2">Unicode</th>
                <th className="px-3 py-2">UTF-8 Hex</th>
                <th className="px-3 py-2">字节数</th>
                <th className="px-3 py-2">说明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {report.chars.map((c) => (
                <tr
                  key={c.index}
                  className={c.isInvisible ? 'bg-amber-500/10 text-amber-300' : 'text-text-secondary'}
                >
                  <td className="px-3 py-1.5 text-text-muted">{c.index}</td>
                  <td className="px-3 py-1.5 text-text-primary">
                    {c.isInvisible || c.char === '\n' || c.char === '\r' || c.char === '\t'
                      ? '␣'
                      : c.char}
                  </td>
                  <td className="px-3 py-1.5">{c.codePointHex}</td>
                  <td className="px-3 py-1.5">{c.utf8Hex}</td>
                  <td className="px-3 py-1.5">{c.utf8Bytes} B</td>
                  <td className="px-3 py-1.5 font-sans text-text-muted">{c.label ?? '—'}</td>
                </tr>
              ))}
              {report.chars.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center font-sans text-text-muted">
                    输入任意文本查看每个字符的 Unicode 码位与 UTF-8 字节编码
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ToolLayout>
  )
}
