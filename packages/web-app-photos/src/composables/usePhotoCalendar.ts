import { ref } from 'vue'
import { countsByRange, dayRangesOfYear } from '../helpers'
import { useGraphSearch } from './useGraphSearch'

const PHOTO_QUERY = 'mediatype:image'

export interface DayCount {
  /** "YYYY-MM-DD" */
  day: string
  count: number
}

/** photos per day of a year, one year at a time */
export function usePhotoCalendar() {
  const { search } = useGraphSearch()

  const year = ref<number | null>(null)
  const days = ref<DayCount[]>([])
  const loading = ref(false)
  // switching back to a year must not ask the server again
  const cache = new Map<number, DayCount[]>()
  let generation = 0

  async function fetchYear(wanted: number): Promise<DayCount[]> {
    const ranges = dayRangesOfYear(wanted)
    const container = await search({
      query: { queryString: PHOTO_QUERY },
      size: 0,
      aggregations: [
        { field: 'photo.takenDateTime', bucketDefinition: { sortBy: 'keyAsString', ranges } }
      ]
    })
    const buckets = container.aggregations?.find(
      (a) => a.field === 'photo.takenDateTime' && !a['@libre.graph.metric']
    )?.buckets
    return countsByRange(ranges, buckets).map(({ range, count }) => ({
      day: range.from.slice(0, 10),
      count
    }))
  }

  async function show(wanted: number) {
    const current = ++generation
    year.value = wanted
    const cached = cache.get(wanted)
    if (cached) {
      days.value = cached
      loading.value = false
      return
    }
    loading.value = true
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
    } finally {
      if (current === generation) {
        loading.value = false
      }
    }
  }

  return { year, days, loading, show }
}
