import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  useClientService,
  useConfigStore,
  useExtensionRegistry,
  useUserStore
} from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import { CastMedia, MediaCast, MediaCastSession, mediaCastExtensionPoint } from 'media-cast'
import { Photo } from '../types'
import { wallClock } from '../helpers'
import { davPath } from './usePhotoImages'

// A cast device shows images in HD at most, and it loads slowly: the original of a photo would
// take seconds without looking any better. The server checks the signature of the URL against
// its query in alphabetical order.
const PREVIEW_QUERY = 'preview=1&processor=fit&x=1920&y=1080'

// a signed URL is good for 20 minutes; a photo keeps its URL for half of that, so the device
// finds a photo it loaded ahead under the URL it is asked to show later
const MEDIA_LIFETIME_MS = 10 * 60 * 1000

/** a device that does not answer must not hold back the photos after it */
const SHOW_TIMEOUT_MS = 20000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('The cast device did not answer in time')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/** something the user can pick to show the photos on */
export interface CastChoice {
  key: string
  /** a device, or a way of casting that brings a dialog of its own to pick one */
  label: string
  /** the way of casting a device belongs to */
  group: string | null
  opensDialog: boolean
  /** the device that shows the photos right now */
  active: boolean
  connect: () => Promise<MediaCastSession | null>
}

function choicesOf(mediaCast: MediaCast, index: number): CastChoice[] {
  if (unref(mediaCast.state) === 'unavailable') {
    return []
  }
  const targets = unref(mediaCast.targets)
  if (!targets) {
    return [
      {
        key: `${index}`,
        label: mediaCast.name,
        group: null,
        opensDialog: true,
        active: false,
        connect: () => mediaCast.connect()
      }
    ]
  }
  return targets.map((target) => ({
    key: `${index}:${target.id}`,
    label: target.name,
    group: mediaCast.name,
    opensDialog: false,
    active: unref(mediaCast.session)?.target.id === target.id,
    connect: () => mediaCast.connect(target)
  }))
}

/**
 * Shows photos on another device, like a TV, through the media cast the cast app offers.
 * Unavailable without that app, or without a device in reach.
 */
export function usePhotoCast() {
  const extensionRegistry = useExtensionRegistry()
  const clientService = useClientService()
  const configStore = useConfigStore()
  const userStore = useUserStore()
  const { current: language } = useGettext()

  const mediaCasts = computed(() =>
    extensionRegistry.requestExtensions(mediaCastExtensionPoint).map(({ mediaCast }) => mediaCast)
  )
  const choices = computed(() => unref(mediaCasts).flatMap(choicesOf))
  /** the connection that is in use, whoever set it up */
  const session = computed(
    () =>
      unref(mediaCasts)
        .map((mediaCast) => unref(mediaCast.session))
        .find((current) => !!current) ?? null
  )
  const available = computed(() => unref(choices).length > 0)
  const casting = computed(() => !!unref(session))
  const receiverName = computed(() => unref(session)?.target.name ?? null)

  function caption(photo: Photo) {
    const taken = wallClock(photo.takenDateTime)
    return Number.isNaN(taken.getTime())
      ? undefined
      : new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(taken)
  }

  const signedMedia = new Map<string, { media: CastMedia; signedAt: number }>()

  /** the device fetches the photo itself, so the URL has to work without the login of the user */
  async function castMedia(photo: Photo): Promise<CastMedia> {
    const known = signedMedia.get(photo.id)
    if (known && Date.now() - known.signedAt < MEDIA_LIFETIME_MS) {
      return known.media
    }
    const previewUrl = `${urlJoin(configStore.serverUrl, 'remote.php/dav', davPath(photo))}?${PREVIEW_QUERY}`
    const media: CastMedia = {
      url: await clientService.ocs.signUrl(previewUrl, userStore.user.onPremisesSamAccountName),
      mimeType: 'image/jpeg',
      caption: caption(photo)
    }
    signedMedia.set(photo.id, { media, signedAt: Date.now() })
    return media
  }

  let waiting: { photo: Photo; next: Photo | null } | null = null
  let sending = false

  /**
   * Shows the photo on the connected device. The device gets one photo at a time: while it loads
   * one, only the latest of the photos asked for meanwhile is kept and shown next. Rapid steps
   * would otherwise pile up on the device and could end on an earlier photo.
   * The device may load `next` ahead, the photo that is likely to follow.
   */
  async function show(photo: Photo, next: Photo | null = null) {
    waiting = { photo, next }
    if (sending) {
      return
    }
    sending = true
    try {
      while (waiting && unref(session)) {
        const current = waiting
        waiting = null
        try {
          const media = await castMedia(current.photo)
          const nextMedia = current.next ? await castMedia(current.next) : undefined
          await withTimeout(unref(session).show(media, { next: nextMedia }), SHOW_TIMEOUT_MS)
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

  /** Without a choice it takes the only one there is. A device that shows the photos is let go. */
  async function connect(choice?: CastChoice): Promise<boolean> {
    const chosen = choice ?? (unref(choices).length === 1 ? unref(choices)[0] : undefined)
    if (!chosen) {
      return false
    }
    unref(session)?.end()
    return !!(await chosen.connect())
  }

  function disconnect() {
    unref(session)?.end()
  }

  return { available, casting, receiverName, choices, connect, disconnect, show }
}
