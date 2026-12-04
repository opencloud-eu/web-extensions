import { test, Page, expect } from '@playwright/test'
import { FilesAppBar } from '../../../../support/pages/filesAppBarActions'
import { loginAsUser, logout } from '../../../../support/helpers/authHelper'
import { createRandomUser } from '../../../../support/helpers/api/apiHelper'

const PHOTO = 'lichtenstein.jpg'

let userPage: Page

/** the search index learns about an upload asynchronously, so reload until the photo is there */
async function openTimelineWithPhoto(page: Page) {
  await expect(async () => {
    await page.goto('/photos/timeline')
    await expect(page.getByRole('button', { name: PHOTO })).toBeVisible({ timeout: 5000 })
  }).toPass({ timeout: 60000 })
}

// indexing an upload takes a while on a busy server
test.setTimeout(120000)

test.beforeEach(async ({ browser }) => {
  const user = await createRandomUser()
  userPage = (await loginAsUser(browser, user.username, user.password)).page
  await new FilesAppBar(userPage).uploadFile(PHOTO)
  await openTimelineWithPhoto(userPage)
})

test.afterEach(async () => {
  await logout(userPage)
})

test('timeline shows an uploaded photo and opens it in the lightbox', async () => {
  await expect(userPage.getByText('August 2023')).toBeVisible()

  await userPage.getByRole('button', { name: PHOTO }).click()
  const lightbox = userPage.getByRole('dialog', { name: PHOTO })
  await expect(lightbox).toBeVisible()

  await lightbox.getByRole('button', { name: 'Close' }).click()
  await expect(lightbox).toBeHidden()
})

test('statistics summarize the library', async () => {
  await userPage.goto('/photos/statistics')

  await expect(userPage.getByText('The photo library could not be loaded.')).toBeHidden()
  await expect(userPage.getByRole('img', { name: 'Photos taken per month' })).toBeVisible()
  await expect(userPage.getByRole('button', { name: 'Pixel 4a' })).toBeVisible()
  await expect(userPage.getByText('No camera metadata yet.')).toBeHidden()
})

test('a camera of the statistics narrows the timeline', async () => {
  await userPage.goto('/photos/statistics')
  await userPage.getByRole('button', { name: 'Pixel 4a' }).click()

  await expect(userPage).toHaveURL(/\/photos\/timeline\?.*filter=/)
  // only the filter travels in the link, its name is looked up from the server
  expect(new URL(userPage.url()).searchParams.has('filterLabel')).toBe(false)
  const chip = userPage.getByRole('button', { name: 'Remove filter' })
  await expect(chip).toContainText('Camera: Pixel 4a')
  await expect(userPage.getByRole('button', { name: PHOTO })).toBeVisible()

  await chip.click()
  await expect(chip).toBeHidden()
  await expect(userPage).not.toHaveURL(/filter=/)
})

test('the name of a filter cannot be set through the link', async () => {
  await userPage.goto('/photos/statistics')
  await userPage.getByRole('button', { name: 'Pixel 4a' }).click()
  await expect(userPage).toHaveURL(/filter=/)

  await userPage.goto(`${userPage.url()}&filterLabel=made-up`)
  const chip = userPage.getByRole('button', { name: 'Remove filter' })
  await expect(chip).toContainText('Camera: Pixel 4a')
  await expect(userPage.getByText('made-up')).toBeHidden()
})

test('the calendar of the statistics jumps to a day in the timeline', async () => {
  await userPage.goto('/photos/statistics')

  // the calendar opens on the year of the newest photo
  await expect(userPage.getByTestId('calendar-year')).toHaveText('2023')
  await expect(userPage.getByRole('button', { name: 'Next year' })).toBeDisabled()

  await userPage.getByRole('button', { name: /August 20, 2023/ }).click()
  await expect(userPage).toHaveURL(/\/photos\/timeline\?.*date=2023-08-20/)
  await expect(userPage.getByRole('button', { name: PHOTO })).toBeVisible()
})
