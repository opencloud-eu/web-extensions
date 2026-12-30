import {
  ApplicationSetupOptions,
  dirname,
  FileAction,
  FileActionOptions,
  formatFileSize,
  OcMinimalUppyFile,
  resolveFileNameDuplicate,
  UppyService,
  useClientService,
  useLoadingService,
  useMessages,
  useResourcesStore,
  useService,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { extractNameWithoutExtension, urlJoin } from '@opencloud-eu/web-client'
import type { BlobReader, FileEntry, ZipReader } from '@zip.js/zip.js'
import workerUrl from '@zip.js/zip.js/dist/zip-web-worker.js?worker&url'

const SUPPORTED_MIME_TYPES = ['application/zip']
const DEFAULT_MAX_ARCHIVE_SIZE_MB = 64 // in mb

// uppy's convention for directory-upload metadata on the file object. mirrors the
// (non-exported) FileWithPath in web/packages/web-pkg/src/services/uppy/uppyService.ts.
// uppyService.getRelativeFilePath reads .relativePath from file.data.
type FileWithPath = File & { relativePath?: string }

export const useUnzipAction = ({ applicationConfig }: ApplicationSetupOptions) => {
  const { $gettext, current: currentLanguage } = useGettext()
  // admins can raise the limit via the app config, e.g. `unzip: { config: { maxArchiveSize: 1000000000 } }`
  const configuredMaxSize = Number(applicationConfig?.maxArchiveSize)
  const maxSize = configuredMaxSize > 0 ? configuredMaxSize : DEFAULT_MAX_ARCHIVE_SIZE_MB * 1000000
  const clientService = useClientService()
  const loadingService = useLoadingService()
  const userStore = useUserStore()
  const resourcesStore = useResourcesStore()
  const { showErrorMessage } = useMessages()
  const uppyService = useService<UppyService>('$uppyService')

  const createRootFolder = async ({ space, resources }: FileActionOptions) => {
    const archiveName = extractNameWithoutExtension(resources[0])
    let folderName = archiveName
    if (resourcesStore.resources.some((r) => r.isFolder && r.name === folderName)) {
      folderName = resolveFileNameDuplicate(archiveName, '', resourcesStore.resources)
    }
    const path = urlJoin(resourcesStore.currentFolder.path, folderName)
    const resource = await clientService.webdav.createFolder(unref(space), { path })
    resourcesStore.upsertResource(resource)
    return resource
  }

  const getFileBlob = async ({ space, resources }: FileActionOptions) => {
    const { response } = await clientService.webdav.getFileContents(
      space,
      { path: resources[0].path },
      { responseType: 'blob' }
    )
    return new File([response.data], resources[0].name)
  }

  const handler = async ({ space, resources }: FileActionOptions) => {
    let zipReader: ZipReader<BlobReader>

    try {
      // loaded here, so zip.js stays out of the app's entry
      const zip = await import('@zip.js/zip.js')
      zip.configure({
        chunkSize: 128,
        useWebWorkers: true,
        workerURI: workerUrl
      })
      const fileBlob = await getFileBlob({ space, resources })
      const blobReader = new zip.BlobReader(fileBlob)
      zipReader = new zip.ZipReader(blobReader)
      const entries = await zipReader.getEntries()

      // password protected archives currently cannot be extracted
      if (entries.some(({ encrypted }) => encrypted)) {
        showErrorMessage({
          title: $gettext('Password protected archives cannot be extracted'),
          errors: [new Error()]
        })
        return
      }

      const folder = await createRootFolder({ space, resources })
      const uploadId = crypto.randomUUID()

      // unzip and convert to UppyFile's
      const promises = entries
        .filter(({ filename }) => !filename.endsWith('/'))
        .map<Promise<OcMinimalUppyFile | void>>((result) => {
          const writer = new zip.BlobWriter()
          return (result as FileEntry).getData(writer).then((blob) => {
            const path = dirname(result.filename)
            const name = path === '.' ? result.filename : result.filename.substring(path.length + 1)

            // Blob has no lastModified, web would send mtime=NaN which the server rejects
            const data: FileWithPath = new File([blob], name, {
              lastModified: result.lastModDate?.getTime() || Date.now()
            })

            if (path !== '.') {
              // attach relativePath to the data blob so uppyService preserves
              // the subfolder structure when uploading the extracted files.
              data.relativePath = urlJoin(path, name)
            }

            return {
              name,
              data,
              meta: { uploadId }
            } as unknown as OcMinimalUppyFile
          })
        })

      const filesToUpload = (await Promise.all(promises)) as OcMinimalUppyFile[]
      uppyService.setUploadFolder(uploadId, folder)
      uppyService.addFiles(filesToUpload)
    } catch (error) {
      showErrorMessage({ title: $gettext('Failed to extract archive'), errors: [error] })
    } finally {
      if (zipReader) {
        zipReader.close()
      }
    }
  }

  const action = computed<FileAction>(() => {
    return {
      name: 'unzip-archive',
      icon: 'inbox-unarchive',
      handler: (args) => loadingService.addTask(() => handler(args)),
      label: () => {
        return $gettext('Extract here')
      },
      isDisabled: ({ resources }) => {
        const archiveSize = Number(resources[0].size || 0)
        return archiveSize > maxSize
      },
      disabledTooltip: () =>
        $gettext('Archive exceeds the maximum size of %{maxSize}', {
          maxSize: formatFileSize(maxSize, currentLanguage)
        }),
      isVisible: ({ resources }) => {
        if (resources.length !== 1) {
          return false
        }
        if (!resourcesStore.currentFolder?.canUpload({ user: userStore.user })) {
          return false
        }
        return SUPPORTED_MIME_TYPES.includes(resources[0].mimeType)
      },
      componentType: 'button',
      class: 'oc-files-actions-unzip-archive'
    }
  })

  return action
}
