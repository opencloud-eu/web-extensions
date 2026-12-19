import { computed, nextTick, ref, unref, watch, type Ref } from 'vue'
import { Photo } from '../../types'
import { usePhotoImages } from '../../composables/usePhotoImages'

const LOADING_INDICATOR_DELAY_MS = 300

export type OriginalState = 'idle' | 'loading' | 'shown' | 'failed'

/**
 * The image of the lightbox on two layers that crossfade: the hidden layer
 * receives the next image and the visibility flips only after decoding
 * finished. Shows the large preview, the original loads on request.
 */
export function useLightboxImage(
  photo: () => Photo,
  upcoming: () => Photo | null,
  previous: () => Photo | null,
  layers: {
    front: Readonly<Ref<HTMLImageElement | null>>
    back: Readonly<Ref<HTMLImageElement | null>>
  }
) {
  const { loadLightboxImage, loadOriginalImage } = usePhotoImages()

  const frontUrl = ref<string | undefined>()
  const backUrl = ref<string | undefined>()
  const frontVisible = ref(true)
  const showLoading = ref(false)
  /** the photo whose image is on screen, it trails the current one while that loads */
  const shownPhotoId = ref<string | null>(null)
  // zooming into the preview turns to mush; the original loads on explicit
  // request only (typical gains are modest and files can be huge)
  const originalState = ref<OriginalState>('idle')
  const shownUrl = computed(() => (unref(frontVisible) ? unref(frontUrl) : unref(backUrl)))
  let loadingTimer: ReturnType<typeof setTimeout> | undefined

  function announceLoading() {
    clearTimeout(loadingTimer)
    loadingTimer = setTimeout(() => (showLoading.value = true), LOADING_INDICATOR_DELAY_MS)
  }

  function loadingDone() {
    clearTimeout(loadingTimer)
    showLoading.value = false
  }

  /** decode url off-screen, then crossfade it in. swapOnDecodeFailure controls
   * the broken-image case: a photo CHANGE swaps anyway (an empty stage beats a
   * stale photo), the original UPGRADE keeps the preview instead. Returns true
   * only for a swapped, decodable image. */
  async function crossfadeTo(
    url: string | undefined,
    forPhotoId: string,
    swapOnDecodeFailure: boolean
  ): Promise<boolean> {
    let decoded = true
    if (url) {
      const probe = new Image()
      probe.src = url
      try {
        await probe.decode()
      } catch {
        decoded = false
      }
    }
    if (photo().id !== forPhotoId || (!decoded && !swapOnDecodeFailure)) {
      return false
    }
    const toBack = unref(frontVisible)
    if (toBack) {
      backUrl.value = url
    } else {
      frontUrl.value = url
    }
    // the layer itself has to be ready to paint, a swap without a fade would
    // show an empty frame otherwise
    await nextTick()
    await unref(toBack ? layers.back : layers.front)
      ?.decode()
      .catch((): undefined => undefined)
    if (photo().id !== forPhotoId || unref(frontVisible) !== toBack) {
      return false
    }
    frontVisible.value = !toBack
    return decoded
  }

  watch(
    photo,
    async (current) => {
      originalState.value = 'idle'
      announceLoading()
      const url = (await loadLightboxImage(current)) ?? current.thumbnailUrl
      // the user may have navigated on while the rendition loaded
      if (photo().id !== current.id) {
        return
      }
      await crossfadeTo(url, current.id, true)
      if (photo().id !== current.id) {
        return
      }
      shownPhotoId.value = current.id
      loadingDone()
    },
    { immediate: true }
  )

  /**
   * The image of a neighbor: its thumbnail at once, the large preview when it
   * is there. It only follows while the image on screen is the current photo:
   * after a slide the neighbor stands in for that photo until it is shown.
   */
  function neighborUrl(neighbor: () => Photo | null) {
    const url = ref<string | undefined>()
    watch(
      [() => neighbor()?.id, shownPhotoId],
      async () => {
        const current = neighbor()
        const loading = current ? loadLightboxImage(current) : undefined
        if (unref(shownPhotoId) !== photo().id) {
          return
        }
        url.value = current?.thumbnailUrl
        const large = await loading
        if (large && neighbor()?.id === current.id && unref(shownPhotoId) === photo().id) {
          url.value = large
        }
      },
      { immediate: true }
    )
    return url
  }

  const nextUrl = neighborUrl(upcoming)
  const prevUrl = neighborUrl(previous)

  async function upgradeToOriginal() {
    if (unref(originalState) !== 'idle') {
      return
    }
    const current = photo()
    originalState.value = 'loading'
    announceLoading()
    const url = await loadOriginalImage(current)
    if (photo().id !== current.id) {
      return
    }
    loadingDone()
    if (!url) {
      originalState.value = 'failed'
      return
    }
    const swapped = await crossfadeTo(url, current.id, false)
    if (photo().id === current.id) {
      originalState.value = swapped ? 'shown' : 'failed'
    }
  }

  function dispose() {
    clearTimeout(loadingTimer)
  }

  return {
    frontUrl,
    backUrl,
    frontVisible,
    showLoading,
    shownPhotoId,
    shownUrl,
    prevUrl,
    nextUrl,
    originalState,
    upgradeToOriginal,
    dispose
  }
}
