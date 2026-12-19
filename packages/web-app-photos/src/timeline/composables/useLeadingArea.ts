import { onBeforeUnmount, onMounted, unref, type Ref } from 'vue'

/**
 * The area above the months (the memory strip) loads async: when the user
 * already scrolled, or an anchor jump landed, its growth must not shift what
 * is on screen.
 */
export function useLeadingArea(
  leading: Ref<HTMLElement | null>,
  scroller: Ref<HTMLElement | null>
) {
  let height = 0
  let observer: ResizeObserver | undefined

  function keepPosition() {
    const current = unref(leading)?.offsetHeight ?? 0
    const delta = current - height
    height = current
    const container = unref(scroller)
    if (container && delta !== 0 && container.scrollTop > 0) {
      container.scrollTop += delta
    }
  }

  onMounted(() => {
    const el = unref(leading)
    if (!el) {
      return
    }
    height = el.offsetHeight
    observer = new ResizeObserver(keepPosition)
    observer.observe(el)
  })

  onBeforeUnmount(() => observer?.disconnect())
}
