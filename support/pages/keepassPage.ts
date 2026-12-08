import { Locator, Page } from '@playwright/test'

export class KeepassPage {
  readonly page: Page
  readonly passwordInput: Locator
  readonly unlockBtn: Locator
  readonly databaseName: Locator
  readonly groups: Locator
  readonly entryTitles: Locator

  constructor(page: Page) {
    this.page = page
    this.passwordInput = this.page.locator('.unlock-form input[type="password"]')
    this.unlockBtn = this.page.locator('.unlock-form-submit')
    this.databaseName = this.page.locator('.database-view-name')
    this.groups = this.page.getByRole('tree', { name: 'Groups' })
    this.entryTitles = this.page.locator('.entry-list-title')
  }

  getGroup(name: string): Locator {
    return this.groups.getByRole('treeitem', { name })
  }

  getEntry(title: string): Locator {
    return this.page.locator('.entry-list tbody tr', { hasText: title })
  }

  async unlock(password: string) {
    await this.passwordInput.fill(password)
    await this.unlockBtn.click()
  }
}
