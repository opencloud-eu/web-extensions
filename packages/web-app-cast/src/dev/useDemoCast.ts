import { ref } from 'vue'
import {
  CastMedia,
  CastShowOptions,
  CastTarget,
  MediaCast,
  MediaCastSession,
  MediaCastState
} from 'media-cast'

const CONNECT_DELAY_MS = 600

/**
 * A way of casting that names its devices and shows nothing: it stands in for a connector in the
 * network of the user, to try what apps do with several ways and devices. Development only.
 */
export function useDemoCast(): MediaCast {
  const state = ref<MediaCastState>('available')
  const session = ref<MediaCastSession | null>(null)
  const targets = ref<CastTarget[]>([
    { id: 'kitchen', name: 'Kitchen' },
    { id: 'study', name: 'Study' },
    { id: 'bedroom', name: 'Bedroom' }
  ])

  function end() {
    console.info('[demo cast] disconnected from', session.value?.target.name)
    session.value = null
    state.value = 'available'
  }

  async function connect(target?: CastTarget) {
    if (!target) {
      return null
    }
    state.value = 'connecting'
    await new Promise((resolve) => setTimeout(resolve, CONNECT_DELAY_MS))
    session.value = {
      target,
      show: (media: CastMedia, options?: CastShowOptions) => {
        console.info('[demo cast] show on', target.name, media, options)
        return Promise.resolve()
      },
      end
    }
    state.value = 'connected'
    console.info('[demo cast] connected to', target.name)
    return session.value
  }

  return { name: 'Home network (demo)', state, session, targets, connect }
}
