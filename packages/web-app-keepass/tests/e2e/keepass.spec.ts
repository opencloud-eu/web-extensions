import { test, Page, expect } from '@playwright/test'
import { FilesAppBar } from '../../../../support/pages/filesAppBarActions'
import { FilesPage } from '../../../../support/pages/filesPage'
import { KeepassPage } from '../../../../support/pages/keepassPage'
import { loginAsUser, logout } from '../../../../support/helpers/authHelper'
import { createRandomUser } from '../../../../support/helpers/api/apiHelper'

const password = 'test'

let userPage: Page

test.beforeEach(async ({ browser }) => {
  const user = await createRandomUser()
  userPage = (await loginAsUser(browser, user.username, user.password)).page
})

test.afterEach(async () => {
  await logout(userPage)
})

async function openDatabase(file: string) {
  await new FilesAppBar(userPage).uploadFile(file)
  await new FilesPage(userPage).getResourceNameSelector(file).click()
  await expect(userPage).toHaveURL(/keepass/)
  return new KeepassPage(userPage)
}

test('open a database that derives its key with Argon2', async () => {
  const keepass = await openDatabase('passwords-argon2.kdbx')
  await keepass.unlock(password)

  await expect(keepass.databaseName).toHaveText('E2E Passwords')
  await expect(keepass.getGroup('Internet')).toBeVisible()
  await expect(keepass.getGroup('Banking')).toBeVisible()

  await keepass.getGroup('Mail').click()
  await expect(keepass.entryTitles).toHaveText(['Mailbox'])

  const entry = keepass.getEntry('Mailbox')
  await expect(entry).toContainText('alice@example.org')
  await expect(entry).not.toContainText('correct horse battery staple')

  await entry.getByRole('button', { name: 'Show password' }).click()
  await expect(entry).toContainText('correct horse battery staple')
})

test('open a database that derives its key with AES', async () => {
  const keepass = await openDatabase('passwords-aes.kdbx')
  await keepass.unlock(password)

  await keepass.getGroup('Servers').click()
  await expect(keepass.entryTitles).toHaveText(['Web server'])

  const entry = keepass.getEntry('Web server')
  await entry.getByRole('button', { name: 'Show password' }).click()
  await expect(entry).toContainText('server-password')
})

test('keep the database locked with a wrong password', async () => {
  const keepass = await openDatabase('passwords-argon2.kdbx')
  await keepass.unlock('wrong-password')

  await expect(userPage.getByText('Wrong password')).toBeVisible()
  await expect(keepass.groups).toBeHidden()
})
