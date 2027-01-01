import { ref, unref } from 'vue'
import { MemoryGroup, Photo } from '../../types'
import { dayRange, monthRange, RangeCount } from '../../helpers'
import { useGraphSearch } from '../../composables/useGraphSearch'
import { usePhotoImages } from '../../composables/usePhotoImages'
import { takenWithinQuery, usePhotoQueries } from '../../composables/usePhotoQueries'

const MEMORY_YEARS_BACK = 15
const MEMORY_MAX_GROUPS = 4
const MEMORY_PHOTOS_PER_GROUP = 6
/** how many candidates to draw the random memories from */
const MEMORY_CANDIDATE_LIMIT = 200
/** fewer photos than this across all anniversaries widens day ranges to month */
const MEMORY_DAY_MODE_MINIMUM = 4

export type MemoryMode = 'day' | 'month'

/** Fisher-Yates shuffle on a copy, then take count */
function sample<T>(items: T[], count: number): T[] {
  const pool = [...items]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

/** false for February 29 in a year without one */
function dayExists(year: number, month: number, day: number): boolean {
  return new Date(Date.UTC(year, month - 1, day)).getUTCMonth() === month - 1
}

/** "x years ago" anniversary groups: photos taken on this day (or month) over the years */
export function useMemories() {
  const { search, hitToPhoto } = useGraphSearch()
  const { countByTakenDate } = usePhotoQueries()
  const { attachThumbnail } = usePhotoImages()

  const groups = ref<MemoryGroup[]>([])
  const mode = ref<MemoryMode>('day')

  async function load() {
    const now = new Date()
    const month = now.getMonth() + 1
    const day = now.getDate()
    const years = Array.from({ length: MEMORY_YEARS_BACK }, (_, i) => now.getFullYear() - (i + 1))

    function probe(probeMode: MemoryMode): Promise<RangeCount[]> {
      return countByTakenDate(
        probeMode === 'day'
          ? years.filter((year) => dayExists(year, month, day)).map((y) => dayRange(y, month, day))
          : years.map((year) => monthRange(year, month))
      )
    }

    let probed: MemoryMode = 'day'
    let counts = await probe('day')
    let total = counts.reduce((sum, c) => sum + c.count, 0)
    if (total < MEMORY_DAY_MODE_MINIMUM) {
      probed = 'month'
      counts = await probe('month')
      total = counts.reduce((sum, c) => sum + c.count, 0)
    }
    mode.value = probed
    if (total === 0) {
      groups.value = []
      return
    }

    // the years are requested newest first, so the most recent anniversaries win
    const nonEmpty = counts.filter((c) => c.count > 0).slice(0, MEMORY_MAX_GROUPS)

    const loaded = await Promise.all(
      nonEmpty.map(async ({ range, count }) => {
        const year = Number(range.from.slice(0, 4))
        const container = await search({
          query: { queryString: takenWithinQuery(range) },
          size: Math.min(count, MEMORY_CANDIDATE_LIMIT)
        })
        const candidates = (container.hits ?? [])
          .map(hitToPhoto)
          .filter((p): p is Photo => p !== null)
        // a fresh random draw per visit, shown in chronological order
        const photos = sample(candidates, MEMORY_PHOTOS_PER_GROUP).sort((a, b) =>
          a.takenDateTime.localeCompare(b.takenDateTime)
        )
        return { yearsAgo: now.getFullYear() - year, year, photos }
      })
    )
    groups.value = loaded.filter((g) => g.photos.length > 0)
    // through the reactive groups, a url set on the plain photos would not show
    unref(groups).forEach((g) => g.photos.forEach((p) => attachThumbnail(p)))
  }

  return { groups, mode, load }
}
