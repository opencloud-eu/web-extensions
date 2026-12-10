import { ref, unref, type Ref } from 'vue'
import { TimelineSection } from './usePhotoTimeline'

/** how far below the top edge a month has to reach to count as the current one */
const ACTIVE_OFFSET_PX = 80

export interface ScrollPosition {
  /** month key */
  key: string
  /** 0..1 progress within that month */
  within: number
}

interface DayGeometry {
  /** relative to the top of the month */
  top: number
  height: number
  /** the photos of the month before this day */
  before: number
  count: number
}

export interface MonthGeometry {
  top: number
  height: number
  /** empty until the month is filled and was on screen */
  days: DayGeometry[]
}

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1)
}

function photoCount(days: DayGeometry[]): number {
  const last = days[days.length - 1]
  return last.before + last.count
}

/**
 * How far a pixel offset is into a month, 0..1. Counted in photos where the
 * days are known: the days of a month get their real height only when they
 * come on screen, so a share of its pixels would jump while it is scrolled.
 */
export function withinMonth(month: MonthGeometry, y: number): number {
  if (!month.days.length) {
    return clamp(y / Math.max(month.height, 1))
  }
  for (const day of month.days) {
    if (y < day.top + day.height) {
      const intoDay = clamp((y - day.top) / Math.max(day.height, 1))
      return (day.before + day.count * intoDay) / photoCount(month.days)
    }
  }
  return 1
}

/** the pixel offset into a month for a 0..1 progress, the inverse of withinMonth */
export function offsetInMonth(month: MonthGeometry, within: number): number {
  if (!month.days.length) {
    return clamp(within) * month.height
  }
  const target = clamp(within) * photoCount(month.days)
  for (const day of month.days) {
    if (target <= day.before + day.count) {
      return day.top + ((target - day.before) / Math.max(day.count, 1)) * day.height
    }
  }
  return month.height
}

/** the month at the top of the scroller and how far the scroll is into it */
export function useActiveSection(options: {
  scroller: Ref<HTMLElement | null>
  sectionEls: Map<string, HTMLElement>
  sections: Ref<TimelineSection[]>
}) {
  const { scroller, sectionEls, sections } = options

  const activeKey = ref<string | null>(null)
  const scrollPosition = ref<ScrollPosition | null>(null)
  // reading offsetTop per scroll frame forces layout, so measure on resize only
  const geometry = new Map<string, MonthGeometry>()
  let frame: number | undefined

  function measureDays(el: HTMLElement): DayGeometry[] {
    // by rectangles: a month contains its layout, so the offsetTop of a day
    // counts from the month already, not from the scroller like that of the month
    const monthTop = el.getBoundingClientRect().top
    let before = 0
    return [...el.querySelectorAll<HTMLElement>(':scope > [data-day-count]')].map((dayEl) => {
      const rect = dayEl.getBoundingClientRect()
      const count = Number(dayEl.dataset.dayCount)
      const day = { top: rect.top - monthTop, height: rect.height, before, count }
      before += count
      return day
    })
  }

  function measure() {
    const container = unref(scroller)
    const viewTop = container?.scrollTop ?? 0
    const viewBottom = viewTop + (container?.clientHeight ?? 0)
    for (const [key, el] of sectionEls) {
      const top = el.offsetTop
      const height = el.offsetHeight
      // only a month on screen has its days laid out, asking the others
      // would force the layout that content-visibility saves
      const onScreen = top < viewBottom && top + height > viewTop
      const days = onScreen ? measureDays(el) : (geometry.get(key)?.days ?? [])
      geometry.set(key, { top, height, days })
    }
  }

  /** the scroll offset of a 0..1 progress within a month */
  function offsetOf(key: string, within: number): number | undefined {
    const measured = geometry.get(key)
    return measured && measured.top + offsetInMonth(measured, within)
  }

  function update() {
    const container = unref(scroller)
    if (!container) {
      return
    }
    const threshold = container.scrollTop + ACTIVE_OFFSET_PX
    let current: ScrollPosition | null = null
    for (const section of unref(sections)) {
      const measured = geometry.get(section.key)
      if (!measured) {
        continue
      }
      if (measured.top > threshold) {
        break
      }
      current = { key: section.key, within: withinMonth(measured, threshold - measured.top) }
    }
    const first = unref(sections)[0]
    scrollPosition.value = current ?? (first ? { key: first.key, within: 0 } : null)
    activeKey.value = unref(scrollPosition)?.key ?? null
  }

  function scheduleUpdate() {
    if (frame !== undefined) {
      return
    }
    frame = requestAnimationFrame(() => {
      frame = undefined
      update()
    })
  }

  function dispose() {
    if (frame !== undefined) {
      cancelAnimationFrame(frame)
    }
  }

  return { activeKey, scrollPosition, measure, offsetOf, update, scheduleUpdate, dispose }
}
