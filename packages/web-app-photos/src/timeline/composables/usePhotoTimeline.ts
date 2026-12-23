import { computed, ref, toRaw, unref } from 'vue'
import { Photo } from '../../types'
import { monthRange, yearRange } from '../../helpers'
import { useGraphSearch } from '../../composables/useGraphSearch'
import { takenWithinQuery, usePhotoQueries } from '../../composables/usePhotoQueries'

/** the graph endpoint clamps page sizes to 500 */
export const SECTION_FILL_LIMIT = 500

export interface TimelineSection {
  /** month key, "YYYY-MM" */
  key: string
  count: number
  /** null until filled */
  photos: Photo[] | null
  filling: boolean
  /** the last fill failed, the month can be filled again */
  failed: boolean
}

/**
 * The months of the library as a skeleton from the date histogram, each
 * filled with its photos on demand. The aggregation filters narrow every
 * request to the buckets a drilldown picked, e.g. a camera or a tag of the
 * statistics page.
 */
export function usePhotoTimeline(aggregationFilters?: () => string[]) {
  const { search, hitToPhoto } = useGraphSearch()
  const { countByTakenDate, takenDateTimeEdge } = usePhotoQueries()

  const sections = ref<TimelineSection[]>([])
  const loading = ref(true)
  const error = ref<string | null>(null)
  // stale async loads (rapid filter changes) must not clobber newer results
  let loadGeneration = 0
  const runningFills = new WeakMap<TimelineSection, Promise<void>>()

  /** undefined without a drilldown, so the request carries no empty list */
  function filters(): string[] | undefined {
    const active = aggregationFilters?.() ?? []
    return active.length ? active : undefined
  }
  const total = computed(() => unref(sections).reduce((sum, s) => sum + s.count, 0))

  async function load() {
    const generation = ++loadGeneration
    loading.value = true
    error.value = null
    sections.value = []
    try {
      const [oldest, newest] = await Promise.all([
        takenDateTimeEdge(false, filters()),
        takenDateTimeEdge(true, filters())
      ])
      if (generation !== loadGeneration || !oldest || !newest) {
        return
      }
      const yearRanges = []
      for (let year = Number(oldest.slice(0, 4)); year <= Number(newest.slice(0, 4)); year++) {
        yearRanges.push(yearRange(year))
      }
      const yearCounts = await countByTakenDate(yearRanges, filters())
      if (generation !== loadGeneration) {
        return
      }
      const years = yearCounts
        .filter(({ count }) => count > 0)
        .map(({ range }) => Number(range.from.slice(0, 4)))
      if (!years.length) {
        return
      }

      const monthRanges = years.flatMap((year) =>
        Array.from({ length: 12 }, (_, i) => monthRange(year, i + 1))
      )
      const monthCounts = await countByTakenDate(monthRanges, filters())
      if (generation !== loadGeneration) {
        return
      }
      sections.value = monthCounts
        .filter(({ count }) => count > 0)
        .map(({ range, count }): TimelineSection => ({
          key: range.from.slice(0, 7),
          count,
          photos: null,
          filling: false,
          failed: false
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

  async function runFill(section: TimelineSection) {
    section.filling = true
    section.failed = false
    try {
      const [year, month] = section.key.split('-').map(Number)
      const queryString = takenWithinQuery(monthRange(year, month))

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
      // a failed fill (expired session, server restart) leaves the month
      // unfilled, so it can be filled again instead of staying cut short
      section.photos = null
      section.failed = true
    } finally {
      section.filling = false
    }
  }

  /** resolves once the month is filled, a second call joins the running fill */
  function fillSection(section: TimelineSection): Promise<void> {
    const key = toRaw(section)
    const running = runningFills.get(key)
    if (running) {
      return running
    }
    if (section.photos !== null) {
      return Promise.resolve()
    }
    const fill = runFill(section).finally(() => runningFills.delete(key))
    runningFills.set(key, fill)
    return fill
  }

  return { sections, loading, error, total, load, fillSection }
}
