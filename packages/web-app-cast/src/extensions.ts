import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { ActionExtension, FileActionOptions, useClientService } from '@opencloud-eu/web-pkg'
import { MediaCast, MediaCastExtension, mediaCastExtensionPoint } from 'media-cast'

export const extensions = ({
  mediaCast,
  demoCast
}: {
  mediaCast: MediaCast
  demoCast?: MediaCast
}) => {
  const clientService = useClientService()
  const { $gettext } = useGettext()

  const handler = async ({ space, resources }: FileActionOptions) => {
    const resource = resources[0]
    const session = await mediaCast.connect()
    if (!session) {
      return
    }
    try {
      const url = await clientService.webdav.getFileUrl(space, resource, {})
      await session.show({ url, mimeType: resource.mimeType })
    } catch (e) {
      console.error('Error casting resource:', e)
    }
  }

  const actionExtension: ActionExtension = {
    id: 'com.github.opencloud-eu.cast.file-action',
    type: 'action',
    extensionPointIds: ['global.files.context-actions', 'global.files.default-actions'],
    action: {
      name: 'cast',
      icon: 'cast',
      handler,
      label: () => $gettext('Cast'),
      isVisible: ({ resources }: FileActionOptions) => {
        return unref(mediaCast.state) !== 'unavailable' && !resources[0]?.isFolder
      }
    }
  }

  const mediaCastExtension: MediaCastExtension = {
    id: 'com.github.opencloud-eu.cast.media-cast',
    type: 'mediaCast',
    extensionPointIds: [mediaCastExtensionPoint.id],
    mediaCast
  }

  const demoCastExtensions: MediaCastExtension[] = demoCast
    ? [
        {
          id: 'com.github.opencloud-eu.cast.demo-cast',
          type: 'mediaCast',
          extensionPointIds: [mediaCastExtensionPoint.id],
          mediaCast: demoCast
        }
      ]
    : []

  return computed(() => [actionExtension, mediaCastExtension, ...demoCastExtensions])
}
