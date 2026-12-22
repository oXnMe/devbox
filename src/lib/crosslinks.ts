import type { ItemKind } from '@/store/app'

export interface CrossLink {
  kind: ItemKind
  id: string
  label: string
}

/**
 * Curated cross-links bridging Online Tools <-> Reference Cheatsheets <-> Linux Commands.
 */
const TOOL_LINKS: Record<string, CrossLink[]> = {
  'docker-compose-conv': [
    { kind: 'reference', id: 'docker', label: 'Docker 速查表' },
    { kind: 'reference', id: 'docker-compose', label: 'Docker Compose 速查' },
  ],
  'chmod-calculator': [
    { kind: 'linux', id: 'chmod', label: 'chmod 命令手册' },
    { kind: 'linux', id: 'chown', label: 'chown 命令手册' },
  ],
  'regex-tester': [
    { kind: 'reference', id: 'regex', label: '正则表达式速查表' },
    { kind: 'linux', id: 'grep', label: 'grep 命令手册' },
  ],
  'git-cheatsheet': [{ kind: 'reference', id: 'git', label: 'Git 完整速查表' }],
  'cron-parser': [
    { kind: 'reference', id: 'cron', label: 'Cron 表达式速查' },
    { kind: 'linux', id: 'crontab', label: 'crontab 命令手册' },
  ],
  'json-formatter': [
    { kind: 'reference', id: 'json', label: 'JSON 速查表' },
    { kind: 'linux', id: 'jq', label: 'jq 命令手册' },
  ],
  'json-path': [{ kind: 'linux', id: 'jq', label: 'jq 命令手册' }],
  'yaml-json': [{ kind: 'reference', id: 'yaml', label: 'YAML 速查表' }],
  'yaml-formatter': [{ kind: 'reference', id: 'yaml', label: 'YAML 速查表' }],
  'yaml-toml': [
    { kind: 'reference', id: 'yaml', label: 'YAML 速查表' },
    { kind: 'reference', id: 'toml', label: 'TOML 速查表' },
  ],
  'toml-json': [{ kind: 'reference', id: 'toml', label: 'TOML 速查表' }],
  'sql-formatter': [
    { kind: 'reference', id: 'mysql', label: 'MySQL 速查表' },
    { kind: 'reference', id: 'postgres', label: 'PostgreSQL 速查表' },
  ],
  'markdown-preview': [{ kind: 'reference', id: 'markdown', label: 'Markdown 速查表' }],
  'curl-converter': [
    { kind: 'reference', id: 'curl', label: 'cURL 速查表' },
    { kind: 'linux', id: 'curl', label: 'curl 命令手册' },
  ],
  'nginx-config': [{ kind: 'reference', id: 'nginx', label: 'Nginx 速查表' }],
  'dns-lookup': [
    { kind: 'linux', id: 'dig', label: 'dig 命令手册' },
    { kind: 'linux', id: 'nslookup', label: 'nslookup 手册' },
  ],
  'ip-subnet': [
    { kind: 'linux', id: 'ip', label: 'ip 命令手册' },
    { kind: 'linux', id: 'ifconfig', label: 'ifconfig 手册' },
  ],
  'ssh-key': [
    { kind: 'linux', id: 'ssh-keygen', label: 'ssh-keygen 手册' },
    { kind: 'linux', id: 'ssh', label: 'ssh 命令手册' },
  ],
  'base64': [{ kind: 'linux', id: 'base64', label: 'base64 命令手册' }],
  'hash-calculator': [
    { kind: 'linux', id: 'sha256sum', label: 'sha256sum 手册' },
    { kind: 'linux', id: 'md5sum', label: 'md5sum 手册' },
  ],
  'http-status': [{ kind: 'reference', id: 'http-status-code', label: 'HTTP 状态码速查' }],
  'port-reference': [
    { kind: 'linux', id: 'lsof', label: 'lsof 命令手册' },
    { kind: 'linux', id: 'ss', label: 'ss 命令手册' },
  ],
  'ssl-checker': [{ kind: 'linux', id: 'openssl', label: 'openssl 手册' }],
  'x509-parser': [{ kind: 'linux', id: 'openssl', label: 'openssl 手册' }],
  'gzip-compress': [
    { kind: 'linux', id: 'gzip', label: 'gzip 命令手册' },
    { kind: 'linux', id: 'gunzip', label: 'gunzip 命令手册' },
  ],
  'list-comparer': [
    { kind: 'linux', id: 'comm', label: 'comm 命令手册' },
    { kind: 'linux', id: 'diff', label: 'diff 命令手册' },
  ],
  'html-to-jsx': [
    { kind: 'reference', id: 'react', label: 'React 速查表' },
    { kind: 'reference', id: 'html', label: 'HTML 速查表' },
  ],
  'html-formatter': [{ kind: 'reference', id: 'html', label: 'HTML 速查表' }],
  'string-inspector': [{ kind: 'linux', id: 'dos2unix', label: 'dos2unix 命令手册' }],
  'protobuf-hex': [{ kind: 'linux', id: 'hexdump', label: 'hexdump 命令手册' }],
  'xpath-tester': [{ kind: 'reference', id: 'xpath', label: 'XPath 速查表' }],
}

const REFERENCE_LINKS: Record<string, CrossLink[]> = {
  docker: [{ kind: 'tool', id: 'docker-compose-conv', label: 'Docker Compose 转换' }],
  'docker-compose': [{ kind: 'tool', id: 'docker-compose-conv', label: 'Docker Compose 转换' }],
  regex: [{ kind: 'tool', id: 'regex-tester', label: '正则实时测试工具' }],
  git: [{ kind: 'tool', id: 'git-cheatsheet', label: 'Git 交互命令生成器' }],
  cron: [
    { kind: 'tool', id: 'cron-parser', label: 'Cron 表达式解析器' },
    { kind: 'linux', id: 'crontab', label: 'crontab 命令手册' },
  ],
  json: [{ kind: 'tool', id: 'json-formatter', label: 'JSON 格式化工具' }],
  yaml: [{ kind: 'tool', id: 'yaml-formatter', label: 'YAML 格式化工具' }],
  toml: [{ kind: 'tool', id: 'toml-json', label: 'TOML / JSON 互转' }],
  markdown: [{ kind: 'tool', id: 'markdown-preview', label: 'Markdown 实时预览' }],
  curl: [
    { kind: 'tool', id: 'curl-converter', label: 'cURL 转代码工具' },
    { kind: 'linux', id: 'curl', label: 'curl 命令手册' },
  ],
  nginx: [{ kind: 'tool', id: 'nginx-config', label: 'Nginx 配置生成器' }],
  mysql: [{ kind: 'tool', id: 'sql-formatter', label: 'SQL 格式化工具' }],
  postgres: [{ kind: 'tool', id: 'sql-formatter', label: 'SQL 格式化工具' }],
  bash: [{ kind: 'linux', id: 'grep', label: 'Linux 命令手册' }],
  'http-status-code': [{ kind: 'tool', id: 'http-status', label: 'HTTP 状态码查询' }],
  html: [
    { kind: 'tool', id: 'html-formatter', label: 'HTML 格式化与压缩' },
    { kind: 'tool', id: 'html-to-jsx', label: 'HTML / SVG 转 JSX' },
  ],
  react: [{ kind: 'tool', id: 'html-to-jsx', label: 'HTML / SVG 转 JSX' }],
  xpath: [{ kind: 'tool', id: 'xpath-tester', label: 'XPath 实时查询工具' }],
}

const LINUX_LINKS: Record<string, CrossLink[]> = {
  chmod: [{ kind: 'tool', id: 'chmod-calculator', label: 'Chmod 权限计算器' }],
  crontab: [
    { kind: 'tool', id: 'cron-parser', label: 'Cron 表达式解析器' },
    { kind: 'reference', id: 'cron', label: 'Cron 速查表' },
  ],
  curl: [
    { kind: 'tool', id: 'curl-converter', label: 'cURL 转代码工具' },
    { kind: 'reference', id: 'curl', label: 'cURL 速查表' },
  ],
  grep: [{ kind: 'tool', id: 'regex-tester', label: '正则测试工具' }],
  dig: [{ kind: 'tool', id: 'dns-lookup', label: 'DNS 在线查询' }],
  nslookup: [{ kind: 'tool', id: 'dns-lookup', label: 'DNS 在线查询' }],
  ip: [{ kind: 'tool', id: 'ip-subnet', label: 'IP 子网计算器' }],
  base64: [{ kind: 'tool', id: 'base64', label: 'Base64 编解码工具' }],
  jq: [
    { kind: 'tool', id: 'json-formatter', label: 'JSON 格式化工具' },
    { kind: 'tool', id: 'json-path', label: 'JSONPath 查询工具' },
  ],
  openssl: [
    { kind: 'tool', id: 'x509-parser', label: 'X.509 证书解析' },
    { kind: 'tool', id: 'ssl-checker', label: 'SSL 证书检测' },
  ],
  ssh: [{ kind: 'tool', id: 'ssh-key', label: 'SSH 密钥生成器' }],
  'ssh-keygen': [{ kind: 'tool', id: 'ssh-key', label: 'SSH 密钥生成器' }],
  lsof: [{ kind: 'tool', id: 'port-reference', label: '常用端口查询' }],
  ss: [{ kind: 'tool', id: 'port-reference', label: '常用端口查询' }],
  sha256sum: [{ kind: 'tool', id: 'hash-calculator', label: 'Hash 哈希计算器' }],
  md5sum: [{ kind: 'tool', id: 'hash-calculator', label: 'Hash 哈希计算器' }],
  tar: [{ kind: 'reference', id: 'tar', label: 'tar 速查表' }],
  gzip: [{ kind: 'tool', id: 'gzip-compress', label: 'GZIP / Deflate 压缩解压' }],
  gunzip: [{ kind: 'tool', id: 'gzip-compress', label: 'GZIP / Deflate 压缩解压' }],
  dos2unix: [{ kind: 'tool', id: 'string-inspector', label: '字符串深度检测' }],
  hexdump: [{ kind: 'tool', id: 'protobuf-hex', label: 'Protobuf 解码 & Hex 查看' }],
  comm: [{ kind: 'tool', id: 'list-comparer', label: '列表集合对比' }],
}

export function getCrossLinks(kind: ItemKind, id: string): CrossLink[] {
  if (kind === 'tool') return TOOL_LINKS[id] ?? []
  if (kind === 'reference') return REFERENCE_LINKS[id] ?? []
  return LINUX_LINKS[id] ?? []
}

export function getItemHref(kind: ItemKind, id: string): string {
  if (kind === 'tool') return `/tools/${id}`
  if (kind === 'reference') return `/reference/${encodeURIComponent(id)}`
  return `/linux/${encodeURIComponent(id)}`
}
