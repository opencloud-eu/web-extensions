import { test, Page, expect } from '@playwright/test'
import { Library, THREE_MONTHS, createLibrary, openTimeline, tile } from './library'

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
  await page.goto('/photos/statistics')
})

test.afterEach(async () => {
  await page.context().close()
})

test('summarizes the library', async () => {
  await expect(page.getByText('The photo library could not be loaded.')).toBeHidden()
  await expect(page.getByRole('group', { name: 'Photos taken per month' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pixel 4a' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cam One' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cam Two' })).toBeVisible()
  await expect(page.getByText('No camera metadata yet.')).toBeHidden()
})

test('a camera narrows the timeline', async () => {
  await page.getByRole('button', { name: 'Cam One' }).click()

  await expect(page).toHaveURL(/\/photos\/timeline\?.*filter=/)
  const chip = page.getByRole('button', { name: 'Remove filter' })
  await expect(chip).toContainText('Camera: Cam One')
  await expect(page.getByText('2 photos', { exact: true })).toBeVisible()
  await expect(tile(page, 'aug-22.jpg')).toBeVisible()
  await expect(tile(page, 'jul-15.jpg')).toBeHidden()

  await chip.click()
  await expect(chip).toBeHidden()
  await expect(page).not.toHaveURL(/filter=/)
  await expect(tile(page, 'jul-15.jpg')).toBeVisible()
})

test('a month of the chart opens the timeline at that month', async () => {
  await page.getByRole('button', { name: /^Jul 2023/ }).click()

  await expect(page).toHaveURL(/\/photos\/timeline\?.*date=2023-07/)
  await expect(tile(page, 'jul-15.jpg')).toBeVisible()
})

test('the chart works by keyboard', async () => {
  await page.getByRole('button', { name: /^May 2022/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('button', { name: /^Jul 2023/ })).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/photos\/timeline\?.*date=2023-07/)
})

test('the calendar jumps to a day in the timeline', async () => {
  // the calendar opens on the year of the newest photo
  await expect(page.getByTestId('calendar-year')).toHaveText('2023')
  await expect(page.getByRole('button', { name: 'Next year' })).toBeDisabled()

  await page.getByRole('button', { name: 'Previous year' }).click()
  await expect(page.getByTestId('calendar-year')).toHaveText('2022')
  await expect(page.getByRole('button', { name: /May 1, 2022/ })).toBeVisible()
  await page.getByRole('button', { name: 'Next year' }).click()

  await page.getByRole('button', { name: /August 20, 2023/ }).click()
  await expect(page).toHaveURL(/\/photos\/timeline\?.*date=2023-08-20/)
  await expect(tile(page, 'lichtenstein.jpg')).toBeVisible()
})
