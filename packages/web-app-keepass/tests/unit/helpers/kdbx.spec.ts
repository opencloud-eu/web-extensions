import * as kdbxweb from 'kdbxweb'
import {
  countEntries,
  countSubgroups,
  fieldToText,
  getGroups,
  isInvalidKeyError,
  isWebUrl
} from '../../../src/helpers/kdbx'

function createDatabase() {
  const credentials = new kdbxweb.Credentials(kdbxweb.ProtectedValue.fromString('secret'))
  const database = kdbxweb.Kdbx.create(credentials, 'Passwords')
  const mail = database.createGroup(database.getDefaultGroup(), 'Mail')
  const entry = database.createEntry(mail)
  entry.fields.set('Title', 'Mailbox')
  entry.fields.set('UserName', 'alice')
  entry.fields.set('URL', 'https://mail.example.org')
  entry.fields.set('Password', kdbxweb.ProtectedValue.fromString('pa55word'))
  return database
}

describe('kdbx helpers', () => {
  describe('getGroups', () => {
    it('maps the groups of the database to a tree', () => {
      const [root] = getGroups(createDatabase())

      expect(root.label).toBe('Passwords')
      expect(root.children.map(({ label }) => label)).toContain('Mail')
    })

    it('marks the recycle bin with its own icon', () => {
      const database = createDatabase()
      database.createRecycleBin()
      const [root] = getGroups(database)

      const icons = root.children.map(({ icon }) => icon)
      expect(icons.filter((icon) => icon === 'delete-bin')).toHaveLength(1)
      expect(root.children.find(({ label }) => label === 'Mail').icon).toBe('folder')
    })

    it('maps the fields of the entries', () => {
      const [root] = getGroups(createDatabase())
      const [entry] = root.children.find(({ label }) => label === 'Mail').entries

      expect(entry).toMatchObject({
        title: 'Mailbox',
        username: 'alice',
        url: 'https://mail.example.org'
      })
      expect(fieldToText(entry.password)).toBe('pa55word')
    })
  })

  describe('countEntries', () => {
    it('counts the entries of all groups', () => {
      const database = createDatabase()
      database.createEntry(database.getDefaultGroup())

      expect(countEntries(getGroups(database))).toBe(2)
    })
  })

  describe('countSubgroups', () => {
    it('counts the groups below the root', () => {
      const database = createDatabase()
      const subgroupCount = database.getDefaultGroup().groups.length
      database.createGroup(database.getDefaultGroup().groups[0], 'Nested')

      expect(countSubgroups(getGroups(database))).toBe(subgroupCount + 1)
    })
  })

  describe('fieldToText', () => {
    it('returns an empty text for a missing field', () => {
      expect(fieldToText(undefined)).toBe('')
    })
  })

  describe('isInvalidKeyError', () => {
    it('only is true for the invalid key error of kdbxweb', () => {
      const { ErrorCodes } = kdbxweb.Consts
      expect(isInvalidKeyError(new kdbxweb.KdbxError(ErrorCodes.InvalidKey))).toBe(true)
      expect(isInvalidKeyError(new kdbxweb.KdbxError(ErrorCodes.BadSignature))).toBe(false)
      expect(isInvalidKeyError(new Error('InvalidKey'))).toBe(false)
    })
  })

  describe('isWebUrl', () => {
    it.each([
      ['https://example.org', true],
      ['http://example.org', true],
      ['javascript:alert(1)', false],
      ['cmd://firefox', false],
      ['', false]
    ])('%s: %s', (url, expected) => {
      expect(isWebUrl(url)).toBe(expected)
    })
  })
})
