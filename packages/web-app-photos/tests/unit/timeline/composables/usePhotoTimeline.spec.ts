import { beforeEach, describe, expect, it, vi } from 'vitest'
import { monthRange, yearRange } from '../../../../src/helpers'
import { Photo, SearchHit, SearchHitsContainer } from '../../../../src/types'
import { PhotoSearchRequest } from '../../../../src/composables/useGraphSearch'
import {
  SECTION_FILL_LIMIT,
  TimelineSection,
  usePhotoTimeline
} from '../../../../src/timeline/composables/usePhotoTimeline'

const search = vi.fn<(request: PhotoSearchRequest) => Promise<SearchHitsContainer>>()

vi.mock('../../../../src/composables/useGraphSearch', () => ({
  useGraphSearch: () => ({
    search,
    hitToPhoto: (hit: SearchHit): Photo =>
      ({ id: hit.resource.id, takenDateTime: hit.resource.photo.takenDateTime }) as Photo
  })
}))

function hit(id: string, takenDateTime: string): SearchHit {
  return { resource: { id, name: id, photo: { takenDateTime } } }
}

function bucket(range: { from: string; to: string }, count: number) {
  return {
    key: `bucket of ${range.from}`,
    count,
    aggregationFilterToken: `range(${range.from}, ${range.to})`
  }
}

function isAggregation(request: PhotoSearchRequest): boolean {
  return !!request.aggregations?.length
}

/** a library with photos in march and may 2024 and in january 2026 */
function answerSkeleton(request: PhotoSearchRequest): SearchHitsContainer {
  if (!isAggregation(request)) {
    return request.sortProperties[0].isDescending
      ? { hits: [hit('newest', '2026-01-15T10:00:00Z')] }
      : { hits: [hit('oldest', '2024-03-02T10:00:00Z')] }
  }
  const ranges = request.aggregations[0].bucketDefinition.ranges
  const byYear = ranges.length && ranges[0].to === yearRange(2024).to
  const buckets = byYear
    ? [bucket(yearRange(2024), 5), bucket(yearRange(2026), 2)]
    : [
        bucket(monthRange(2024, 3), 4),
        bucket(monthRange(2024, 5), 1),
        bucket(monthRange(2026, 1), 2)
      ]
  return { aggregations: [{ field: 'photo.takenDateTime', buckets }] }
}

describe('usePhotoTimeline', () => {
  beforeEach(() => {
    search.mockReset()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-04T12:00:00Z'))
  })

  describe('load', () => {
    it('builds a section per month with photos, newest first', async () => {
      search.mockImplementation((request) => Promise.resolve(answerSkeleton(request)))
      const { sections, total, load } = usePhotoTimeline()

      await load()

      expect(sections.value.map((s) => [s.key, s.count])).toEqual([
        ['2026-01', 2],
        ['2024-05', 1],
        ['2024-03', 4]
      ])
      expect(total.value).toBe(7)
    })

    it('asks for the years from the oldest to the newest photo, with RFC 3339 bounds', async () => {
      search.mockImplementation((request) => Promise.resolve(answerSkeleton(request)))
      const { load } = usePhotoTimeline()

      await load()

      const yearRanges = search.mock.calls[2][0].aggregations[0].bucketDefinition.ranges
      expect(yearRanges).toEqual([yearRange(2024), yearRange(2025), yearRange(2026)])
    })

    it('asks for the months of the years with photos only', async () => {
      search.mockImplementation((request) => Promise.resolve(answerSkeleton(request)))
      const { load } = usePhotoTimeline()

      await load()

      const monthRanges = search.mock.calls[3][0].aggregations[0].bucketDefinition.ranges
      expect(monthRanges).toHaveLength(24)
      expect(monthRanges[0]).toEqual(monthRange(2024, 1))
      expect(monthRanges[12]).toEqual(monthRange(2026, 1))
    })

    it('includes the months of photos dated in the future', async () => {
      vi.setSystemTime(new Date('2025-06-01T12:00:00Z'))
      search.mockImplementation((request) => Promise.resolve(answerSkeleton(request)))
      const { sections, load } = usePhotoTimeline()

      await load()

      expect(sections.value[0].key).toBe('2026-01')
    })

    it('stays empty without a photo with a taken date', async () => {
      search.mockResolvedValue({ hits: [] })
      const { sections, loading, load } = usePhotoTimeline()

      await load()

      expect(sections.value).toEqual([])
      expect(loading.value).toBe(false)
      expect(search).toHaveBeenCalledTimes(2)
    })

    it('sends the aggregation filters of a drilldown with every request', async () => {
      search.mockImplementation((request) => Promise.resolve(answerSkeleton(request)))
      const filters = ['photo.cameraModel:"ǂǂ506978656c203461"']
      const { load } = usePhotoTimeline(() => filters)

      await load()

      expect(search.mock.calls.map(([request]) => request.aggregationFilters)).toEqual([
        filters,
        filters,
        filters,
        filters
      ])
    })

    it('sends no aggregation filters without a drilldown', async () => {
      search.mockImplementation((request) => Promise.resolve(answerSkeleton(request)))
      const { load } = usePhotoTimeline()

      await load()

      expect(search.mock.calls[0][0].aggregationFilters).toBeUndefined()
    })

    it('reports a failed load', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      search.mockRejectedValue(new Error('boom'))
      const { error, loading, load } = usePhotoTimeline()

      await load()

      expect(error.value).toBe('boom')
      expect(loading.value).toBe(false)
    })

    it('drops the result of a load that a newer one overtook', async () => {
      let releaseFirst: (container: SearchHitsContainer) => void
      search.mockImplementationOnce(() => new Promise((resolve) => (releaseFirst = resolve)))
      search.mockResolvedValue({ hits: [] })
      const { sections, load } = usePhotoTimeline()

      const first = load()
      await load()
      releaseFirst({ hits: [hit('oldest', '2024-03-02T10:00:00Z')] })
      await first

      expect(sections.value).toEqual([])
      // the overtaken load stops after the oldest and the newest photo
      expect(search).toHaveBeenCalledTimes(4)
    })
  })

  describe('fillSection', () => {
    function section(count: number): TimelineSection {
      return { key: '2024-03', count, photos: null, filling: false, failed: false }
    }

    it('loads the photos of the month, newest first', async () => {
      search.mockResolvedValue({
        hits: [hit('a', '2024-03-02T10:00:00Z'), hit('b', '2024-03-20T10:00:00Z')]
      })
      const { fillSection } = usePhotoTimeline()
      const march = section(2)

      await fillSection(march)

      expect(march.photos.map((p) => p.id)).toEqual(['b', 'a'])
      const request = search.mock.calls[0][0]
      expect(request.query.queryString).toBe(
        'mediatype:image AND photo.takenDateTime>=2024-03-01T00:00:00Z AND photo.takenDateTime<2024-04-01T00:00:00Z'
      )
      expect(request.sortProperties).toEqual([{ name: 'photo.takenDateTime', isDescending: true }])
    })

    it('pages through a month with more photos than a page holds', async () => {
      const count = SECTION_FILL_LIMIT + 2
      const all = Array.from({ length: count }, (_, i) =>
        hit(`p${i}`, `2024-03-01T00:00:${String(i % 60).padStart(2, '0')}Z`)
      )
      search.mockImplementation((request) =>
        Promise.resolve({ hits: all.slice(request.from, request.from + request.size) })
      )
      const { fillSection } = usePhotoTimeline()
      const march = section(count)

      await fillSection(march)

      expect(march.photos).toHaveLength(count)
      expect(search.mock.calls.map(([request]) => [request.from, request.size])).toEqual([
        [0, SECTION_FILL_LIMIT],
        [SECTION_FILL_LIMIT, 2]
      ])
    })

    it('keeps a photo once that two pages return', async () => {
      const page = Array.from({ length: SECTION_FILL_LIMIT }, (_, i) =>
        hit(`p${i}`, '2024-03-01T00:00:00Z')
      )
      search.mockResolvedValueOnce({ hits: page })
      search.mockResolvedValueOnce({ hits: [page[0], hit('new', '2024-03-05T00:00:00Z')] })
      const { fillSection } = usePhotoTimeline()
      const march = section(SECTION_FILL_LIMIT + 2)

      await fillSection(march)

      expect(march.photos).toHaveLength(SECTION_FILL_LIMIT + 1)
    })

    it('does not load a section twice', async () => {
      search.mockResolvedValue({ hits: [hit('a', '2024-03-02T10:00:00Z')] })
      const { fillSection } = usePhotoTimeline()
      const march = section(1)

      await fillSection(march)
      await fillSection(march)

      expect(search).toHaveBeenCalledTimes(1)
    })

    it('leaves a section that failed to load open for another try', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      search.mockRejectedValueOnce(new Error('boom'))
      search.mockResolvedValue({ hits: [hit('a', '2024-03-02T10:00:00Z')] })
      const { fillSection } = usePhotoTimeline()
      const march = section(1)

      await fillSection(march)
      expect(march.photos).toBeNull()
      expect(march.filling).toBe(false)
      expect(march.failed).toBe(true)

      await fillSection(march)
      expect(march.photos).toHaveLength(1)
      expect(march.failed).toBe(false)
    })

    it('drops the pages of a fill that failed halfway', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const page = Array.from({ length: SECTION_FILL_LIMIT }, (_, i) =>
        hit(`p${i}`, '2024-03-01T00:00:00Z')
      )
      search.mockResolvedValueOnce({ hits: page })
      search.mockRejectedValueOnce(new Error('boom'))
      const { fillSection } = usePhotoTimeline()
      const march = section(SECTION_FILL_LIMIT + 2)

      await fillSection(march)

      expect(march.photos).toBeNull()
      expect(march.failed).toBe(true)
    })

    it('lets a second caller wait for the fill that is already running', async () => {
      let release: (container: SearchHitsContainer) => void
      search.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)))
      const { fillSection } = usePhotoTimeline()
      const march = section(1)

      const first = fillSection(march)
      let joined = false
      const second = fillSection(march).then(() => (joined = true))
      await Promise.resolve()
      expect(joined).toBe(false)

      release({ hits: [hit('a', '2024-03-02T10:00:00Z')] })
      await Promise.all([first, second])

      expect(march.photos).toHaveLength(1)
      expect(search).toHaveBeenCalledTimes(1)
    })
  })
})
