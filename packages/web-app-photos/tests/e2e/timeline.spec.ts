import { test, Page, expect } from '@playwright/test'
import {
  Library,
  THREE_MONTHS,
  createLibrary,
  dayHeading,
  openTimeline,
  synthetic,
  tile
} from './library'

// indexing the uploads takes a while on a busy server
test.setTimeout(120000)
// the tests of a file only read their library, so they share it
test.describe.configure({ mode: 'default' })

test.describe('timeline', () => {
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

  test('lists the photos by day, newest first', async () => {
    await expect(dayHeading(page, /August 22, 2023/)).toBeVisible()
    await expect(dayHeading(page, /July 15, 2023/)).toBeVisible()
    await expect(dayHeading(page, /May 1, 2022/)).toBeVisible()

    await expect(page.getByRole('button', { name: /\.jpg$/ })).toHaveCount(6)
    const names = await page
      .getByRole('button', { name: /\.jpg$/ })
      .evaluateAll((tiles) => tiles.map((el) => el.getAttribute('aria-label')))
    expect(names).toEqual([
      'aug-22.jpg',
      'aug-21.jpg',
      'lichtenstein.jpg',
      'jul-15.jpg',
      'jul-14.jpg',
      'may-2022.jpg'
    ])
  })

  test('a link with a day jumps to that day', async () => {
    await page.setViewportSize({ width: 600, height: 400 })
    await page.goto('/photos/timeline?date=2022-05-01')

    await expect(tile(page, 'may-2022.jpg')).toBeInViewport()
    await expect(tile(page, 'aug-22.jpg')).not.toBeInViewport()
  })

  test('the URL follows the day at the top while scrolling', async () => {
    await page.setViewportSize({ width: 600, height: 400 })
    await page.goto('/photos/timeline')
    await expect(tile(page, 'aug-22.jpg')).toBeVisible()

    await tile(page, 'jul-15.jpg').scrollIntoViewIfNeeded()
    await page.mouse.move(300, 300)
    await page.mouse.wheel(0, 200)

    await expect(page).toHaveURL(/date=2023-\d{2}-\d{2}/)
  })

  test('the month rail moves through the months by keyboard', async () => {
    await page.setViewportSize({ width: 600, height: 400 })
    await page.goto('/photos/timeline')
    const rail = page.getByRole('slider', { name: 'Jump to month' })
    await expect(rail).toHaveAttribute('aria-valuetext', 'August 2023')
    await expect(tile(page, 'aug-22.jpg')).toBeVisible()

    await rail.focus()
    await page.keyboard.press('End')
    await expect(tile(page, 'may-2022.jpg')).toBeInViewport()

    await page.keyboard.press('Home')
    await expect(tile(page, 'aug-22.jpg')).toBeInViewport()
    await expect(rail).toHaveAttribute('aria-valuetext', 'August 2023')
  })
})

/** this day of the year in an earlier year, null where that year has no such day */
function anniversary(yearsAgo: number): Date | null {
  const today = new Date()
  const date = new Date(today.getFullYear() - yearsAgo, today.getMonth(), today.getDate(), 10)
  return date.getMonth() === today.getMonth() ? date : null
}

test.describe('timeline around today', () => {
  const anniversaries = [1, 2, 3, 4, 5, 6, 7, 8]
    .map((yearsAgo) => ({ yearsAgo, taken: anniversary(yearsAgo) }))
    .filter(({ taken }) => taken !== null)
    .slice(0, 4)
  const nextYear = new Date().getFullYear() + 1

  let library: Library
  let page: Page

  test.beforeAll(async () => {
    library = await createLibrary([
      ...anniversaries.map(({ yearsAgo, taken }) =>
        synthetic(`${yearsAgo}-years-ago.jpg`, { taken, camera: 'Cam One' })
      ),
      synthetic('next-year.jpg', { taken: new Date(nextYear, 0, 15, 10), gradient: 'haze' })
    ])
  })

  test.beforeEach(async ({ browser }) => {
    page = await openTimeline(browser, library)
  })

  test.afterEach(async () => {
    await page.context().close()
  })

  test('remembers the photos taken on this day in earlier years', async () => {
    const memories = page.getByRole('region', { name: 'Memories' })
    await expect(memories).toContainText('On this day, over the years')
    await expect(memories).toContainText(`${anniversaries[0].yearsAgo} year`)

    const oldest = `${anniversaries[3].yearsAgo}-years-ago.jpg`
    await page.setViewportSize({ width: 600, height: 400 })
    await memories.getByRole('button', { name: `Show ${oldest} in the timeline` }).click()

    await expect(tile(page, oldest)).toBeInViewport()
  })

  test('shows a photo dated in the future', async () => {
    await expect(dayHeading(page, new RegExp(`January 15, ${nextYear}`))).toBeVisible()
    await expect(tile(page, 'next-year.jpg')).toBeVisible()
  })
})
