export interface Env {
  ASSETS: Fetcher
  CACHE: KVNamespace
  AI: Ai
  AI_RATE_LIMITER?: RateLimit
  API_RATE_LIMITER?: RateLimit
  ENVIRONMENT: string
  EXCHANGE_API_KEY: string
}
