import { nextTick, unref, type Ref } from 'vue'
import { readUrlParam, writeUrlParams } from '../../urlState'
import { TimelineSection } from './usePhotoTimeline'

/** a day counts as the topmost one once its header is this close to the top edge */
const TOPMOST_DAY_OFFSET_PX = 100
const ANCHOR_HOLD_MS = 5000
/** input that means the user scrolls on their own */
const RELEASE_EVENTS = ['wheel', 'touchstart', 'keydown'] as const

/**
 * ?date= in the URL: it follows the topmost visible day while scrolling, and
 * a link with it (a day "YYYY-MM-DD" or a month "YYYY-MM", e.g. from the
 * statistics) jumps there. After the jump the anchor keeps correcting while
 * months above fill and change height; real user input releases it.
 */
export function useDayAnchor(options: {
  scroller: Ref<HTMLElement | null>
  sectionEls: Map<string, HTMLElement>
  sections: Ref<TimelineSection[]>
  activeKey: Ref<string | null>
  fillSection: (section: TimelineSection) => Promise<void>
  /** called after every programmatic scroll */
  onScrolled: () => void
}) {
  const { scroller, sectionEls, sections, activeKey, fillSection, onScrolled } = options

  let anchor: string | null = null
  let holdTimer: ReturnType<typeof setTimeout> | undefined

  /** writes the topmost visible day into the URL, at the very top none */
  function writeTopmostDay() {
    const container = unref(scroller)
    const sectionEl = sectionEls.get(unref(activeKey) ?? '')
    if (!container || !sectionEl) {
      return
    }
    const containerTop = container.getBoundingClientRect().top
    let day: string | null = null
    for (const el of sectionEl.querySelectorAll<HTMLElement>('[id^="day-"]')) {
      if (el.getBoundingClientRect().top - containerTop > TOPMOST_DAY_OFFSET_PX) {
        break
      }
      day = el.id.slice('day-'.length)
    }
    writeUrlParams({ date: day })
  }

  /** scrolls back to the anchor, a no-op once it is released */
  function hold() {
    const container = unref(scroller)
    if (!anchor || !container) {
      return
    }
    // a month holds its start (its latest day) at the top
    const el =
      anchor.length === 7 ? sectionEls.get(anchor) : document.getElementById(`day-${anchor}`)
    if (!el) {
      return
    }
    container.scrollTop += el.getBoundingClientRect().top - container.getBoundingClientRect().top
    onScrolled()
  }

  function release() {
    anchor = null
    clearTimeout(holdTimer)
  }

  /** jumps to the day or month of the URL */
  async function restore() {
    const date = readUrlParam('date') ?? ''
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(date)) {
      return
    }
    const section = unref(sections).find((s) => s.key === date.slice(0, 7))
    if (!section) {
      return
    }
    if (date.length > 7) {
      await fillSection(section)
    }
    await nextTick()
    release()
    anchor = date
    hold()
    holdTimer = setTimeout(release, ANCHOR_HOLD_MS)
  }

  function listen() {
    for (const event of RELEASE_EVENTS) {
      unref(scroller)?.addEventListener(event, release, { passive: true })
    }
  }

  function dispose() {
    release()
    for (const event of RELEASE_EVENTS) {
      unref(scroller)?.removeEventListener(event, release)
    }
  }

  return { writeTopmostDay, hold, release, restore, listen, dispose }
}
