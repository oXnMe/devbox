import { test, expect } from '@playwright/test'
import { blockExternal, collectPageErrors, mockApi } from './helpers'

test.describe('DevBox 三合一工作台核心流程', () => {
  test.beforeEach(async ({ page }) => {
    await blockExternal(page)
    await mockApi(page)
  })

  test('首页渲染与三大板块展示', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '开发者工作台' })).toBeVisible()
    await expect(page.getByText('常用在线工具')).toBeVisible()
    await expect(page.getByText('开发速查表 (Reference)')).toBeVisible()
    await expect(page.getByText('高频 Linux 命令')).toBeVisible()
    expect(errors).toEqual([])
  })

  test('开发速查表浏览与详情页渲染', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/reference')
    await expect(page.getByRole('heading', { name: '开发速查表' })).toBeVisible()
    await page.getByPlaceholder('筛选语言、框架或工具...').fill('docker')
    await page.getByRole('link', { name: /Docker/ }).first().click()
    await expect(page.getByTestId('reference-detail')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Docker')
    expect(errors).toEqual([])
  })

  test('Linux 命令手册检索与详情页渲染', async ({ page }) => {
    const errors = collectPageErrors(page)
    await page.goto('/linux')
    await expect(page.getByRole('heading', { name: 'Linux 命令手册' })).toBeVisible()
    await page.getByPlaceholder(/搜索命令名或中文用途/).fill('tar')
    await page.getByRole('link', { name: /^tar/ }).first().click()
    await expect(page.getByTestId('linux-detail')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('tar')
    expect(errors).toEqual([])
  })

  test('全局 Cmd+K 命令面板跨库检索与智能识别', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '打开全局搜索' }).click()
    const dialog = page.getByRole('dialog', { name: '全局命令搜索' })
    await expect(dialog).toBeVisible()
    const searchInput = dialog.getByPlaceholder(/搜索 \d+ 个工具/)
    await searchInput.fill('chmod')
    await expect(dialog.getByText('chmod', { exact: true }).first()).toBeVisible()

    // 智能识别测试：粘贴 JWT Token 自动推荐 JWT 解析
    await searchInput.fill(
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
    )
    await expect(dialog.getByTestId('smart-detect-section')).toBeVisible()
    await expect(dialog.getByTestId('smart-detect-section')).toContainText('JWT Token')
  })
})
