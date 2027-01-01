import { describe, expect, it } from 'vitest'
import { bucketFilter, parseBucketFilter } from '../../../src/composables/usePhotoQueries'

describe('bucketFilter', () => {
  it('is the field and the aggregationFilterToken of the bucket', () => {
    const bucket = { key: 'Pixel 4a', count: 3, aggregationFilterToken: '"ǂǂ506978656c203461"' }
    expect(bucketFilter('photo.cameraModel', bucket)).toBe('photo.cameraModel:"ǂǂ506978656c203461"')
  })
})

describe('parseBucketFilter', () => {
  it('reads back the field and the key of the bucket', () => {
    const bucket = { key: 'München', count: 1, aggregationFilterToken: '"ǂǂ4dc3bc6e6368656e"' }
    expect(parseBucketFilter(bucketFilter('@libre.graph.tags', bucket))).toEqual({
      field: '@libre.graph.tags',
      key: 'München'
    })
  })

  it.each(['', 'photo.cameraModel', 'photo.cameraModel:Pixel'])('has no key for %j', (filter) => {
    expect(parseBucketFilter(filter).key).toBeUndefined()
  })
})
