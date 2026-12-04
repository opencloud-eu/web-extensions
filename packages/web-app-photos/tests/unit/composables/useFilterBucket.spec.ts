import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { SearchHitsContainer } from '../../../src/types'
import { PhotoSearchRequest } from '../../../src/composables/useGraphSearch'
import { useFilterBucket } from '../../../src/composables/useFilterBucket'

const search = vi.fn<(request: PhotoSearchRequest) => Promise<SearchHitsContainer>>()

vi.mock('../../../src/composables/useGraphSearch', () => ({
  useGraphSearch: () => ({ search })
}))

const pixel = { key: 'Pixel 4a', count: 3, aggregationFilterToken: '"token-pixel"' }

describe('useFilterBucket', () => {
  beforeEach(() => {
    search.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  it('finds the bucket carrying the token of the filter', async () => {
    search.mockResolvedValue({
      aggregations: [
        {
          field: 'photo.cameraModel',
          buckets: [{ key: 'Other', count: 1, aggregationFilterToken: '"token-other"' }, pixel]
        }
      ]
    })
    const { filterBucket } = useFilterBucket(() => 'photo.cameraModel:"token-pixel"')
    await flushPromises()

    expect(filterBucket.value).toEqual({ field: 'photo.cameraModel', bucket: pixel })
    const request = search.mock.calls[0][0]
    expect(request.aggregationFilters).toEqual(['photo.cameraModel:"token-pixel"'])
    expect(request.aggregations[0].field).toBe('photo.cameraModel')
  })

  it('keeps a colon inside the token', async () => {
    const tagged = { key: 'a:b', count: 1, aggregationFilterToken: '"a:b"' }
    search.mockResolvedValue({ aggregations: [{ field: '@libre.graph.tags', buckets: [tagged] }] })
    const { filterBucket } = useFilterBucket(() => '@libre.graph.tags:"a:b"')
    await flushPromises()

    expect(filterBucket.value?.bucket).toEqual(tagged)
  })

  it('stays empty when no bucket answers to the token', async () => {
    search.mockResolvedValue({ aggregations: [{ field: 'photo.cameraModel', buckets: [pixel] }] })
    const { filterBucket } = useFilterBucket(() => 'photo.cameraModel:"made-up"')
    await flushPromises()

    expect(filterBucket.value).toBeNull()
  })

  it('does not ask the server about a field the statistics do not drill down on', async () => {
    const { filterBucket } = useFilterBucket(() => 'name:"x"')
    await flushPromises()

    expect(search).not.toHaveBeenCalled()
    expect(filterBucket.value).toBeNull()
  })

  it('stays empty when the server rejects the filter', async () => {
    search.mockRejectedValue(new Error('invalid filter'))
    const { filterBucket } = useFilterBucket(() => 'photo.cameraModel:broken')
    await flushPromises()

    expect(filterBucket.value).toBeNull()
  })
})
