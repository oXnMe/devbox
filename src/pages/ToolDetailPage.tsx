import { Component, Suspense, useEffect, type ErrorInfo, type ReactNode } from 'react'
import { Link, useParams } from '@tanstack/react-router'
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react'
import { getToolById } from '@/registry'
import { getToolComponent } from '@/lib/tool-loader'
import { useAppStore } from '@/store/app'

interface BoundaryState {
  hasError: boolean
  message: string
}

class ToolErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error.message }
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ToolErrorBoundary]', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="surface-panel p-8 flex flex-col items-center justify-center text-center gap-3 my-8">
          <AlertCircle className="w-6 h-6 text-rose-500" />
          <div className="text-sm font-medium text-text-primary">此工具运行出错</div>
          <p className="text-xs text-text-muted max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="btn-ghost text-xs mt-1"
          >
            重试加载
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export function ToolDetailPage() {
  const params = useParams({ strict: false }) as { toolId?: string }
  const toolId = params.toolId ?? ''
  const meta = getToolById(toolId)
  const ToolComponent = getToolComponent(toolId)
  const addRecentTool = useAppStore((s) => s.addRecentTool)

  useEffect(() => {
    if (meta) {
      document.title = `${meta.name} — DevBox`
      addRecentTool(meta.id)
    }
    return () => {
      document.title = 'DevBox — 开发者工作台'
    }
  }, [meta, addRecentTool])

  if (!meta || !ToolComponent) {
    return (
      <div className="surface-panel p-12 flex flex-col items-center justify-center text-center gap-3 my-8">
        <div className="text-base font-semibold text-text-primary">工具不存在</div>
        <p className="text-xs text-text-muted">未找到 ID 为「{toolId}」的工具</p>
        <Link to="/tools" className="btn-ghost text-xs mt-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          返回工具列表
        </Link>
      </div>
    )
  }

  return (
    <ToolErrorBoundary resetKey={toolId}>
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center py-20 text-xs text-text-muted gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            加载工具模块...
          </div>
        }
      >
        <ToolComponent />
      </Suspense>
    </ToolErrorBoundary>
  )
}
