import { ref, unref, watch, type Ref } from 'vue'
import { Photo } from '../../types'

const SLIDE_MS = 5000
/** how often the progress of a slide is told */
export const SLIDE_PROGRESS_INTERVAL_MS = 100
const ADVANCE_TIMEOUT_MS = 10000

/**
 * Advances to the next photo every few seconds and starts over at the end.
 * The time of a slide counts from the moment its image is on screen.
 */
export function useLightboxSlideshow(options: {
  photo: () => Photo
  hasNext: () => boolean
  hasPrev: () => boolean
  /** the photo whose image is on screen */
  shownPhotoId: Ref<string | null>
  /** a running motion clip finishes before the slideshow moves on */
  motionPlaying: Ref<boolean>
  onNext: () => void
  onRewind: () => void
}) {
  const { photo, hasNext, hasPrev, shownPhotoId, motionPlaying, onNext, onRewind } = options
  const playing = ref(false)
  /** how far the time of the slide on screen has run, 0 to 100 */
  const progress = ref(0)
  let slideStart = 0
  let advancing = false
  let advanceStart = 0
  let tickTimer: ReturnType<typeof setInterval> | undefined

  function advance(move: () => void) {
    advancing = true
    advanceStart = Date.now()
    move()
  }

  function tick() {
    if (advancing) {
      // watchdog: a failed step (fill error at a month boundary) never changes
      // the photo, without this the slideshow would freeze on advancing
      if (Date.now() - advanceStart > ADVANCE_TIMEOUT_MS) {
        advancing = false
        slideStart = Date.now()
      }
      return
    }
    if (unref(shownPhotoId) !== photo().id) {
      slideStart = Date.now()
      progress.value = 0
      return
    }
    const elapsed = Math.min(Date.now() - slideStart, SLIDE_MS)
    // A bar moves to a value in the time until the next one comes, so it is told where the slide
    // will be by then. That way it shows where the slide is now and is full when the slide ends.
    const due = Math.min(elapsed + SLIDE_PROGRESS_INTERVAL_MS, SLIDE_MS)
    progress.value = Math.round((due / SLIDE_MS) * 100)
    if (elapsed < SLIDE_MS || unref(motionPlaying)) {
      return
    }
    if (hasNext()) {
      advance(onNext)
      return
    }
    // the slideshow loops; with nothing to rewind to it just replays the slide
    if (!hasPrev()) {
      slideStart = Date.now()
      return
    }
    advance(onRewind)
  }

  function start() {
    playing.value = true
    slideStart = Date.now()
    advancing = false
    progress.value = 0
    tickTimer = setInterval(tick, SLIDE_PROGRESS_INTERVAL_MS)
  }

  function stop() {
    playing.value = false
    clearInterval(tickTimer)
    tickTimer = undefined
    progress.value = 0
  }

  function toggle() {
    if (unref(playing)) {
      stop()
    } else {
      start()
    }
  }

  watch(
    () => photo().id,
    () => {
      slideStart = Date.now()
      advancing = false
      progress.value = 0
    }
  )

  return { playing, progress, toggle, stop }
}
