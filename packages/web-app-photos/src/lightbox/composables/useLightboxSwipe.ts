import { computed, onBeforeUnmount, ref, unref, watch, type Ref } from 'vue'

const SWIPE_CLOSE_PX = 64
/** a pointer that travelled further than this dragged, it did not click */
const DRAG_THRESHOLD_PX = 4
/** the movement that decides whether a gesture pages or closes */
const AXIS_LOCK_PX = 8
/** the space between two photos while they slide */
export const SLIDE_GAP_PX = 16
const SLIDE_MS = 250
const SLIDE_EASING = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
/** a drag over this share of the stage pages, whatever its speed */
const COMMIT_SHARE = 0.25
/** a flick pages after a short way already, in px per ms */
const FLICK_SPEED = 0.4
const FLICK_MIN_PX = 24
/** how much of a drag the photo follows where there is no neighbor */
const EDGE_RESISTANCE = 0.3
const VELOCITY_WINDOW_MS = 100
const ARRIVAL_TIMEOUT_MS = 4000

type Phase = 'idle' | 'dragging' | 'sliding' | 'parked'

/**
 * Swipe navigation on the unzoomed photo: the photo follows a horizontal
 * drag and its neighbor comes along, letting go slides to the neighbor or
 * back. A downward swipe closes. Mouse drags mirror the touch swipes.
 *
 * After a slide the neighbor stays parked in the middle until the lightbox
 * shows that photo itself, then both swap places without a visible change.
 */
export function useLightboxSwipe(options: {
  stage: Ref<HTMLElement | null>
  /** a single finger or a drag pans the zoomed photo, it must not page or close */
  zoomed: Ref<boolean>
  photoId: () => string
  /** the photo whose image is on screen */
  shownPhotoId: Ref<string | null>
  hasNext: () => boolean
  hasPrev: () => boolean
  onNext: () => void
  onPrev: () => void
  onClose: () => void
}) {
  const { stage, zoomed, photoId, shownPhotoId, hasNext, hasPrev, onNext, onPrev, onClose } =
    options

  const offset = ref(0)
  const animated = ref(false)
  /** the photo changes by a slide, so its image must swap without a fade */
  const swapping = ref(false)
  const mouseSwipeActive = ref(false)

  let phase: Phase = 'idle'
  let tracking = false
  let axis: 'x' | 'y' | null = null
  let startX = 0
  let startY = 0
  let samples: { x: number; time: number }[] = []
  let suppressClick = false
  let leftFrom: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  const trackStyle = computed(() => ({
    transform: `translateX(${unref(offset)}px)`,
    transition: unref(animated) ? `transform ${SLIDE_MS}ms ${SLIDE_EASING}` : 'none'
  }))

  function slideTo(target: number, then: () => void) {
    phase = 'sliding'
    animated.value = true
    offset.value = target
    clearTimeout(timer)
    timer = setTimeout(then, SLIDE_MS)
  }

  function rest() {
    phase = 'idle'
    animated.value = false
    swapping.value = false
    leftFrom = null
  }

  function slideBack() {
    slideTo(0, rest)
  }

  function page(direction: 1 | -1) {
    const width = unref(stage)?.clientWidth ?? window.innerWidth
    slideTo(-direction * (width + SLIDE_GAP_PX), () => {
      phase = 'parked'
      leftFrom = photoId()
      swapping.value = true
      timer = setTimeout(slideBack, ARRIVAL_TIMEOUT_MS)
      if (direction > 0) {
        onNext()
      } else {
        onPrev()
      }
    })
  }

  watch(shownPhotoId, (shown) => {
    if (phase !== 'parked' || shown !== photoId() || shown === leftFrom) {
      return
    }
    clearTimeout(timer)
    offset.value = 0
    animated.value = false
    phase = 'idle'
    leftFrom = null
    // the fade comes back once the swap is painted
    requestAnimationFrame(() => requestAnimationFrame(() => (swapping.value = false)))
  })

  function speed(): number {
    const last = samples[samples.length - 1]
    const first = samples.find((sample) => last.time - sample.time <= VELOCITY_WINDOW_MS)
    return first && last.time > first.time ? (last.x - first.x) / (last.time - first.time) : 0
  }

  function begin(x: number, y: number) {
    tracking = phase === 'idle' && !unref(zoomed)
    axis = null
    startX = x
    startY = y
    samples = [{ x, time: performance.now() }]
  }

  /** true while the photo follows the gesture */
  function move(x: number, y: number): boolean {
    if (!tracking) {
      return false
    }
    const dx = x - startX
    const dy = y - startY
    if (!axis) {
      if (Math.hypot(dx, dy) < AXIS_LOCK_PX) {
        return false
      }
      axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (axis !== 'x') {
      return false
    }
    phase = 'dragging'
    samples.push({ x, time: performance.now() })
    samples = samples.slice(-8)
    const open = dx < 0 ? hasNext() : hasPrev()
    offset.value = open ? dx : dx * EDGE_RESISTANCE
    return true
  }

  function cancel() {
    tracking = false
    if (phase === 'dragging') {
      slideBack()
    }
  }

  function end(x: number, y: number) {
    if (!tracking) {
      return
    }
    tracking = false
    const dx = x - startX
    const dy = y - startY
    if (axis === 'y') {
      if (dy > SWIPE_CLOSE_PX && Math.abs(dy) > Math.abs(dx) * 1.5) {
        onClose()
      }
      return
    }
    if (phase !== 'dragging') {
      return
    }
    const width = unref(stage)?.clientWidth ?? window.innerWidth
    const direction = dx < 0 ? 1 : -1
    const flicked = Math.abs(dx) > FLICK_MIN_PX && speed() * -direction > FLICK_SPEED
    const far = Math.abs(dx) > width * COMMIT_SHARE
    if ((far || flicked) && (direction > 0 ? hasNext() : hasPrev())) {
      page(direction)
    } else {
      slideBack()
    }
  }

  function onMouseMove(event: PointerEvent) {
    move(event.clientX, event.clientY)
  }

  function onMouseUp(event: PointerEvent) {
    window.removeEventListener('pointermove', onMouseMove)
    window.removeEventListener('pointerup', onMouseUp)
    window.removeEventListener('pointercancel', onMouseUp)
    if (!unref(mouseSwipeActive)) {
      return
    }
    mouseSwipeActive.value = false
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > DRAG_THRESHOLD_PX) {
      suppressClick = true
    }
    if (event.type === 'pointercancel') {
      cancel()
    } else {
      end(event.clientX, event.clientY)
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.button !== 0 || unref(zoomed)) {
      return
    }
    event.preventDefault()
    mouseSwipeActive.value = true
    begin(event.clientX, event.clientY)
    window.addEventListener('pointermove', onMouseMove)
    window.addEventListener('pointerup', onMouseUp)
    window.addEventListener('pointercancel', onMouseUp)
  }

  /** true once right after a mouse swipe: the click that follows it must not
   * count as a backdrop click */
  function consumeSwipeClick(): boolean {
    const consumed = suppressClick
    suppressClick = false
    return consumed
  }

  function onTouchStart(event: TouchEvent) {
    if (event.touches.length === 1) {
      begin(event.touches[0].clientX, event.touches[0].clientY)
    } else {
      cancel()
    }
  }

  function onTouchMove(event: TouchEvent) {
    if (event.touches.length === 1 && move(event.touches[0].clientX, event.touches[0].clientY)) {
      event.preventDefault()
    }
  }

  function onTouchEnd(event: TouchEvent) {
    const touch = event.changedTouches[0]
    end(touch.clientX, touch.clientY)
  }

  onBeforeUnmount(() => {
    clearTimeout(timer)
    window.removeEventListener('pointermove', onMouseMove)
    window.removeEventListener('pointerup', onMouseUp)
    window.removeEventListener('pointercancel', onMouseUp)
  })

  return {
    trackStyle,
    swapping,
    mouseSwipeActive,
    onPointerDown,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: cancel,
    consumeSwipeClick
  }
}
