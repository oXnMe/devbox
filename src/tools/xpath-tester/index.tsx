import { useState, useMemo, useEffect } from 'react'
import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react'
import { ToolLayout } from '@/components/tool/ToolLayout'
import { consumeSmartInput } from '@/lib/smart-input'
import { useAppStore } from '@/store/app'
import { meta } from './meta'

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="bk101" category="web">
    <title lang="zh">现代前端工程化指南</title>
    <author>Alice</author>
    <price>69.00</price>
  </book>
  <book id="bk102" category="systems">
    <title lang="en">Distributed Systems in Action</title>
    <author>Bob</author>
    <price>88.50</price>
  </book>
  <book id="bk103" category="web">
    <title lang="en">Cloudflare Workers Handbook</title>
    <author>Carol</author>
    <price>45.00</price>
  </book>
</catalog>`

const QUICK_EXPRESSIONS = [
  { label: '所有书名', expr: '//book/title/text()' },
  { label: 'web 类书籍', expr: "//book[@category='web']/title" },
  { label: '价格 > 50', expr: '//book[price > 50]/title' },
  { label: '书籍总数', expr: 'count(//book)' },
  { label: '所有 id 属性', expr: '//book/@id' },
]

interface EvalOutcome {
  xmlValid: boolean
  xmlError?: string
  xpathError?: string
  resultType?: string
  items: string[]
}

function evaluateXPath(xmlText: string, expr: string): EvalOutcome {
  if (!xmlText.trim()) return { xmlValid: true, items: [] }

  const parser = new DOMParser()
  const doc = parser.parseFromString(xmlText, 'application/xml')
  const parseErr = doc.querySelector('parsererror')
  if (parseErr) {
    return {
      xmlValid: false,
      xmlError: parseErr.textContent?.trim() || 'XML 语法解析错误',
      items: [],
    }
  }

  if (!expr.trim()) return { xmlValid: true, items: [] }

  try {
    const res = doc.evaluate(expr, doc, null, XPathResult.ANY_TYPE, null)
    const serializer = new XMLSerializer()
    const items: string[] = []

    switch (res.resultType) {
      case XPathResult.NUMBER_TYPE:
        return { xmlValid: true, resultType: 'Number', items: [String(res.numberValue)] }
      case XPathResult.STRING_TYPE:
        return { xmlValid: true, resultType: 'String', items: [res.stringValue] }
      case XPathResult.BOOLEAN_TYPE:
        return { xmlValid: true, resultType: 'Boolean', items: [String(res.booleanValue)] }
      default: {
        let node = res.iterateNext()
        while (node && items.length < 500) {
          if (node.nodeType === Node.ATTRIBUTE_NODE) {
            items.push(`${node.nodeName}="${node.nodeValue ?? ''}"`)
          } else if (node.nodeType === Node.TEXT_NODE) {
            items.push(node.nodeValue ?? '')
          } else {
            items.push(serializer.serializeToString(node))
          }
          node = res.iterateNext()
        }
        return { xmlValid: true, resultType: `NodeSet (${items.length})`, items }
      }
    }
  } catch (e) {
    return {
      xmlValid: true,
      xpathError: e instanceof Error ? e.message : 'XPath 表达式无效',
      items: [],
    }
  }
}

export default function XPathTesterTool() {
  const [xml, setXml] = useState(SAMPLE_XML)
  const [xpath, setXpath] = useState('//book/title/text()')
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    const prefill = consumeSmartInput()
    if (prefill) setXml(prefill)
  }, [])

  const outcome = useMemo(() => evaluateXPath(xml, xpath), [xml, xpath])
  const outputText = outcome.items.join('\n')

  const reset = () => {
    setXml('')
    setXpath('')
  }

  return (
    <ToolLayout meta={meta} onReset={reset} outputValue={outputText}>
      {/* XPath Expression Input */}
      <div className="mb-3 flex flex-col gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            value={xpath}
            onChange={(e) => {
              setXpath(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder="输入 XPath 表达式，如 //book[@category='web']/title 或 count(//book)"
            className="flex-1 min-w-[260px] px-3.5 py-2 rounded-lg bg-bg-surface border border-border-base font-mono text-xs text-text-primary focus:outline-none focus:border-accent"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={() => {
              setXml(SAMPLE_XML)
              setXpath('//book/title/text()')
              addRecentTool(meta.id)
            }}
            className="btn-ghost text-xs"
          >
            <Sparkles className="w-3.5 h-3.5" />
            重置示例
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-text-muted">快捷表达式:</span>
          {QUICK_EXPRESSIONS.map((q) => (
            <button
              key={q.expr}
              type="button"
              onClick={() => {
                setXpath(q.expr)
                addRecentTool(meta.id)
              }}
              className="px-2 py-0.5 rounded-md bg-bg-surface border border-border-base text-[11px] text-text-secondary hover:text-text-primary hover:border-border-strong transition-colors"
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* XML Validation Status */}
      {xml.trim() && (
        <div className="mb-4">
          {outcome.xmlValid ? (
            <div className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>XML 结构有效</span>
              {outcome.resultType && (
                <span className="text-text-muted font-mono ml-2">· 结果类型: {outcome.resultType}</span>
              )}
            </div>
          ) : (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 flex items-start gap-2.5 text-xs text-rose-400">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span className="font-mono whitespace-pre-wrap">{outcome.xmlError}</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 h-[calc(100vh-22rem)] min-h-[340px]">
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">XML 文档</label>
          <textarea
            className="tool-input flex-1 font-mono text-xs leading-relaxed"
            value={xml}
            onChange={(e) => {
              setXml(e.target.value)
              addRecentTool(meta.id)
            }}
            placeholder="粘贴 XML 文档..."
            spellCheck={false}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-text-muted uppercase tracking-wider">
            匹配结果 ({outcome.items.length})
          </label>
          {outcome.xpathError ? (
            <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-rose-500 mb-1">XPath 语法错误</p>
                <p className="text-xs text-rose-400 font-mono">{outcome.xpathError}</p>
              </div>
            </div>
          ) : (
            <div className="surface-panel flex-1 overflow-auto p-3 space-y-2">
              {outcome.items.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-text-muted">
                  无匹配结果
                </div>
              ) : (
                outcome.items.map((item, idx) => (
                  <div
                    key={`${idx}-${item.slice(0, 24)}`}
                    className="rounded-lg bg-bg-base/70 border border-border-base px-3 py-2 font-mono text-xs text-text-primary whitespace-pre-wrap break-all"
                  >
                    <span className="text-text-muted mr-2 select-none">[{idx + 1}]</span>
                    {item}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
