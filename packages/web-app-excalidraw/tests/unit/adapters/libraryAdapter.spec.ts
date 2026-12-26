import { mock } from 'vitest-mock-extended'
import { HttpError, type FolderResource, type SpaceResource } from '@opencloud-eu/web-client'
import type { WebDAV } from '@opencloud-eu/web-client/webdav'
import type { LibraryItems } from '@excalidraw/excalidraw/types'
import { makeLibraryAdapter } from '../../../src/adapters/libraryAdapter'

const libraryPath = '/.apps/excalidraw/library.excalidrawlib'
const libraryItems = [
  { id: 'item', status: 'unpublished', created: 1, elements: [] }
] as unknown as LibraryItems

describe('library adapter', () => {
  describe('load', () => {
    it('reads the library items from the library file', async () => {
      const { webdav, space, adapter } = getAdapter()
      webdav.getFileContents.mockResolvedValue({
        body: JSON.stringify({ type: 'excalidrawlib', version: 2, libraryItems })
      })

      const result = await adapter.load({ source: 'load' })

      expect(webdav.getFileContents).toHaveBeenCalledWith(space, { path: libraryPath })
      expect(result).toEqual({ libraryItems })
    })

    it('returns null when the app has no folder yet', async () => {
      const { webdav, appDataFolder, adapter } = getAdapter()
      appDataFolder.getAppDataFolder.mockResolvedValue(undefined)

      expect(await adapter.load({ source: 'load' })).toBeNull()
      expect(webdav.getFileContents).not.toHaveBeenCalled()
    })

    it('returns null when no library has been saved yet', async () => {
      const { webdav, adapter } = getAdapter()
      webdav.getFileContents.mockRejectedValue(httpError(404))

      expect(await adapter.load({ source: 'load' })).toBeNull()
    })

    it('rethrows any other error', async () => {
      const { webdav, adapter } = getAdapter()
      const error = httpError(500)
      webdav.getFileContents.mockRejectedValue(error)

      await expect(adapter.load({ source: 'save' })).rejects.toBe(error)
    })

    it('rethrows when the library file is not valid JSON', async () => {
      const { webdav, adapter } = getAdapter()
      webdav.getFileContents.mockResolvedValue({ body: 'not json' })

      await expect(adapter.load({ source: 'save' })).rejects.toThrow()
    })
  })

  describe('save', () => {
    it('writes the library items as .excalidrawlib file', async () => {
      const { webdav, space, adapter } = getAdapter()

      await adapter.save({ libraryItems })

      expect(webdav.putFileContents).toHaveBeenCalledTimes(1)
      const [usedSpace, { path, content }] = webdav.putFileContents.mock.calls[0]
      expect(usedSpace).toBe(space)
      expect(path).toBe(libraryPath)
      expect(JSON.parse(content as string)).toEqual({
        type: 'excalidrawlib',
        version: 2,
        source: 'opencloud-excalidraw',
        libraryItems
      })
    })

    it('looks the folder of the app up only once', async () => {
      const { webdav, appDataFolder, adapter } = getAdapter()
      webdav.getFileContents.mockResolvedValue({ body: JSON.stringify({ libraryItems }) })

      await adapter.load({ source: 'load' })
      await adapter.load({ source: 'save' })
      await adapter.save({ libraryItems })

      expect(appDataFolder.getAppDataFolder).toHaveBeenCalledTimes(1)
      expect(appDataFolder.getOrCreateAppDataFolder).not.toHaveBeenCalled()
    })

    it('creates the folder of the app again when it was deleted meanwhile', async () => {
      const { webdav, appDataFolder, adapter } = getAdapter()
      await adapter.save({ libraryItems })
      webdav.getFileContents.mockRejectedValue(httpError(404))

      await adapter.load({ source: 'save' })
      await adapter.save({ libraryItems })

      expect(appDataFolder.getOrCreateAppDataFolder).toHaveBeenCalledTimes(2)
    })

    it('rethrows when the folder of the app cannot be created', async () => {
      const { webdav, appDataFolder, adapter } = getAdapter()
      const error = httpError(507)
      appDataFolder.getOrCreateAppDataFolder.mockRejectedValue(error)

      await expect(adapter.save({ libraryItems })).rejects.toBe(error)
      expect(webdav.putFileContents).not.toHaveBeenCalled()
    })
  })
})

function httpError(statusCode: number) {
  return new HttpError('http error', mock<Response>(), statusCode)
}

function getAdapter() {
  const webdav = mock<WebDAV>()
  webdav.putFileContents.mockResolvedValue(mock())
  const space = mock<SpaceResource>()
  const folder = mock<FolderResource>({ path: '/.apps/excalidraw' })
  const appDataFolder = {
    getAppDataFolder: vi.fn().mockResolvedValue(folder),
    getOrCreateAppDataFolder: vi.fn().mockResolvedValue(folder)
  }
  return { webdav, space, appDataFolder, adapter: makeLibraryAdapter(webdav, space, appDataFolder) }
}
