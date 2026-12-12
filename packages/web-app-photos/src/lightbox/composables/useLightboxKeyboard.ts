import { onBeforeUnmount, onMounted, ref, unref, type Ref } from 'vue'

const ZOOM_STEP = 1.4

/**
 * The keyboard of the lightbox: arrows step, Escape closes, Space toggles the
 * slideshow, plus and minus zoom, Tab stays within the dialog. Focus moves
 * into the dialog and back to where it came from.
 */
export function useLightboxKeyboard(options: {
  root: Ref<HTMLElement | null>
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onToggleSlideshow: () => void
  onZoom: (factor: number) => void
  onResetZoom: () => void
  /** something on top of the lightbox has the keyboard, like a confirmation */
  isBlocked?: () => boolean
}) {
  const { root, onClose, onPrev, onNext, onToggleSlideshow, onZoom, onResetZoom, isBlocked } =
    options

  // a held ctrl advertises the gesture mode (ctrl+wheel zooms, dragging pans
  // and pages), so the stage shows the grab cursor while it is down
  const ctrlHeld = ref(false)
  let previouslyFocused: HTMLElement | null = null
  let previousFocusVisible = false

  function trapTab(event: KeyboardEvent) {
    const focusables = [
      ...(unref(root)?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])
    ]
    if (!focusables.length) {
      event.preventDefault()
      return
    }
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const active = document.activeElement
    if (event.shiftKey && (active === first || active === unref(root))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || active === unref(root))) {
      event.preventDefault()
      first.focus()
    }
  }

  function onKeydown(event: KeyboardEvent) {
    if (isBlocked?.()) {
      return
    }
    switch (event.key) {
      case 'Control':
        ctrlHeld.value = true
        break
      case 'Escape':
        onClose()
        break
      case 'Tab':
        trapTab(event)
        break
      case 'ArrowLeft':
        onPrev()
        break
      case 'ArrowRight':
        onNext()
        break
      case '+':
      case '=':
        onZoom(ZOOM_STEP)
        break
      case '-':
        onZoom(1 / ZOOM_STEP)
        break
      case '0':
        onResetZoom()
        break
      case ' ':
        // Space on a focused button presses that button
        if ((event.target as HTMLElement | null)?.closest('button')) {
          return
        }
        event.preventDefault()
        onToggleSlideshow()
        break
    }
  }

  function onKeyup(event: KeyboardEvent) {
    if (event.key === 'Control') {
      ctrlHeld.value = false
    }
  }

  function onWindowBlur() {
    ctrlHeld.value = false
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeydown)
    window.addEventListener('keyup', onKeyup)
    window.addEventListener('blur', onWindowBlur)
    previouslyFocused = document.activeElement as HTMLElement | null
    previousFocusVisible = previouslyFocused?.matches(':focus-visible') ?? false
    unref(root)?.focus()
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeydown)
    window.removeEventListener('keyup', onKeyup)
    window.removeEventListener('blur', onWindowBlur)
    // preventScroll: closing already scrolls the timeline to the current photo,
    // refocusing the opening tile must not fight that
    previouslyFocused?.focus({ preventScroll: true, focusVisible: previousFocusVisible })
  })

  return { ctrlHeld }
}
