import { expect, Locator, Page } from '@playwright/test'

export class BpmnPage {
  readonly page: Page
  readonly canvas: Locator
  readonly toolbar: Locator
  readonly closeBtn: Locator

  constructor(page: Page) {
    this.page = page
    this.canvas = this.page.locator('.bpmn-canvas')
    this.toolbar = this.page.locator('.bpmn-toolbar')
    this.closeBtn = this.page.locator('#app-top-bar-close')
  }

  async addTask() {
    await this.page.locator('.djs-palette .entry[data-action="create.task"]').click()
    await this.canvas.click({ position: { x: 400, y: 300 } })
    const label = this.canvas.locator('.djs-direct-editing-content')
    await label.fill('Task')
    await label.press('Enter')
    await expect(this.canvas.locator('.djs-shape[data-element-id^="Activity_"]')).toContainText(
      'Task'
    )
  }

  async save() {
    const waitRespPromise = this.page.waitForResponse(
      (resp) =>
        resp.url().endsWith('bpmn') && resp.status() === 204 && resp.request().method() === 'PUT'
    )

    await this.page.keyboard.press('Control+s')
    await waitRespPromise
  }

  async close() {
    await this.closeBtn.click()
  }
}
