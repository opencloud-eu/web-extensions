import { test, Page, expect } from '@playwright/test'
import { Library, THREE_MONTHS, createLibrary, lightbox, openTimeline, tile } from './library'

// indexing the uploads takes a while on a busy server
test.setTimeout(120000)
// the tests only read the library, so they share it
test.describe.configure({ mode: 'default' })

let library: Library
let page: Page

test.beforeAll(async () => {
  library = await createLibrary(THREE_MONTHS)
})

test.beforeEach(async ({ browser }) => {
  page = await openTimeline(browser, library)
})

test.afterEach(async () => {
  await page.context().close()
})

test('opens a photo and closes it again', async () => {
  await tile(page, 'aug-21.jpg').click()
  await expect(lightbox(page, 'aug-21.jpg')).toBeVisible()
  await expect(page).toHaveURL(/photo=/)
  await expect(page).toHaveURL(/date=2023-08-21/)

  await lightbox(page, 'aug-21.jpg').getByRole('button', { name: 'Close' }).click()
  await expect(lightbox(page, 'aug-21.jpg')).toBeHidden()
  await expect(page).not.toHaveURL(/photo=/)

  await page.reload()
  await expect(tile(page, 'aug-21.jpg')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('steps through the photos across months', async () => {
  await tile(page, 'aug-22.jpg').click()
  const newest = lightbox(page, 'aug-22.jpg')
  await expect(newest.getByRole('button', { name: 'Previous photo' })).toBeHidden()

  await newest.getByRole('button', { name: 'Next photo' }).click()
  await expect(lightbox(page, 'aug-21.jpg')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(lightbox(page, 'lichtenstein.jpg')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(lightbox(page, 'jul-15.jpg')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  const oldest = lightbox(page, 'may-2022.jpg')
  await expect(oldest).toBeVisible()
  await expect(oldest.getByRole('button', { name: 'Next photo' })).toBeHidden()

  await page.keyboard.press('ArrowLeft')
  await expect(lightbox(page, 'jul-14.jpg')).toBeVisible()
})

test('downloads the open photo', async () => {
  await tile(page, 'aug-21.jpg').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    lightbox(page, 'aug-21.jpg').getByRole('button', { name: 'Download' }).click()
  ])
  expect(download.suggestedFilename()).toBe('aug-21.jpg')
  await expect(lightbox(page, 'aug-21.jpg')).toBeVisible()
})

test('a drag slides to the neighboring photo', async () => {
  await tile(page, 'aug-22.jpg').click()
  await expect(lightbox(page, 'aug-22.jpg')).toBeVisible()
  const { width, height } = page.viewportSize()

  async function drag(by: number) {
    await page.mouse.move(width / 2, height / 2)
    await page.mouse.down()
    await page.mouse.move(width / 2 + by, height / 2, { steps: 10 })
    await page.mouse.up()
  }

  await drag(-width / 2)
  await expect(lightbox(page, 'aug-21.jpg')).toBeVisible()

  await drag(-40)
  await page.waitForTimeout(400)
  await expect(lightbox(page, 'aug-21.jpg')).toBeVisible()

  await drag(width / 2)
  await expect(lightbox(page, 'aug-22.jpg')).toBeVisible()

  // the newest photo has nothing before it, the drag springs back
  await drag(width / 2)
  await page.waitForTimeout(400)
  await expect(lightbox(page, 'aug-22.jpg')).toBeVisible()
})

test('a reload keeps the photo open and Back closes it', async () => {
  await tile(page, 'jul-15.jpg').click()
  await expect(lightbox(page, 'jul-15.jpg')).toBeVisible()

  await page.reload()
  await expect(lightbox(page, 'jul-15.jpg')).toBeVisible()

  await page.goBack()
  await expect(lightbox(page, 'jul-15.jpg')).toBeHidden()
  await expect(page).toHaveURL(/\/photos\/timeline/)
  await expect(page).not.toHaveURL(/photo=/)
  await expect(tile(page, 'jul-15.jpg')).toBeVisible()
})

test('closing after a reload stays on the timeline', async () => {
  await tile(page, 'jul-15.jpg').click()
  await expect(lightbox(page, 'jul-15.jpg')).toBeVisible()
  await page.reload()
  await expect(lightbox(page, 'jul-15.jpg')).toBeVisible()
  await page.reload()
  await expect(lightbox(page, 'jul-15.jpg')).toBeVisible()

  await page.keyboard.press('Escape')

  await expect(lightbox(page, 'jul-15.jpg')).toBeHidden()
  await expect(tile(page, 'jul-15.jpg')).toBeVisible()
  await expect(page).toHaveURL(/\/photos\/timeline/)
  await expect(page).not.toHaveURL(/photo=/)
})

test('Space presses the focused button instead of starting the slideshow', async () => {
  await tile(page, 'aug-21.jpg').click()
  const dialog = lightbox(page, 'aug-21.jpg')
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: 'Close' }).focus()
  await page.keyboard.press('Space')

  await expect(dialog).toBeHidden()
})

test('the keyboard zooms in and offers the original', async () => {
  await tile(page, 'aug-21.jpg').click()
  const dialog = lightbox(page, 'aug-21.jpg')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: /Load original/ })).toBeHidden()

  await page.keyboard.press('+')
  const loadOriginal = dialog.getByRole('button', { name: /Load original/ })
  await expect(loadOriginal).toBeVisible()

  await page.keyboard.press('0')
  await expect(loadOriginal).toBeHidden()
})

test('the slideshow moves on to the next photo', async () => {
  await tile(page, 'aug-22.jpg').click()
  const dialog = lightbox(page, 'aug-22.jpg')
  await dialog.getByRole('button', { name: 'Start slideshow' }).click()
  await expect(dialog.getByRole('button', { name: 'Pause slideshow' })).toBeVisible()

  await expect(lightbox(page, 'aug-21.jpg')).toBeVisible({ timeout: 15000 })

  await page.keyboard.press('Space')
  await expect(
    lightbox(page, 'aug-21.jpg').getByRole('button', { name: 'Start slideshow' })
  ).toBeVisible()
})
