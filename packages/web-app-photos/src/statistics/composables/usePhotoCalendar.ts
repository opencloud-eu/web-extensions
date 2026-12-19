import { ref } from 'vue'
import { dayRangesOfYear } from '../../helpers'
import { usePhotoQueries } from '../../composables/usePhotoQueries'

export interface DayCount {
  /** "YYYY-MM-DD" */
  day: string
  count: number
}

/** photos per day of a year, one year at a time */
export function usePhotoCalendar() {
  const { countByTakenDate } = usePhotoQueries()

  const year = ref<number | null>(null)
  const days = ref<DayCount[]>([])
  // switching back to a year must not ask the server again
  const cache = new Map<number, DayCount[]>()
  let generation = 0

  async function fetchYear(wanted: number): Promise<DayCount[]> {
    const counts = await countByTakenDate(dayRangesOfYear(wanted))
    return counts.map(({ range, count }) => ({ day: range.from.slice(0, 10), count }))
  }

  async function show(wanted: number) {
    const current = ++generation
    year.value = wanted
    const cached = cache.get(wanted)
    if (cached) {
      days.value = cached
      return
    }
    try {
      const fetched = await fetchYear(wanted)
      cache.set(wanted, fetched)
      if (current === generation) {
        days.value = fetched
      }
    } catch (e) {
      console.error(e)
      if (current === generation) {
        days.value = []
      }
    }
  }

  return { year, days, show }
}
