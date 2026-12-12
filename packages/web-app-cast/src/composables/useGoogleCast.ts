import { ref, unref } from 'vue'
import { CastMedia, MediaCast, MediaCastSession, MediaCastState } from 'media-cast'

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

/**
 * Google Cast as a media cast, `initialize` is to be called once the Cast SDK is loaded.
 * With a media origin, the device fetches the media from there instead of the origin of its URL.
 */
export function useGoogleCast(receiverApplicationId: string, mediaOrigin?: string) {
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
      show: (media) => show(current, media),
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

  async function show(current: cast.framework.CastSession, { url, mimeType }: CastMedia) {
    const mediaUrl = mediaOrigin ? url.replace(new URL(url).origin, mediaOrigin) : url
    const request = new chrome.cast.media.LoadRequest(
      new chrome.cast.media.MediaInfo(mediaUrl, mimeType)
    )
    const errorCode = await current.loadMedia(request)
    if (errorCode) {
      throw new Error(`The cast device could not load the media: ${errorCode}`)
    }
  }

  const mediaCast: MediaCast = { name: 'Google Cast', state, session, connect }

  return { mediaCast, initialize }
}
