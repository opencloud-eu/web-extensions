import * as kdbxweb from 'kdbxweb'
import type { TreeNode } from './tree'

export interface KeepassEntry {
  id: string
  title: string
  username: string
  url: string
  password: kdbxweb.KdbxEntryField | undefined
}

export interface KeepassGroup extends TreeNode {
  children: KeepassGroup[]
  entries: KeepassEntry[]
}

export function fieldToText(field: kdbxweb.KdbxEntryField | undefined) {
  if (!field) {
    return ''
  }
  return typeof field === 'string' ? field : field.getText()
}

function toEntry(entry: kdbxweb.KdbxEntry): KeepassEntry {
  return {
    id: entry.uuid.id,
    title: fieldToText(entry.fields.get('Title')),
    username: fieldToText(entry.fields.get('UserName')),
    url: fieldToText(entry.fields.get('URL')),
    password: entry.fields.get('Password')
  }
}

function toGroup(group: kdbxweb.KdbxGroup, recycleBinId: string | undefined): KeepassGroup {
  return {
    id: group.uuid.id,
    label: group.name || '',
    icon: group.uuid.id === recycleBinId ? 'delete-bin' : 'folder',
    children: group.groups.map((child) => toGroup(child, recycleBinId)),
    entries: group.entries.map(toEntry)
  }
}

export function getGroups(database: kdbxweb.Kdbx): KeepassGroup[] {
  const recycleBinId = database.meta.recycleBinEnabled
    ? database.meta.recycleBinUuid?.id
    : undefined
  return database.groups.map((group) => toGroup(group, recycleBinId))
}

export function countEntries(groups: KeepassGroup[]): number {
  return groups.reduce((sum, group) => {
    return sum + group.entries.length + countEntries(group.children)
  }, 0)
}

export function countSubgroups(groups: KeepassGroup[]): number {
  return groups.reduce((sum, group) => {
    return sum + group.children.length + countSubgroups(group.children)
  }, 0)
}

export class UnsupportedBrowserError extends Error {}

// minimal module that only validates when the browser knows the SIMD value type
const SIMD_PROBE = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x05, 0x01, 0x60, 0x01, 0x7b, 0x00, 0x03,
  0x02, 0x01, 0x00, 0x0a, 0x07, 0x01, 0x05, 0x00, 0x20, 0x00, 0x1a, 0x0b
])

// the Argon2 runtime is only needed for databases that derive their key with it, and needs SIMD
export function setupArgon2() {
  kdbxweb.CryptoEngine.setArgon2Impl(
    async (password, salt, memory, iterations, length, parallelism, type, version) => {
      if (!WebAssembly.validate(SIMD_PROBE)) {
        throw new UnsupportedBrowserError('WebAssembly SIMD is not available')
      }
      const { hashInWorker } = await import('./argon2')
      return hashInWorker({
        password,
        salt,
        memory,
        iterations,
        length,
        parallelism,
        type,
        version
      })
    }
  )
}

export function isInvalidKeyError(error: unknown) {
  return error instanceof kdbxweb.KdbxError && error.code === kdbxweb.Consts.ErrorCodes.InvalidKey
}

export function isWebUrl(url: string) {
  return /^https?:\/\//i.test(url)
}
