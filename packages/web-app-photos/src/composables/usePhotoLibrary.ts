import { ref } from 'vue'
import {
  AggregationOption,
  LibraryStats,
  MetricKind,
  SearchAggregation,
  SearchBucket,
  SearchHitsContainer
} from '../types'
import { countsByRange, monthRangesBetween } from '../helpers'
import { useGraphSearch } from './useGraphSearch'

const PHOTO_QUERY = 'mediatype:image'

export interface ExifFact {
  option: AggregationOption
  label: 'focalLength' | 'fNumber' | 'iso' | 'imageWidth'
  value: number
}

function findAggregation(
  container: SearchHitsContainer,
  field: string,
  metricKind?: MetricKind
): SearchAggregation | undefined {
  return container.aggregations?.find(
    (a) =>
      a.field === field &&
      (metricKind ? a['@libre.graph.metric']?.kind === metricKind : !a['@libre.graph.metric'])
  )
}

function foldOther(buckets: SearchBucket[], top: number): SearchBucket[] {
  if (buckets.length <= top) {
    return buckets
  }
  const rest = buckets.slice(top)
  const other = rest.reduce((sum, b) => sum + b.count, 0)
  return [...buckets.slice(0, top), { key: 'Other', count: other }]
}

export function usePhotoLibrary() {
  const { search } = useGraphSearch()

  const loading = ref(true)
  const error = ref<string | null>(null)
  const stats = ref<LibraryStats | null>(null)
  const cameras = ref<SearchAggregation | null>(null)
  const monthly = ref<SearchAggregation | null>(null)
  const places = ref<SearchAggregation | null>(null)
  const tags = ref<SearchAggregation | null>(null)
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
    { field: 'location', size: 500, '@libre.graph.geohashDefinition': { precision: 4 } },
    { field: 'size', '@libre.graph.metricDefinition': { kind: 'sum' } },
    { field: 'photo.focalLength', '@libre.graph.metricDefinition': { kind: 'avg' } },
    { field: 'photo.fNumber', '@libre.graph.metricDefinition': { kind: 'avg' } },
    { field: 'photo.iso', '@libre.graph.metricDefinition': { kind: 'max' } },
    { field: 'image.width', '@libre.graph.metricDefinition': { kind: 'max' } }
  ]

  /** the taken date of the oldest or the newest photo */
  async function takenDateTimeEdge(newest: boolean): Promise<string | undefined> {
    const container = await search({
      // the lower bound keeps photos without a taken date out, they would sort first
      query: { queryString: `${PHOTO_QUERY} AND photo.takenDateTime>=1800-01-01T00:00:00Z` },
      size: 1,
      sortProperties: [{ name: 'photo.takenDateTime', isDescending: newest }]
    })
    return container.hits?.[0]?.resource?.photo?.takenDateTime
  }

  async function loadOverview() {
    const container = await search({
      query: { queryString: PHOTO_QUERY },
      size: 0,
      aggregations: overviewAggregations
    })
    const cameraAgg = findAggregation(container, 'photo.cameraModel')
    const placesAgg = findAggregation(container, 'location')

    cameras.value = {
      field: 'photo.cameraModel',
      buckets: foldOther(cameraAgg?.buckets ?? [], 5)
    }
    places.value = {
      field: 'location',
      buckets: (placesAgg?.buckets ?? []).slice(0, 7)
    }
    tags.value = findAggregation(container, '@libre.graph.tags') ?? null

    const metricFacts: [ExifFact['label'], string, MetricKind][] = [
      ['focalLength', 'photo.focalLength', 'avg'],
      ['fNumber', 'photo.fNumber', 'avg'],
      ['iso', 'photo.iso', 'max'],
      ['imageWidth', 'image.width', 'max']
    ]
    exifFacts.value = metricFacts.flatMap(([label, field, metricKind]) => {
      const value = findAggregation(container, field, metricKind)?.['@libre.graph.metric']?.value
      if (value === undefined) {
        return []
      }
      return [
        { label, value, option: { field, '@libre.graph.metricDefinition': { kind: metricKind } } }
      ]
    })

    const videos = await search({ query: { queryString: 'mediatype:video' }, size: 0 })

    stats.value = {
      totalPhotos: container.total ?? 0,
      totalBytes: findAggregation(container, 'size', 'sum')?.['@libre.graph.metric']?.value,
      cameraCount: cameraAgg?.buckets?.length,
      placeCount: placesAgg?.buckets?.length,
      videoCount: videos.total
    }
  }

  /** photos per month, from the month of the oldest photo to the one of the newest */
  async function loadMonthly() {
    const [oldest, newest] = await Promise.all([takenDateTimeEdge(false), takenDateTimeEdge(true)])
    if (!oldest || !newest) {
      monthly.value = null
      return
    }
    const ranges = monthRangesBetween(oldest, newest)
    const container = await search({
      query: { queryString: PHOTO_QUERY },
      size: 0,
      aggregations: [
        { field: 'photo.takenDateTime', bucketDefinition: { sortBy: 'keyAsString', ranges } }
      ]
    })
    const buckets = findAggregation(container, 'photo.takenDateTime')?.buckets
    // months without photos count 0, so the time axis of the chart stays continuous
    monthly.value = {
      field: 'photo.takenDateTime',
      buckets: countsByRange(ranges, buckets).map(({ range, count }) => ({
        key: range.from.slice(0, 7),
        count
      }))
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
    monthly,
    places,
    tags,
    exifFacts
  }
}
