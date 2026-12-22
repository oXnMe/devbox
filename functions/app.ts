import { Hono } from 'hono'
import type { Env } from './types'
import { ipRoute } from './api/routes/ip'
import { dnsRoute } from './api/routes/dns'
import { aiRoute } from './api/routes/ai'
import { exchangeRoute } from './api/routes/exchange'
import { proxyRoute } from './api/routes/proxy'
import { whoisRoute } from './api/routes/whois'
import { sslCheckRoute } from './api/routes/ssl-check'
import { headersCheckRoute } from './api/routes/headers-check'

const DEV_ALLOWED_ORIGINS = new Set(['http://localhost:5173', 'http://127.0.0.1:5173'])

function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  )
}

export function createApp() {
  const app = new Hono<{ Bindings: Env }>()

  // 1. 禁止跨域调用：不返回 CORS 放行头，并拦截跨站 Origin / Sec-Fetch-Site / OPTIONS 预检请求
  app.use('/api/*', async (c, next) => {
    const reqOrigin = new URL(c.req.url).origin
    const origin = c.req.header('origin')
    const secFetchSite = c.req.header('sec-fetch-site')
    const isProd = c.env?.ENVIRONMENT === 'production'

    if (c.req.method === 'OPTIONS') {
      return c.json({ success: false, error: '禁止跨域调用' }, 403)
    }

    if (origin) {
      const allowed = origin === reqOrigin || (!isProd && DEV_ALLOWED_ORIGINS.has(origin))
      if (!allowed) {
        return c.json({ success: false, error: '禁止跨域调用' }, 403)
      }
    }

    if (secFetchSite && secFetchSite === 'cross-site') {
      return c.json({ success: false, error: '禁止跨域调用' }, 403)
    }

    await next()
  })

  // 2. Workers 原生 Rate Limiting Binding：按单 IP 限流（零 KV 写入消耗）
  app.use('/api/*', async (c, next) => {
    const path = c.req.path
    if (path === '/api/health') {
      await next()
      return
    }

    const isAi = path.startsWith('/api/ai')
    const limiter = isAi ? c.env?.AI_RATE_LIMITER : c.env?.API_RATE_LIMITER
    if (limiter && typeof limiter.limit === 'function') {
      const ip = getClientIp(c.req.raw)
      const { success } = await limiter.limit({ key: `${isAi ? 'ai' : 'api'}:${ip}` })
      if (!success) {
        c.header('Retry-After', '60')
        return c.json(
          {
            success: false,
            error: isAi
              ? 'AI 请求过于频繁，请 1 分钟后再试（单 IP 每分钟限 15 次）'
              : '接口请求过于频繁，请 1 分钟后再试（单 IP 每分钟限 60 次）',
          },
          429,
        )
      }
    }

    await next()
  })

  app.get('/api/health', (c) => c.json({ ok: true, ts: Date.now() }))

  app.route('/api/ip', ipRoute)
  app.route('/api/dns', dnsRoute)
  app.route('/api/ai', aiRoute)
  app.route('/api/exchange', exchangeRoute)
  app.route('/api/proxy', proxyRoute)
  app.route('/api/whois', whoisRoute)
  app.route('/api/ssl-check', sslCheckRoute)
  app.route('/api/headers-check', headersCheckRoute)

  // 兜底：未捕获异常统一转成 JSON，避免边缘直接返回不可读的 "error code: 502"
  app.onError((err, c) => {
    console.error('[api] unhandled error:', err)
    return c.json({ success: false, error: '服务内部错误，请稍后重试' }, 500)
  })

  return app
}
