import { describe, it, expect } from 'vitest'
import {
  cleanUpstreamMarkdown,
  normalizeSetextHeadings,
  parseLinuxCommandDoc,
  parseReferenceDoc,
  parseReferenceReadmeCategories,
} from '@core/docs-parser'

describe('docs-parser', () => {
  it('strips rehype comments and ignored blocks cleanly', () => {
    const raw = [
      'Title',
      '<!--rehype:ignore:start-->',
      'sponsor banner',
      '<!--rehype:ignore:end-->',
      'Body <!--rehype:class=foo-->',
    ].join('\n')
    expect(cleanUpstreamMarkdown(raw)).toBe('Title\n\nBody')
  })

  it('converts setext headings while preserving fenced code blocks', () => {
    const md = [
      'Docker 备忘清单',
      '===',
      '',
      '入门',
      '----',
      '```sh',
      'foo',
      '---',
      '```',
    ].join('\n')
    const out = normalizeSetextHeadings(md)
    expect(out).toContain('# Docker 备忘清单')
    expect(out).toContain('## 入门')
    expect(out).toContain('foo\n---')
  })

  it('parses reference README categories and ignores sponsor section', () => {
    const readme = [
      '# Quick Reference',
      '## 赞助支持',
      '[foo](./docs/ignored.md)',
      '## 编程',
      '- [TypeScript](./docs/typescript.md)',
      '- [Python](./docs/python.md)',
      '## 其它',
      '- [Misc](./docs/misc.md)',
    ].join('\n')
    const map = parseReferenceReadmeCategories(readme)
    expect(map.has('ignored')).toBe(false)
    expect(map.get('typescript')).toBe('编程')
    expect(map.get('python')).toBe('编程')
    expect(map.get('misc')).toBe('其他')
  })

  it('parses reference doc into sections and cards', () => {
    const md = [
      'Docker 备忘清单',
      '===',
      '',
      '这是 [Docker](https://docs.docker.com) 快速参考清单。',
      '',
      '容器管理',
      '----',
      '### 启动容器',
      '```sh',
      'docker run -d nginx',
      '```',
      '### 查看状态',
      '`docker ps -a`',
    ].join('\n')
    const parsed = parseReferenceDoc('docker', md, 'Docker')
    expect(parsed.title).toBe('Docker 备忘清单')
    expect(parsed.description).toContain('Docker')
    expect(parsed.category).toBe('Docker')
    expect(parsed.sections).toHaveLength(1)
    expect(parsed.sections[0].title).toBe('容器管理')
    expect(parsed.sections[0].cards).toHaveLength(2)
    expect(parsed.sections[0].cards[0].title).toBe('启动容器')
  })

  it('parses linux command doc with summary, syntax, and sections', () => {
    const md = [
      'tar',
      '===',
      '',
      '将许多文件一起保存至一个单独的归档。',
      '',
      '## 补充说明',
      '打包和压缩工具。',
      '',
      '### 语法',
      '```shell',
      'tar [选项...] [FILE]...',
      '```',
      '',
      '### 实例',
      '```shell',
      'tar -czvf archive.tar.gz dir/',
      '```',
    ].join('\n')
    const parsed = parseLinuxCommandDoc('tar', md)
    expect(parsed.name).toBe('tar')
    expect(parsed.summary).toBe('将许多文件一起保存至一个单独的归档。')
    expect(parsed.syntax).toBe('tar [选项...] [FILE]...')
    expect(parsed.sections.map((s) => s.title)).toEqual(['补充说明', '语法', '实例'])
  })
})
