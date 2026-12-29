import { computed, unref } from 'vue'
import {
  useClientService,
  useConfigStore,
  useExtensionRegistry,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import { castProviderExtensionPoint, type CastMedia } from '@opencloud-eu/cast-pkg'
import { Photo } from '../types'
import { davPath } from './usePhotoImages'

// A cast device shows images in HD at most, and it loads slowly: the original of a photo would
// take seconds without looking any better. The server checks the signature of the URL against
// its query in alphabetical order.
const PREVIEW_QUERY = 'preview=1&processor=fit&x=1920&y=1080'

/** a device that does not answer must not hold back the photos after it */
const SHOW_TIMEOUT_MS = 20000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('The cast device did not answer in time')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * Shows photos on the device the user picked with the cast button, like a TV. The cast app
 * brings the button and the devices, without it nothing is ever connected.
 */
export function usePhotoCast() {
  const extensionRegistry = useExtensionRegistry()
  const clientService = useClientService()
  const configStore = useConfigStore()
  const userStore = useUserStore()

  const providers = computed(() =>
    extensionRegistry.requestExtensions(castProviderExtensionPoint).map(({ provider }) => provider)
  )
  /** the connection that is in use, a device that shows nothing has none for photos */
  const session = computed(
    () =>
      unref(providers)
        .map((provider) => unref(provider.session))
        .find((current) => !!current?.show) ?? null
  )
  const casting = computed(() => !!unref(session))
  const receiverName = computed(() => unref(session)?.target.name ?? null)

  /** the device fetches the photo itself, so the URL has to work without the login of the user */
  async function castMedia(photo: Photo): Promise<CastMedia> {
    const previewUrl = `${urlJoin(configStore.serverUrl, 'remote.php/dav', davPath(photo))}?${PREVIEW_QUERY}`
    return {
      url: await clientService.ocs.signUrl(previewUrl, userStore.user.onPremisesSamAccountName),
      mimeType: 'image/jpeg',
      title: photo.name
    }
  }

  let waiting: Photo | null = null
  let sending = false

  /**
   * Shows the photo on the connected device. The device gets one photo at a time: while it loads
   * one, only the latest of the photos asked for meanwhile is kept and shown next. Rapid steps
   * would otherwise pile up on the device and could end on an earlier photo.
   */
  async function show(photo: Photo) {
    waiting = photo
    if (sending) {
      return
    }
    sending = true
    try {
      while (waiting && unref(session)) {
        const next = waiting
        waiting = null
        try {
          const media = await castMedia(next)
          await withTimeout(Promise.resolve(unref(session)?.show?.(media)), SHOW_TIMEOUT_MS)
        } catch (e) {
          // a photo that got replaced meanwhile is not worth an error
          if (!waiting) {
            throw e
          }
        }
      }
    } finally {
      sending = false
    }
  }

  function disconnect() {
    unref(session)?.end()
  }

  return { casting, receiverName, disconnect, show }
}
