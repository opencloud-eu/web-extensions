import { countsByRange, DateRange, RangeCount, termsTokenKey } from '../helpers'
import { MetricKind, SearchAggregation, SearchBucket, SearchHitsContainer } from '../types'
import { useGraphSearch } from './useGraphSearch'

export const PHOTO_QUERY = 'mediatype:image'
const TAKEN_DATE_FIELD = 'photo.takenDateTime'

/** the query of the photos taken within a range */
export function takenWithinQuery({ from, to }: DateRange): string {
  return `${PHOTO_QUERY} AND ${TAKEN_DATE_FIELD}>=${from} AND ${TAKEN_DATE_FIELD}<${to}`
}

export function findAggregation(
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

export function bucketFilter(field: string, bucket: SearchBucket): string {
  return `${field}:${bucket.aggregationFilterToken}`
}

export function parseBucketFilter(filter: string): { field: string; key: string | undefined } {
  const separator = filter.indexOf(':')
  return {
    field: filter.slice(0, separator),
    key: termsTokenKey(filter.slice(separator + 1))
  }
}

/** the questions every page asks about the taken dates of the library */
export function usePhotoQueries() {
  const { search } = useGraphSearch()

  /** photos per range of taken dates, in the order of the ranges */
  async function countByTakenDate(
    ranges: DateRange[],
    aggregationFilters?: string[]
  ): Promise<RangeCount[]> {
    const container = await search({
      query: { queryString: PHOTO_QUERY },
      aggregations: [
        { field: TAKEN_DATE_FIELD, bucketDefinition: { sortBy: 'keyAsString', ranges } }
      ],
      aggregationFilters
    })
    return countsByRange(ranges, findAggregation(container, TAKEN_DATE_FIELD)?.buckets)
  }

  /** the taken date of the oldest or the newest photo, undefined without any */
  async function takenDateTimeEdge(
    newest: boolean,
    aggregationFilters?: string[]
  ): Promise<string | undefined> {
    const container = await search({
      // the lower bound keeps photos without a taken date out, they would sort first
      query: { queryString: `${PHOTO_QUERY} AND ${TAKEN_DATE_FIELD}>=1800-01-01T00:00:00Z` },
      size: 1,
      sortProperties: [{ name: TAKEN_DATE_FIELD, isDescending: newest }],
      aggregationFilters
    })
    return container.hits?.[0]?.resource?.photo?.takenDateTime
  }

  return { countByTakenDate, takenDateTimeEdge }
}
