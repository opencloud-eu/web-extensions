import { ref, unref, type Ref } from 'vue'
import { TimelineSection } from './usePhotoTimeline'

/** months are filled this far ahead of the viewport */
const FILL_MARGIN_PX = 2000

/**
 * Fills the months that come near the viewport. While the scrubber is
 * dragged the months only fly by, so their fills wait until the drag settles.
 */
export function useViewportFills(options: {
  scroller: Ref<HTMLElement | null>
  sectionEls: Map<string, HTMLElement>
  sections: Ref<TimelineSection[]>
  fillSection: (section: TimelineSection) => Promise<void>
}) {
  const { scroller, sectionEls, sections, fillSection } = options

  const scrubbing = ref(false)
  const heldBack = new Set<string>()
  let observer: IntersectionObserver | undefined

  function fill(key: string) {
    const section = unref(sections).find((s) => s.key === key)
    if (section) {
      fillSection(section)
    }
  }

  function start() {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const key = (entry.target as HTMLElement).dataset.sectionKey
          if (!entry.isIntersecting || !key) {
            continue
          }
          if (unref(scrubbing)) {
            heldBack.add(key)
          } else {
            fill(key)
          }
        }
      },
      { root: unref(scroller), rootMargin: `${FILL_MARGIN_PX}px 0px` }
    )
    for (const el of sectionEls.values()) {
      observer.observe(el)
    }
  }

  function observe(el: HTMLElement) {
    observer?.observe(el)
  }

  function unobserve(el: HTMLElement) {
    observer?.unobserve(el)
  }

  function isNearViewport(el: HTMLElement, container: HTMLElement): boolean {
    return (
      el.offsetTop < container.scrollTop + container.clientHeight + FILL_MARGIN_PX &&
      el.offsetTop + el.offsetHeight > container.scrollTop - FILL_MARGIN_PX
    )
  }

  function startScrub() {
    scrubbing.value = true
  }

  /** fills what the drag held back and is still near the viewport */
  function endScrub() {
    scrubbing.value = false
    const container = unref(scroller)
    for (const key of heldBack) {
      const el = sectionEls.get(key)
      if (el && container && isNearViewport(el, container)) {
        fill(key)
      }
    }
    heldBack.clear()
  }

  function dispose() {
    observer?.disconnect()
  }

  return { scrubbing, start, observe, unobserve, startScrub, endScrub, dispose }
}
