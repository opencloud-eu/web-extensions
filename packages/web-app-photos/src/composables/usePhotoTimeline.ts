import { computed, ref } from 'vue'
import { AggregationOption, Photo } from '../types'
import { countsByRange, DateRange, monthRange, yearRange } from '../helpers'
import { useGraphSearch } from './useGraphSearch'

/** the graph endpoint clamps page sizes to 500 */
export const SECTION_FILL_LIMIT = 500

export interface TimelineSection {
  /** month key, "YYYY-MM" */
  key: string
  count: number
  /** null until filled */
  photos: Photo[] | null
  filling: boolean
}

/**
 * Skeleton-load per date histogram, viewport-fill per range query: one
 * mechanic for the timeline and the album view, only the query scope differs.
 * The aggregation filters narrow every request to the buckets a drilldown
 * picked, e.g. a camera or a place of the statistics page.
 */
export function usePhotoTimeline(baseQuery: () => string, aggregationFilters?: () => string[]) {
  const { search, hitToPhoto, attachThumbnail } = useGraphSearch()

  const sections = ref<TimelineSection[]>([])
  const loading = ref(true)
  const error = ref<string | null>(null)
  // stale async loads (rapid query changes) must not clobber newer results
  let loadGeneration = 0

  /** undefined without a drilldown, so the request carries no empty list */
  function filters(): string[] | undefined {
    const active = aggregationFilters?.() ?? []
    return active.length ? active : undefined
  }
  const total = computed(() => sections.value.reduce((sum, s) => sum + s.count, 0))

  /** the requested ranges that have photos, with their counts */
  async function aggregate(ranges: DateRange[]) {
    const aggregation: AggregationOption = {
      field: 'photo.takenDateTime',
      bucketDefinition: { sortBy: 'keyAsString', ranges }
    }
    const container = await search({
      query: { queryString: baseQuery() },
      size: 0,
      aggregations: [aggregation],
      aggregationFilters: filters()
    })
    const buckets = container.aggregations?.find((a) => a.field === 'photo.takenDateTime')?.buckets
    return countsByRange(ranges, buckets).filter(({ count }) => count > 0)
  }

  /** the year of the oldest photo with a taken date, undefined without any */
  async function firstYear(): Promise<number | undefined> {
    const container = await search({
      query: { queryString: `(${baseQuery()}) AND photo.takenDateTime>=1800-01-01T00:00:00Z` },
      size: 1,
      sortProperties: [{ name: 'photo.takenDateTime', isDescending: false }],
      aggregationFilters: filters()
    })
    const taken = container.hits?.[0]?.resource?.photo?.takenDateTime
    return taken ? Number(taken.slice(0, 4)) : undefined
  }

  async function load() {
    const generation = ++loadGeneration
    loading.value = true
    error.value = null
    sections.value = []
    try {
      const first = await firstYear()
      if (generation !== loadGeneration || first === undefined) {
        return
      }
      const yearRanges = []
      for (let year = first; year <= new Date().getFullYear(); year++) {
        yearRanges.push(yearRange(year))
      }
      const yearCounts = await aggregate(yearRanges)
      if (generation !== loadGeneration) {
        return
      }
      const years = yearCounts.map(({ range }) => Number(range.from.slice(0, 4)))
      if (!years.length) {
        return
      }

      const monthRanges = years.flatMap((year) =>
        Array.from({ length: 12 }, (_, i) => monthRange(year, i + 1))
      )
      const monthCounts = await aggregate(monthRanges)
      if (generation !== loadGeneration) {
        return
      }
      sections.value = monthCounts
        .map(({ range, count }): TimelineSection => ({
          key: range.from.slice(0, 7),
          count,
          photos: null,
          filling: false
        }))
        .sort((a, b) => b.key.localeCompare(a.key))
    } catch (e) {
      if (generation === loadGeneration) {
        console.error(e)
        error.value = e instanceof Error ? e.message : String(e)
      }
    } finally {
      if (generation === loadGeneration) {
        loading.value = false
      }
    }
  }

  async function fillSection(section: TimelineSection) {
    if (section.photos !== null || section.filling) {
      return
    }
    section.filling = true
    try {
      const [year, month] = section.key.split('-').map(Number)
      const { from, to } = monthRange(year, month)
      const queryString = `(${baseQuery()}) AND photo.takenDateTime>=${from} AND photo.takenDateTime<${to}`

      // page through with `from` offsets on a server-sorted result, render
      // progressively, dedupe across pages (the index may move between
      // requests)
      const collected: Photo[] = []
      const seen = new Set<string>()
      for (let offset = 0; offset < section.count; offset += SECTION_FILL_LIMIT) {
        const container = await search({
          query: { queryString },
          from: offset,
          size: Math.min(section.count - offset, SECTION_FILL_LIMIT),
          sortProperties: [{ name: 'photo.takenDateTime', isDescending: true }],
          aggregationFilters: filters()
        })
        const photos = (container.hits ?? [])
          .map(hitToPhoto)
          .filter((p): p is Photo => p !== null && !seen.has(p.id))
        for (const photo of photos) {
          seen.add(photo.id)
        }
        collected.push(...photos)
        section.photos = [...collected].sort((a, b) =>
          b.takenDateTime.localeCompare(a.takenDateTime)
        )
        if ((container.hits?.length ?? 0) < SECTION_FILL_LIMIT) {
          break
        }
      }
      section.photos ??= []
    } catch (e) {
      console.error('[photos] failed to fill timeline section', section.key, e)
      // keep photos null: a failed fill (expired session, server restart)
      // must stay retryable instead of showing an empty month forever
    } finally {
      section.filling = false
    }
  }

  return { sections, loading, error, total, load, fillSection, attachThumbnail }
}
