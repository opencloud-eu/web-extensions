import { ref, unref, watch } from 'vue'
import { useGetMatchingSpace, useMotionPhoto } from '@opencloud-eu/web-pkg'
import { Photo } from '../../types'

/**
 * The clip embedded in a motion photo: it plays once over the still when the
 * photo opens, the badge switches to looping playback.
 */
export function useLightboxMotion(photo: () => Photo) {
  const motionApi = useMotionPhoto()
  const { getMatchingSpace } = useGetMatchingSpace()

  const playing = ref(false)
  const loading = ref(false)
  const loop = ref(false)
  const videoUrl = ref<string | undefined>()
  let abortController: AbortController | undefined

  async function play(looping = false) {
    loop.value = looping
    const current = photo()
    const space = getMatchingSpace(current.resource)
    if (!space || !motionApi.canPlay(current.resource)) {
      return
    }
    abortController?.abort()
    const abort = new AbortController()
    abortController = abort
    loading.value = true
    try {
      const url = await motionApi.loadVideoUrl(space, current.resource, abort.signal)
      if (photo().id !== current.id || abortController !== abort) {
        return
      }
      videoUrl.value = url
      playing.value = true
    } catch {
      // aborted or failed, the still stays
    } finally {
      // an aborted, superseded load must not clear the state of its successor
      if (abortController === abort) {
        loading.value = false
      }
    }
  }

  function stop() {
    abortController?.abort()
    playing.value = false
    loading.value = false
    loop.value = false
  }

  /** the badge: stops a running clip, otherwise loops it */
  function toggle() {
    if (unref(playing)) {
      stop()
      return
    }
    if (unref(loading)) {
      // adopt the in-flight download instead of aborting and restarting it
      loop.value = true
      return
    }
    play(true)
  }

  function onEnded() {
    playing.value = false
  }

  watch(
    () => photo().id,
    () => {
      stop()
      videoUrl.value = undefined
      if (photo().motionPhoto) {
        play()
      }
    },
    { immediate: true }
  )

  return { playing, loading, loop, videoUrl, stop, toggle, onEnded }
}
