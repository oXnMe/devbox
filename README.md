# DevBox

统一开发者工作台：集成 **188 个在线开发工具**、**212 篇开发速查表** 与 **624 个 Linux 命令手册**，采用克制现代工具风（Linear / Raycast / Vercel）重新设计 UI 与交互，支持系统/浅色/深色主题、`⌘K` 全局跨库检索与剪贴板/粘贴内容智能识别，部署在单一 Cloudflare Workers（`[assets]` + Hono API + KV + Workers AI）。

## 核心特性

- **三大模块合一**：
  - **在线工具（188）**：格式化、编解码、加密安全、正则、文本处理、颜色设计、网络 HTTP、时间日期、图片媒体、生成器、DevOps、AI 增强（涵盖 GZIP/Deflate 压缩解压、Protobuf Raw 解码 & Hex Dump、Base32/58/85、Query String ↔ JSON、HTML/SVG 转 JSX、HTML 格式化、XPath 实时查询、列表集合对比、字符串隐藏字符与 Unicode 深度检测等），绝大多数纯浏览器本地处理。
  - **开发速查表（212）**：多栏 Bento 速查卡片网格、代码块语法高亮与一键复制、右侧粘性目录导航。
  - **Linux 命令手册（624）**：中英双语实时检索、字母索引、语法签名一键复制与参数/实例分节排版。
- **统一工作流**：
  - 全局 `⌘K` / `Ctrl+K` 命令面板一次检索全部 **1,024** 条资源（支持 `Tab` 快速切换范围），并内置 **智能识别（Smart Detection）**：粘贴或一键读取剪贴板中的 JWT、时间戳、JSON、颜色、MAC/IP/CIDR、Cron、cURL、GZIP Base64、零宽字符等，即时预览并直达对应工具。
  - 跨模块双向关联（如 Docker Compose 工具 ↔ Docker 速查表、Chmod 计算器 ↔ `chmod` 命令手册、正则测试 ↔ 正则速查表）。
  - 跨模块置顶收藏与最近访问记录。
- **构建期静态分片（Cloudflare Workers Free 友好）**：
  - OUI（54,684 条 → 1,036 分片）、Figlet（332 字体）、Emoji（1,870 条）、Reference（212 篇）、Linux（624 篇）全部在构建期生成至 `public/data/`，不入库、不进首屏包，运行时按需缓存直出。
- **零敏感配置自动部署**：
  - 公开仓库不含个人域名、KV ID 或 API Token；通过 GitHub Actions Secrets 自动部署，并每周定时同步上游 `reference` 与 `linux-command` 文档更新。

## 本地开发

要求 **Node.js >= 22.13** 与 **pnpm >= 12.10.0**（项目锁定 `pnpm@12.26.0`）。

```bash
pnpm install
pnpm dev       # 自动生成静态分片与上游文档缓存，启动 Vite (5173)
pnpm api:dev   # 可选：启动本地 Worker API (8788)
```

## 常用脚本

```bash
pnpm data:gen      # 生成 OUI / Figlet / Emoji 与上游文档静态分片
pnpm data:refresh  # 强制拉取上游最新 reference & linux-command 文档
pnpm check         # 全量校验：typecheck + lint + test + meta 审计 + store 检查
pnpm build         # 完整生产构建（输出到 dist/）
pnpm test:e2e      # Playwright 端到端测试
```

## GitHub Actions 自动部署 Secrets

在仓库 **Settings → Secrets and variables → Actions** 中配置以下 Secrets 即可启用 `.github/workflows/deploy.yml`：

| Secret | 必填 | 说明 |
|--------|------|------|
| `CLOUDFLARE_API_TOKEN` | 是 | 拥有 Workers Scripts / KV / Routes / DNS 编辑权限的 Token |
| `CLOUDFLARE_ACCOUNT_ID` | 是 | Cloudflare Account ID |
| `CF_KV_CACHE_ID` | 是 | Workers KV `CACHE` 命名空间 ID |
| `CF_CUSTOM_DOMAIN` | 否 | 自定义域名（留空则仅部署 `.workers.dev`） |
| `CF_WORKER_NAME` | 否 | Worker 名称（默认 `devbox`） |

## 开源致谢与许可说明

本项目以 **MIT License** 开源（详见 [LICENSE](./LICENSE)）。

**MIT 代码与内容来源**（均已保留原始版权声明）：
- [Zoroaaa/it-toolbox](https://github.com/Zoroaaa/it-toolbox)（MIT）
- [jaywcjlove/reference](https://github.com/jaywcjlove/reference)（MIT）
- [jaywcjlove/linux-command](https://github.com/jaywcjlove/linux-command)（MIT）

**功能方向参考**：
- 补齐工具清单时参考了 [CorentinTh/it-tools](https://github.com/CorentinTh/it-tools)（GPL-3.0）的公开工具目录与功能点；所有对应工具均基于 MIT/BSD 许可依赖在 TypeScript + React 下独立重写，未复用其任何源代码。
