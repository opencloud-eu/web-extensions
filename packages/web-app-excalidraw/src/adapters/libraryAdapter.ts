import {
  urlJoin,
  type HttpError,
  type Resource,
  type SpaceResource
} from '@opencloud-eu/web-client'
import type { WebDAV } from '@opencloud-eu/web-client/webdav'
import type { useAppDataFolder } from '@opencloud-eu/web-pkg'
import type { LibraryPersistenceAdapter } from '@excalidraw/excalidraw/data/library'

export const LIBRARY_FILENAME = 'library.excalidrawlib'

export function makeLibraryAdapter(
  webdav: WebDAV,
  space: SpaceResource,
  { getAppDataFolder, getOrCreateAppDataFolder }: ReturnType<typeof useAppDataFolder>
): LibraryPersistenceAdapter {
  let folder: Resource | undefined

  return {
    async load() {
      folder ??= await getAppDataFolder(space)
      if (!folder) {
        return null
      }

      try {
        const { body } = await webdav.getFileContents(space, {
          path: urlJoin(folder.path, LIBRARY_FILENAME)
        })
        return { libraryItems: JSON.parse(body).libraryItems }
      } catch (e) {
        if ((e as HttpError).statusCode === 404) {
          folder = undefined
          return null
        }
        throw e
      }
    },

    async save({ libraryItems }) {
      const content = JSON.stringify({
        type: 'excalidrawlib',
        version: 2,
        source: 'opencloud-excalidraw',
        libraryItems
      })
      folder ??= await getOrCreateAppDataFolder(space)
      await webdav.putFileContents(space, {
        path: urlJoin(folder.path, LIBRARY_FILENAME),
        content
      })
    }
  }
}
