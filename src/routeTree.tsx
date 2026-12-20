import { lazy, Suspense } from 'react'
import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  Link,
} from '@tanstack/react-router'
import { Loader2, ArrowLeft } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { HomePage } from '@/pages/HomePage'

const ToolsPage = lazy(() => import('@/pages/ToolsPage').then((m) => ({ default: m.ToolsPage })))
const ToolDetailPage = lazy(() =>
  import('@/pages/ToolDetailPage').then((m) => ({ default: m.ToolDetailPage })),
)
const ReferencePage = lazy(() =>
  import('@/pages/ReferencePage').then((m) => ({ default: m.ReferencePage })),
)
const ReferenceDetailPage = lazy(() =>
  import('@/pages/ReferenceDetailPage').then((m) => ({ default: m.ReferenceDetailPage })),
)
const LinuxPage = lazy(() => import('@/pages/LinuxPage').then((m) => ({ default: m.LinuxPage })))
const LinuxDetailPage = lazy(() =>
  import('@/pages/LinuxDetailPage').then((m) => ({ default: m.LinuxDetailPage })),
)

function PageFallback() {
  return (
    <div className="flex-1 flex items-center justify-center py-24 text-xs text-text-muted gap-2">
      <Loader2 className="w-4 h-4 animate-spin" />
      加载中...
    </div>
  )
}

function NotFoundPage() {
  return (
    <div className="surface-panel p-12 flex flex-col items-center justify-center text-center gap-3 my-12">
      <div className="font-mono text-xs text-text-muted">404</div>
      <h1 className="text-lg font-semibold text-text-primary">页面不存在</h1>
      <p className="text-xs text-text-secondary">你访问的路径不在 DevBox 工作台中</p>
      <Link to="/" className="btn-ghost text-xs mt-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        返回工作台
      </Link>
    </div>
  )
}

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
  notFoundComponent: NotFoundPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
})

const toolsIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tools',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <ToolsPage />
    </Suspense>
  ),
})

const toolDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tools/$toolId',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <ToolDetailPage />
    </Suspense>
  ),
})

// Legacy /tool/$toolId route alias for seamless bookmark & E2E compatibility
const legacyToolDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tool/$toolId',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <ToolDetailPage />
    </Suspense>
  ),
})

const referenceIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reference',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <ReferencePage />
    </Suspense>
  ),
})

const referenceDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/reference/$slug',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <ReferenceDetailPage />
    </Suspense>
  ),
})

const linuxIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/linux',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <LinuxPage />
    </Suspense>
  ),
})

const linuxDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/linux/$name',
  component: () => (
    <Suspense fallback={<PageFallback />}>
      <LinuxDetailPage />
    </Suspense>
  ),
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  toolsIndexRoute,
  toolDetailRoute,
  legacyToolDetailRoute,
  referenceIndexRoute,
  referenceDetailRoute,
  linuxIndexRoute,
  linuxDetailRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
