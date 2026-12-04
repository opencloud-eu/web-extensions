import { ref, watch } from 'vue'
import { AggregationOption, SearchBucket } from '../types'
import { useGraphSearch } from './useGraphSearch'

const PHOTO_QUERY = 'mediatype:image'

/** the fields the statistics drill down on, aggregated the way they do it */
const DRILLDOWN_AGGREGATIONS: Record<string, AggregationOption> = {
  'photo.cameraModel': {
    field: 'photo.cameraModel',
    size: 500,
    bucketDefinition: { sortBy: 'count', isDescending: true }
  },
  '@libre.graph.tags': {
    field: '@libre.graph.tags',
    size: 500,
    bucketDefinition: { sortBy: 'count', isDescending: true }
  },
  location: { field: 'location', size: 500, '@libre.graph.geohashDefinition': { precision: 4 } }
}

export interface FilterBucket {
  field: string
  bucket: SearchBucket
}

/**
 * The bucket behind an aggregation filter (`{field}:{aggregationFilterToken}`).
 * What a filter is called must come from the server: the filter is part of a
 * link, and a name passed along with it could claim anything. So the field is
 * aggregated again under the filter and the bucket carrying the token is the
 * one. null while unknown, and for a filter no bucket answers to.
 */
export function useFilterBucket(filter: () => string) {
  const { search } = useGraphSearch()
  const filterBucket = ref<FilterBucket | null>(null)
  let generation = 0

  async function resolve(value: string) {
    const current = ++generation
    filterBucket.value = null
    const separator = value.indexOf(':')
    const field = value.slice(0, separator)
    const token = value.slice(separator + 1)
    const aggregation = DRILLDOWN_AGGREGATIONS[field]
    if (separator < 0 || !aggregation) {
      return
    }
    try {
      const container = await search({
        query: { queryString: PHOTO_QUERY },
        size: 0,
        aggregations: [aggregation],
        aggregationFilters: [value]
      })
      const bucket = container.aggregations
        ?.find((a) => a.field === field)
        ?.buckets?.find((b) => b.aggregationFilterToken === token)
      if (current === generation && bucket) {
        filterBucket.value = { field, bucket }
      }
    } catch (e) {
      // the timeline reports a filter the server rejects, the chip just stays generic
      console.error(e)
    }
  }

  watch(filter, resolve, { immediate: true })

  return { filterBucket }
}
