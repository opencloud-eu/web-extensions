import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SearchHitsContainer } from '../../../src/types'
import { PhotoSearchRequest } from '../../../src/composables/useGraphSearch'
import { usePhotoCalendar } from '../../../src/composables/usePhotoCalendar'

const search = vi.fn<(request: PhotoSearchRequest) => Promise<SearchHitsContainer>>()

vi.mock('../../../src/composables/useGraphSearch', () => ({
  useGraphSearch: () => ({ search })
}))

/** answers a day aggregation with the given counts per "YYYY-MM-DD" */
function answer(counts: Record<string, number>) {
  return (request: PhotoSearchRequest): Promise<SearchHitsContainer> =>
    Promise.resolve({
      aggregations: [
        {
          field: 'photo.takenDateTime',
          buckets: request.aggregations[0].bucketDefinition.ranges
            .filter((range) => counts[range.from.slice(0, 10)])
            .map((range) => ({
              key: `bucket of ${range.from}`,
              count: counts[range.from.slice(0, 10)],
              aggregationFilterToken: `range(${range.from}, ${range.to})`
            }))
        }
      ]
    })
}

describe('usePhotoCalendar', () => {
  beforeEach(() => {
    search.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('counts the photos of every day of the year', async () => {
    search.mockImplementation(answer({ '2020-02-29': 3, '2020-12-31': 1 }))
    const { year, days, show } = usePhotoCalendar()
    await show(2020)

    expect(year.value).toBe(2020)
    expect(days.value).toHaveLength(366)
    expect(days.value[0]).toEqual({ day: '2020-01-01', count: 0 })
    expect(days.value[59]).toEqual({ day: '2020-02-29', count: 3 })
    expect(days.value[365]).toEqual({ day: '2020-12-31', count: 1 })
  })

  it('asks for a year only once', async () => {
    search.mockImplementation(answer({ '2021-05-01': 2 }))
    const { days, show } = usePhotoCalendar()
    await show(2021)
    await show(2022)
    await show(2021)

    expect(search).toHaveBeenCalledTimes(2)
    expect(days.value[120]).toEqual({ day: '2021-05-01', count: 2 })
  })

  it('shows the year picked last when an earlier answer comes late', async () => {
    let finishSlow: (container: SearchHitsContainer) => void
    search.mockImplementationOnce(() => new Promise((resolve) => (finishSlow = resolve)))
    search.mockImplementationOnce(answer({ '2023-08-20': 1 }))
    const { year, days, show } = usePhotoCalendar()
    const slow = show(2022)
    await show(2023)
    finishSlow({ aggregations: [] })
    await slow

    expect(year.value).toBe(2023)
    expect(days.value[231]).toEqual({ day: '2023-08-20', count: 1 })
  })

  it('is empty when the year cannot be loaded', async () => {
    search.mockRejectedValue(new Error('boom'))
    const { days, loading, show } = usePhotoCalendar()
    await show(2020)

    expect(days.value).toEqual([])
    expect(loading.value).toBe(false)
  })
})
