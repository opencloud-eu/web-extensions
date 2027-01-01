import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isReactive } from 'vue'
import { dayRange, monthRange } from '../../../../src/helpers'
import { Photo, SearchHit, SearchHitsContainer } from '../../../../src/types'
import { PhotoSearchRequest } from '../../../../src/composables/useGraphSearch'
import { useMemories } from '../../../../src/timeline/composables/useMemories'

const search = vi.fn<(request: PhotoSearchRequest) => Promise<SearchHitsContainer>>()
const attachThumbnail = vi.fn()

vi.mock('../../../../src/composables/useGraphSearch', () => ({
  useGraphSearch: () => ({
    search,
    hitToPhoto: (hit: SearchHit): Photo =>
      ({ id: hit.resource.id, takenDateTime: hit.resource.photo.takenDateTime }) as Photo
  })
}))

vi.mock('../../../../src/composables/usePhotoImages', () => ({
  usePhotoImages: () => ({ attachThumbnail })
}))

function hits(count: number, day: string): SearchHit[] {
  return Array.from({ length: count }, (_, i) => ({
    resource: {
      id: `${day}-${i}`,
      name: `${i}.jpg`,
      photo: { takenDateTime: `${day}T10:${String(i).padStart(2, '0')}:00Z` }
    }
  }))
}

function bucket(range: { from: string; to: string }, count: number) {
  return {
    key: `bucket of ${range.from}`,
    count,
    aggregationFilterToken: `range(${range.from}, ${range.to})`
  }
}

function ranges(request: PhotoSearchRequest) {
  return request.aggregations[0].bucketDefinition.ranges
}

describe('useMemories', () => {
  beforeEach(() => {
    search.mockReset()
    attachThumbnail.mockReset()
    vi.useFakeTimers()
    // local time, the anniversaries follow the calendar of the user
    vi.setSystemTime(new Date(2026, 11, 4, 12))
  })

  it('probes this day of the past 15 years with RFC 3339 bounds', async () => {
    search.mockResolvedValue({})
    const { load } = useMemories()

    await load()

    const probed = ranges(search.mock.calls[0][0])
    expect(probed).toHaveLength(15)
    expect(probed[0]).toEqual(dayRange(2025, 12, 4))
    expect(probed[14]).toEqual(dayRange(2011, 12, 4))
  })

  it('skips the years without a February 29', async () => {
    vi.setSystemTime(new Date(2028, 1, 29, 12))
    search.mockResolvedValue({})
    const { load } = useMemories()

    await load()

    expect(ranges(search.mock.calls[0][0])).toEqual([
      dayRange(2024, 2, 29),
      dayRange(2020, 2, 29),
      dayRange(2016, 2, 29)
    ])
  })

  it('groups the photos of this day by year, the most recent years first', async () => {
    search.mockImplementation((request) => {
      if (request.aggregations) {
        return Promise.resolve({
          aggregations: [
            {
              field: 'photo.takenDateTime',
              buckets: [bucket(dayRange(2020, 12, 4), 3), bucket(dayRange(2024, 12, 4), 2)]
            }
          ]
        })
      }
      const year = request.query.queryString.includes('2024-12-04') ? 2024 : 2020
      return Promise.resolve({ hits: hits(year === 2024 ? 2 : 3, `${year}-12-04`) })
    })
    const { groups, mode, load } = useMemories()

    await load()

    expect(mode.value).toBe('day')
    expect(groups.value.map((g) => [g.year, g.yearsAgo, g.photos.length])).toEqual([
      [2024, 2, 2],
      [2020, 6, 3]
    ])
    expect(search.mock.calls[1][0].query.queryString).toBe(
      'mediatype:image AND photo.takenDateTime>=2024-12-04T00:00:00Z AND photo.takenDateTime<2024-12-05T00:00:00Z'
    )
    expect(attachThumbnail).toHaveBeenCalledTimes(5)
  })

  it('shows the photos of a group in the order they were taken', async () => {
    search.mockImplementation((request) =>
      Promise.resolve(
        request.aggregations
          ? {
              aggregations: [
                { field: 'photo.takenDateTime', buckets: [bucket(dayRange(2024, 12, 4), 5)] }
              ]
            }
          : { hits: hits(5, '2024-12-04') }
      )
    )
    const { groups, load } = useMemories()

    await load()

    const taken = groups.value[0].photos.map((p) => p.takenDateTime)
    expect(taken).toEqual([...taken].sort())
  })

  it('shows a thumbnail as soon as it is attached', async () => {
    search.mockImplementation((request) =>
      Promise.resolve(
        request.aggregations
          ? {
              aggregations: [
                { field: 'photo.takenDateTime', buckets: [bucket(dayRange(2024, 12, 4), 5)] }
              ]
            }
          : { hits: hits(5, '2024-12-04') }
      )
    )
    const { groups, load } = useMemories()

    await load()

    // attaching sets the url on the photo it gets, only a reactive one is rendered again
    expect(attachThumbnail).toHaveBeenCalledTimes(5)
    expect(attachThumbnail.mock.calls.every(([photo]) => isReactive(photo))).toBe(true)
    expect(attachThumbnail.mock.calls[0][0]).toBe(groups.value[0].photos[0])
  })

  it('shows at most 6 photos of a group and 4 groups', async () => {
    search.mockImplementation((request) => {
      if (request.aggregations) {
        const buckets = [2025, 2024, 2023, 2022, 2021].map((y) => bucket(dayRange(y, 12, 4), 20))
        return Promise.resolve({ aggregations: [{ field: 'photo.takenDateTime', buckets }] })
      }
      return Promise.resolve({ hits: hits(20, '2024-12-04') })
    })
    const { groups, load } = useMemories()

    await load()

    expect(groups.value.map((g) => g.year)).toEqual([2025, 2024, 2023, 2022])
    expect(groups.value.every((g) => g.photos.length === 6)).toBe(true)
  })

  it('widens to the month when this day has too few photos', async () => {
    search.mockImplementation((request) => {
      if (!request.aggregations) {
        return Promise.resolve({ hits: hits(4, '2023-12-24') })
      }
      const byDay = ranges(request)[0].to === dayRange(2025, 12, 4).to
      const buckets = byDay ? [bucket(dayRange(2023, 12, 4), 1)] : [bucket(monthRange(2023, 12), 4)]
      return Promise.resolve({ aggregations: [{ field: 'photo.takenDateTime', buckets }] })
    })
    const { groups, mode, load } = useMemories()

    await load()

    expect(mode.value).toBe('month')
    expect(groups.value.map((g) => [g.year, g.photos.length])).toEqual([[2023, 4]])
  })

  it('has no groups in a library without photos around this date', async () => {
    search.mockResolvedValue({})
    const { groups, load } = useMemories()

    await load()

    expect(groups.value).toEqual([])
    // the day probe and the month probe, nothing to fetch after
    expect(search).toHaveBeenCalledTimes(2)
  })
})
