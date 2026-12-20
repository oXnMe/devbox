#!/usr/bin/env node
/**
 * Reads wrangler.toml template and writes gitignored wrangler.deploy.toml
 * with CF_KV_CACHE_ID / CF_CUSTOM_DOMAIN / CF_WORKER_NAME from environment variables.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const kvId = process.env.CF_KV_CACHE_ID?.trim()
const customDomain = process.env.CF_CUSTOM_DOMAIN?.trim()
const workerName = process.env.CF_WORKER_NAME?.trim()

if (!kvId) {
  console.error('Missing required environment variable: CF_KV_CACHE_ID')
  process.exit(1)
}

let toml = readFileSync(join(root, 'wrangler.toml'), 'utf8')
toml = toml.replace('__KV_CACHE_ID__', kvId)

if (workerName) {
  toml = toml.replace(/^name\s*=\s*"[^"]*"/m, `name = "${workerName}"`)
}

if (customDomain) {
  const routesBlock = `routes = [\n  { pattern = "${customDomain}", custom_domain = true }\n]\n\n`
  toml = toml.replace(/^main\s*=/m, `${routesBlock}main =`)
}

const outPath = join(root, 'wrangler.deploy.toml')
writeFileSync(outPath, toml)
console.log(
  `Generated wrangler.deploy.toml (worker=${workerName || 'it-toolbox'}, customDomain=${customDomain ? 'configured' : 'none'})`,
)
