import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createObjectUrlCache } from '../../src/objectUrlCache'

describe('createObjectUrlCache', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns what was stored', () => {
    const cache = createObjectUrlCache(2)
    cache.set('a', 'blob:a')

    expect(cache.get('a')).toBe('blob:a')
    expect(cache.get('b')).toBeUndefined()
  })

  it('drops and revokes the least recently stored url beyond the limit', () => {
    const cache = createObjectUrlCache(2)
    cache.set('a', 'blob:a')
    cache.set('b', 'blob:b')
    cache.set('c', 'blob:c')

    expect(cache.get('a')).toBeUndefined()
    expect(cache.get('b')).toBe('blob:b')
    expect(cache.get('c')).toBe('blob:c')
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:a')
  })

  it('keeps a url that was read recently', () => {
    const cache = createObjectUrlCache(2)
    cache.set('a', 'blob:a')
    cache.set('b', 'blob:b')
    cache.get('a')
    cache.set('c', 'blob:c')

    expect(cache.get('a')).toBe('blob:a')
    expect(cache.get('b')).toBeUndefined()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:b')
  })

  it('revokes the previous url when a key is overwritten', () => {
    const cache = createObjectUrlCache(2)
    cache.set('a', 'blob:a1')
    cache.set('a', 'blob:a2')

    expect(cache.get('a')).toBe('blob:a2')
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:a1')
  })
})
