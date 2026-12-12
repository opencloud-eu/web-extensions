import { ref, unref } from 'vue'
import { CastMedia, CastShowOptions, MediaCast, MediaCastSession, MediaCastState } from 'media-cast'

export const SLIDESHOW_NAMESPACE = 'urn:x-cast:eu.opencloud.cast.slideshow'

export interface GoogleCastOptions {
  /** the device fetches the media from there instead of the origin of its URL */
  mediaOrigin?: string
  /** the receiver is the slideshow page of this app, it takes messages in place of media */
  slideshow?: boolean
}

function castContext() {
  return cast.framework.CastContext.getInstance()
}

function toState(castState: cast.framework.CastState): MediaCastState {
  switch (castState) {
    case cast.framework.CastState.NOT_CONNECTED:
      return 'available'
    case cast.framework.CastState.CONNECTING:
      return 'connecting'
    case cast.framework.CastState.CONNECTED:
      return 'connected'
    default:
      return 'unavailable'
  }
}

/** Google Cast as a media cast, `initialize` is to be called once the Cast SDK is loaded. */
export function useGoogleCast(
  receiverApplicationId: string,
  { mediaOrigin, slideshow = false }: GoogleCastOptions = {}
) {
  const state = ref<MediaCastState>('unavailable')
  const session = ref<MediaCastSession | null>(null)
  let castSession: cast.framework.CastSession | null = null

  /** keeps the session of this interface in step with the one of the Cast SDK */
  function syncSession() {
    const current = castContext().getCurrentSession() ?? null
    if (current === castSession) {
      return
    }
    castSession = current
    if (!current) {
      session.value = null
      return
    }
    const device = current.getCastDevice()
    session.value = {
      target: { id: device.label ?? device.friendlyName, name: device.friendlyName },
      show: (media, options) => show(current, media, options),
      end: () => castContext().endCurrentSession(true)
    }
  }

  function onCastStateChanged(castState: cast.framework.CastState) {
    state.value = toState(castState)
    syncSession()
  }

  function initialize() {
    castContext().setOptions({
      receiverApplicationId,
      autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED
    })
    castContext().addEventListener(
      cast.framework.CastContextEventType.CAST_STATE_CHANGED,
      ({ castState }) => onCastStateChanged(castState)
    )
    onCastStateChanged(castContext().getCastState())
  }

  async function connect(): Promise<MediaCastSession | null> {
    if (unref(state) === 'unavailable') {
      return null
    }
    if (!castContext().getCurrentSession()) {
      try {
        await castContext().requestSession()
      } catch {
        // the user closed the device picker, or the device refused
        return null
      }
    }
    syncSession()
    return unref(session)
  }

  function reachableUrl(url: string) {
    return mediaOrigin ? url.replace(new URL(url).origin, mediaOrigin) : url
  }

  async function loadMedia(current: cast.framework.CastSession, { url, mimeType }: CastMedia) {
    const request = new chrome.cast.media.LoadRequest(
      new chrome.cast.media.MediaInfo(reachableUrl(url), mimeType)
    )
    const errorCode = await current.loadMedia(request)
    if (errorCode) {
      throw new Error(`The cast device could not load the media: ${errorCode}`)
    }
  }

  const pendingSlides = new Map<string, (error?: Error) => void>()
  let listeningSession: cast.framework.CastSession | null = null

  function onSlideshowMessage(_namespace: string, message: string) {
    const answer = JSON.parse(message)
    const settle = pendingSlides.get(answer.url)
    if (!settle) {
      return
    }
    settle(
      answer.type === 'shown' ? undefined : new Error('The cast device could not load the media')
    )
  }

  /** the slideshow page answers once the media is on the screen */
  function showSlide(current: cast.framework.CastSession, media: CastMedia, next?: CastMedia) {
    // one listener for the whole session: the SDK does not cope with a listener that removes
    // itself while it is called
    if (listeningSession !== current) {
      current.addMessageListener(SLIDESHOW_NAMESPACE, onSlideshowMessage)
      listeningSession = current
    }
    const url = reachableUrl(media.url)
    return new Promise<void>((resolve, reject) => {
      function settle(error?: Error) {
        pendingSlides.delete(url)
        if (error) {
          reject(error)
          return
        }
        resolve()
      }
      pendingSlides.set(url, settle)
      current
        .sendMessage(SLIDESHOW_NAMESPACE, {
          type: 'show',
          url,
          caption: media.caption,
          preload: next && reachableUrl(next.url)
        })
        .then(
          (errorCode) => {
            if (errorCode) {
              settle(new Error(`The cast device did not take the media: ${errorCode}`))
            }
          },
          (error) => settle(error)
        )
    })
  }

  function show(
    current: cast.framework.CastSession,
    media: CastMedia,
    { next }: CastShowOptions = {}
  ) {
    return slideshow ? showSlide(current, media, next) : loadMedia(current, media)
  }

  const mediaCast: MediaCast = { name: 'Google Cast', state, session, connect }

  return { mediaCast, initialize }
}
