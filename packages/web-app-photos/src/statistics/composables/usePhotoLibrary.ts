import { ref } from 'vue'
import {
  AggregationOption,
  LibraryStats,
  MetricKind,
  SearchAggregation,
  SearchBucket
} from '../../types'
import { monthRangesBetween } from '../../helpers'
import { useGraphSearch } from '../../composables/useGraphSearch'
import { findAggregation, PHOTO_QUERY, usePhotoQueries } from '../../composables/usePhotoQueries'

/** the cameras with the most photos get a row of their own */
const TOP_CAMERAS = 5

export type ExifFactKind = 'focalLength' | 'fNumber' | 'iso' | 'imageWidth'

export interface ExifFact {
  kind: ExifFactKind
  value: number
}

const EXIF_METRICS: { kind: ExifFactKind; field: string; metric: MetricKind }[] = [
  { kind: 'focalLength', field: 'photo.focalLength', metric: 'avg' },
  { kind: 'fNumber', field: 'photo.fNumber', metric: 'avg' },
  { kind: 'iso', field: 'photo.iso', metric: 'max' },
  { kind: 'imageWidth', field: 'image.width', metric: 'max' }
]

export function usePhotoLibrary() {
  const { search } = useGraphSearch()
  const { countByTakenDate, takenDateTimeEdge } = usePhotoQueries()

  const loading = ref(true)
  const error = ref<string | null>(null)
  const stats = ref<LibraryStats | null>(null)
  /** the cameras with the most photos */
  const cameras = ref<SearchBucket[]>([])
  /** the photos of all cameras beyond those */
  const otherCamerasCount = ref(0)
  const monthly = ref<SearchAggregation | null>(null)
  const tags = ref<SearchAggregation | null>(null)
  /** the years from the oldest to the newest photo */
  const years = ref<number[]>([])
  const exifFacts = ref<ExifFact[]>([])

  const overviewAggregations: AggregationOption[] = [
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
    ...EXIF_METRICS.map(({ field, metric }) => ({
      field,
      '@libre.graph.metricDefinition': { kind: metric }
    }))
  ]

  /** undefined when the count is not available, the page does without it */
  async function countVideos(): Promise<number | undefined> {
    try {
      return (await search({ query: { queryString: 'mediatype:video' } })).total
    } catch (e) {
      console.error(e)
      return undefined
    }
  }

  async function loadOverview() {
    const [container, videoCount] = await Promise.all([
      search({ query: { queryString: PHOTO_QUERY }, aggregations: overviewAggregations }),
      countVideos()
    ])
    const cameraBuckets = findAggregation(container, 'photo.cameraModel')?.buckets ?? []

    cameras.value = cameraBuckets.slice(0, TOP_CAMERAS)
    otherCamerasCount.value = cameraBuckets
      .slice(TOP_CAMERAS)
      .reduce((sum, bucket) => sum + bucket.count, 0)
    tags.value = findAggregation(container, '@libre.graph.tags') ?? null

    exifFacts.value = EXIF_METRICS.flatMap(({ kind, field, metric }) => {
      const value = findAggregation(container, field, metric)?.['@libre.graph.metric']?.value
      return value === undefined ? [] : [{ kind, value }]
    })

    stats.value = {
      totalPhotos: container.total ?? 0,
      totalBytes: findAggregation(container, 'size', 'sum')?.['@libre.graph.metric']?.value,
      cameraCount: cameraBuckets.length,
      videoCount
    }
  }

  /** photos per month, from the month of the oldest photo to the one of the newest */
  async function loadMonthly() {
    const [oldest, newest] = await Promise.all([takenDateTimeEdge(false), takenDateTimeEdge(true)])
    if (!oldest || !newest) {
      monthly.value = null
      years.value = []
      return
    }
    const firstYear = Number(oldest.slice(0, 4))
    const lastYear = Number(newest.slice(0, 4))
    years.value = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i)
    // months without photos count 0, so the time axis of the chart stays continuous
    const counts = await countByTakenDate(monthRangesBetween(oldest, newest))
    monthly.value = {
      field: 'photo.takenDateTime',
      buckets: counts.map(({ range, count }) => ({ key: range.from.slice(0, 7), count }))
    }
  }

  async function load() {
    loading.value = true
    error.value = null
    try {
      await Promise.all([loadOverview(), loadMonthly()])
    } catch (e) {
      console.error(e)
      error.value = e instanceof Error ? e.message : String(e)
    } finally {
      loading.value = false
    }
  }

  return {
    load,
    loading,
    error,
    stats,
    cameras,
    otherCamerasCount,
    monthly,
    years,
    tags,
    exifFacts
  }
}
