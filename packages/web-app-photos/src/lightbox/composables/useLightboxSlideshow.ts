import { ref, unref, watch, type Ref } from 'vue'
import { useLoadingService } from '@opencloud-eu/web-pkg'
import { Photo } from '../../types'

const SLIDE_MS = 5000
const TICK_MS = 100
const ADVANCE_TIMEOUT_MS = 10000

// the slideshow feeds a loading task, so the runtime's standard progress bar
// (and extensions like the nyan cat) render it; warnBeforeUnload keeps the
// browser's unload confirmation away
const TASK_OPTIONS = { debounceTime: 0, indeterminate: false, warnBeforeUnload: false }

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
  const loadingService = useLoadingService()

  const playing = ref(false)
  let slideStart = 0
  let advancing = false
  let advanceStart = 0
  let tickTimer: ReturnType<typeof setInterval> | undefined
  let reportProgress: ((state: { total: number; current: number }) => void) | undefined
  let finishTask: (() => void) | undefined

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
      reportProgress?.({ total: SLIDE_MS, current: 0 })
      return
    }
    const elapsed = Math.min(Date.now() - slideStart, SLIDE_MS)
    reportProgress?.({ total: SLIDE_MS, current: elapsed })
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
    loadingService.addTask(({ setProgress }) => {
      reportProgress = setProgress
      return new Promise<void>((resolve) => {
        finishTask = resolve
      })
    }, TASK_OPTIONS)
    tickTimer = setInterval(tick, TICK_MS)
  }

  function stop() {
    playing.value = false
    clearInterval(tickTimer)
    tickTimer = undefined
    finishTask?.()
    finishTask = undefined
    reportProgress = undefined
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
    }
  )

  return { playing, toggle, stop }
}
