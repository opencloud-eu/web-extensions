import { readFileSync } from 'fs'
import path from 'path'
import { Browser, Page, expect } from '@playwright/test'
import { createRandomUser, uploadFile } from '../../../../support/helpers/api/apiHelper'
import { loginAsUser } from '../../../../support/helpers/authHelper'
import { SyntheticPhoto, syntheticPhoto } from '../../../../support/fixtures/photos'

export interface LibraryPhoto {
  name: string
  content: Buffer
}

export interface Library {
  user: { username: string; password: string }
  photos: LibraryPhoto[]
}

export function synthetic(name: string, photo: SyntheticPhoto): LibraryPhoto {
  return { name, content: syntheticPhoto(photo) }
}

/** a real photo, taken with a Pixel 4a on August 20, 2023 */
export const LICHTENSTEIN: LibraryPhoto = {
  name: 'lichtenstein.jpg',
  content: readFileSync(path.resolve('./support/filesForUpload/lichtenstein.jpg'))
}

/**
 * Three months in two years and three cameras, newest first:
 * aug-22, aug-21, lichtenstein | jul-15, jul-14 | may-2022
 */
export const THREE_MONTHS: LibraryPhoto[] = [
  synthetic('aug-22.jpg', {
    taken: new Date(2023, 7, 22, 10),
    gradient: 'sunset',
    camera: 'Cam One',
    fNumber: 1.8,
    iso: 100,
    focalLength: 26
  }),
  synthetic('aug-21.jpg', {
    taken: new Date(2023, 7, 21, 10),
    gradient: 'lake',
    camera: 'Cam One',
    fNumber: 2.8,
    iso: 200,
    focalLength: 50
  }),
  LICHTENSTEIN,
  synthetic('jul-15.jpg', {
    taken: new Date(2023, 6, 15, 10),
    gradient: 'forest',
    camera: 'Cam Two'
  }),
  synthetic('jul-14.jpg', {
    taken: new Date(2023, 6, 14, 10),
    gradient: 'dune',
    camera: 'Cam Two'
  }),
  synthetic('may-2022.jpg', {
    taken: new Date(2022, 4, 1, 10),
    gradient: 'dusk',
    camera: 'Cam Two'
  })
]

/** a new user whose personal space holds the photos */
export async function createLibrary(photos: LibraryPhoto[]): Promise<Library> {
  const user = await createRandomUser()
  for (const photo of photos) {
    await uploadFile(user, photo.name, photo.content)
  }
  return { user, photos }
}

/** the search index learns about uploads asynchronously, so reload until all photos are there */
export async function openTimeline(browser: Browser, library: Library): Promise<Page> {
  const { page } = await loginAsUser(browser, library.user.username, library.user.password)
  await expect(async () => {
    await page.goto('/photos/timeline')
    await expect(page.getByText(`${library.photos.length} photos`, { exact: true })).toBeVisible({
      timeout: 5000
    })
  }).toPass({ timeout: 60000 })
  return page
}

export function tile(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

export function lightbox(page: Page, name: string) {
  return page.getByRole('dialog', { name, exact: true })
}

export function dayHeading(page: Page, day: string | RegExp) {
  return page.getByRole('heading', { name: day })
}
