import { beforeEach, describe, expect, it, vi } from 'vitest'
import { monthRange } from '../../../../src/helpers'
import { SearchHitsContainer } from '../../../../src/types'
import { PhotoSearchRequest } from '../../../../src/composables/useGraphSearch'
import { usePhotoLibrary } from '../../../../src/statistics/composables/usePhotoLibrary'

const search = vi.fn<(request: PhotoSearchRequest) => Promise<SearchHitsContainer>>()

vi.mock('../../../../src/composables/useGraphSearch', () => ({
  useGraphSearch: () => ({ search })
}))

const overview: SearchHitsContainer = {
  total: 42,
  aggregations: [
    {
      field: 'photo.cameraModel',
      buckets: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((key, i) => ({ key, count: 10 - i }))
    },
    { field: '@libre.graph.tags', buckets: [{ key: 'beach', count: 3 }] },
    { field: 'size', '@libre.graph.metric': { kind: 'sum', value: 1234 } },
    { field: 'photo.focalLength', '@libre.graph.metric': { kind: 'avg', value: 35 } },
    { field: 'photo.iso', '@libre.graph.metric': { kind: 'max', value: 6400 } }
  ]
}

function bucket(range: { from: string; to: string }, count: number) {
  return {
    key: `bucket of ${range.from}`,
    count,
    aggregationFilterToken: `range(${range.from}, ${range.to})`
  }
}

function isVideoCount(request: PhotoSearchRequest): boolean {
  return request.query.queryString === 'mediatype:video'
}

function isEdge(request: PhotoSearchRequest): boolean {
  return request.size === 1
}

function isOverview(request: PhotoSearchRequest): boolean {
  return request.aggregations?.length > 1
}

/** a library from november 2022 to february 2023, with photos in two of the months */
function answer(request: PhotoSearchRequest): SearchHitsContainer {
  if (isVideoCount(request)) {
    return { total: 7 }
  }
  if (isEdge(request)) {
    const takenDateTime = request.sortProperties[0].isDescending
      ? '2023-02-01T08:00:00Z'
      : '2022-11-20T16:36:58Z'
    return { hits: [{ resource: { id: 'edge', photo: { takenDateTime } } }] }
  }
  if (isOverview(request)) {
    return overview
  }
  return {
    aggregations: [
      {
        field: 'photo.takenDateTime',
        buckets: [bucket(monthRange(2022, 11), 5), bucket(monthRange(2023, 2), 2)]
      }
    ]
  }
}

function requests(): PhotoSearchRequest[] {
  return search.mock.calls.map(([request]) => request)
}

describe('usePhotoLibrary', () => {
  beforeEach(() => {
    search.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('asks for the cameras, the tags and the metrics of all photos in one request', async () => {
    search.mockImplementation((request) => Promise.resolve(answer(request)))
    await usePhotoLibrary().load()

    const request = requests().find(isOverview)
    expect(request.query).toEqual({ queryString: 'mediatype:image' })
    expect(request.aggregations).toEqual([
      {
        field: 'photo.cameraModel',
        size: 100,
        bucketDefinition: { sortBy: 'count', isDescending: true }
      },
      {
        field: '@libre.graph.tags',
        size: 7,
        bucketDefinition: { sortBy: 'count', isDescending: true }
      },
      { field: 'size', '@libre.graph.metricDefinition': { kind: 'sum' } },
      { field: 'photo.focalLength', '@libre.graph.metricDefinition': { kind: 'avg' } },
      { field: 'photo.fNumber', '@libre.graph.metricDefinition': { kind: 'avg' } },
      { field: 'photo.iso', '@libre.graph.metricDefinition': { kind: 'max' } },
      { field: 'image.width', '@libre.graph.metricDefinition': { kind: 'max' } }
    ])
  })

  it('reads the totals of the library', async () => {
    search.mockImplementation((request) => Promise.resolve(answer(request)))
    const { load, stats, loading, error } = usePhotoLibrary()
    await load()

    expect(stats.value).toEqual({
      totalPhotos: 42,
      totalBytes: 1234,
      cameraCount: 7,
      videoCount: 7
    })
    expect(loading.value).toBe(false)
    expect(error.value).toBeNull()
  })

  it('keeps the five cameras with the most photos and sums up the others', async () => {
    search.mockImplementation((request) => Promise.resolve(answer(request)))
    const { load, cameras, otherCamerasCount, tags } = usePhotoLibrary()
    await load()

    expect(cameras.value.map((c) => c.key)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(otherCamerasCount.value).toBe(5 + 4)
    expect(tags.value.buckets).toEqual([{ key: 'beach', count: 3 }])
  })

  it('lists only the exif facts the server answered', async () => {
    search.mockImplementation((request) => Promise.resolve(answer(request)))
    const { load, exifFacts } = usePhotoLibrary()
    await load()

    expect(exifFacts.value).toEqual([
      { kind: 'focalLength', value: 35 },
      { kind: 'iso', value: 6400 }
    ])
  })

  it('counts every month from the oldest to the newest photo', async () => {
    search.mockImplementation((request) => Promise.resolve(answer(request)))
    const { load, monthly, years } = usePhotoLibrary()
    await load()

    expect(years.value).toEqual([2022, 2023])
    expect(monthly.value.buckets).toEqual([
      { key: '2022-11', count: 5 },
      { key: '2022-12', count: 0 },
      { key: '2023-01', count: 0 },
      { key: '2023-02', count: 2 }
    ])
  })

  it('does without the video count when it cannot be loaded', async () => {
    search.mockImplementation((request) =>
      isVideoCount(request) ? Promise.reject(new Error('boom')) : Promise.resolve(answer(request))
    )
    const { load, stats, error } = usePhotoLibrary()
    await load()

    expect(stats.value.totalPhotos).toBe(42)
    expect(stats.value.videoCount).toBeUndefined()
    expect(error.value).toBeNull()
  })

  it('has no months without photos with a taken date', async () => {
    search.mockImplementation((request) =>
      Promise.resolve(isEdge(request) ? { hits: [] } : answer(request))
    )
    const { load, monthly, years } = usePhotoLibrary()
    await load()

    expect(monthly.value).toBeNull()
    expect(years.value).toEqual([])
  })

  it('reports the error when the overview cannot be loaded', async () => {
    search.mockImplementation((request) =>
      isOverview(request) ? Promise.reject(new Error('boom')) : Promise.resolve(answer(request))
    )
    const { load, loading, error } = usePhotoLibrary()
    await load()

    expect(error.value).toBe('boom')
    expect(loading.value).toBe(false)
  })
})
