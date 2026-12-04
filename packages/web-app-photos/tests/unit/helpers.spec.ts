import { describe, expect, it } from 'vitest'
import {
  countsByRange,
  dayRange,
  displaySize,
  formatBytes,
  formatCoordinates,
  formatTileTime,
  geohashDecode,
  groupPhotosByDay,
  hashString,
  monthLabel,
  monthRangesBetween,
  termsTokenKey,
  monthRange,
  sortedMonthBuckets,
  wallClock,
  yearRange
} from '../../src/helpers'
import { Photo } from '../../src/types'

describe('formatBytes', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1500, '1.5 KB'],
    [468_223_000_000, '468 GB'],
    [1_200_000_000_000, '1.2 TB']
  ])('formats %d as %s', (bytes, expected) => {
    expect(formatBytes(bytes, 'en')).toBe(expected)
  })
})

describe('sortedMonthBuckets', () => {
  it('sorts buckets chronologically by key', () => {
    const aggregation = {
      buckets: [
        { key: '2026-01', count: 1 },
        { key: '2025-11', count: 2 },
        { key: '2025-02', count: 3 }
      ]
    }
    expect(sortedMonthBuckets(aggregation).map((b) => b.key)).toEqual([
      '2025-02',
      '2025-11',
      '2026-01'
    ])
  })

  it('returns an empty array without buckets', () => {
    expect(sortedMonthBuckets({})).toEqual([])
  })
})

describe('monthLabel', () => {
  it('formats a month key', () => {
    expect(monthLabel('2026-07', 'en')).toBe('Jul')
  })

  it('includes the year when requested', () => {
    expect(monthLabel('2026-01', 'en', true)).toContain('2026')
  })
})

describe('geohashDecode', () => {
  it('decodes a known geohash to its center', () => {
    const { latitude, longitude } = geohashDecode('u4pruydqqvj')
    expect(latitude).toBeCloseTo(57.64911, 4)
    expect(longitude).toBeCloseTo(10.40744, 4)
  })

  it('decodes coarse cells to plausible centers', () => {
    const { latitude, longitude } = geohashDecode('u1j0')
    expect(latitude).toBeGreaterThan(50)
    expect(latitude).toBeLessThan(52)
    expect(longitude).toBeGreaterThan(6)
    expect(longitude).toBeLessThan(8)
  })
})

describe('formatCoordinates', () => {
  it('formats hemispheres', () => {
    expect(formatCoordinates(50.94, 6.96)).toBe('50.94° N, 6.96° E')
    expect(formatCoordinates(-33.86, -70.66)).toBe('33.86° S, 70.66° W')
  })
})

describe('wallClock', () => {
  it('treats the timestamp as wall time, ignoring the Z suffix', () => {
    const date = wallClock('2018-08-18T21:30:05Z')
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2018, 7, 18])
    expect([date.getHours(), date.getMinutes(), date.getSeconds()]).toEqual([21, 30, 5])
  })

  it('defaults a missing time part to midnight', () => {
    const date = wallClock('2018-08-18')
    expect([date.getHours(), date.getMinutes()]).toEqual([0, 0])
  })
})

describe('monthRange', () => {
  it('spans the first of the month to the first of the next', () => {
    expect(monthRange(2026, 7)).toEqual({
      from: '2026-07-01T00:00:00Z',
      to: '2026-08-01T00:00:00Z'
    })
  })

  it('rolls over the year end', () => {
    expect(monthRange(2026, 12)).toEqual({
      from: '2026-12-01T00:00:00Z',
      to: '2027-01-01T00:00:00Z'
    })
  })

  it('normalizes out-of-range months', () => {
    expect(monthRange(2026, 0)).toEqual({
      from: '2025-12-01T00:00:00Z',
      to: '2026-01-01T00:00:00Z'
    })
  })
})

describe('dayRange', () => {
  it('spans a single day', () => {
    expect(dayRange(2026, 8, 17)).toEqual({
      from: '2026-08-17T00:00:00Z',
      to: '2026-08-18T00:00:00Z'
    })
  })

  it('rolls over the month end', () => {
    expect(dayRange(2026, 2, 28)).toEqual({
      from: '2026-02-28T00:00:00Z',
      to: '2026-03-01T00:00:00Z'
    })
  })
})

describe('yearRange', () => {
  it('spans the first of january to the first of the next', () => {
    expect(yearRange(1999)).toEqual({ from: '1999-01-01T00:00:00Z', to: '2000-01-01T00:00:00Z' })
  })
})

describe('countsByRange', () => {
  const ranges = [monthRange(2026, 1), monthRange(2026, 2), monthRange(2026, 3)]

  it('assigns the buckets to their ranges, in the order of the ranges', () => {
    const buckets = [
      {
        key: 'opaque-march',
        count: 3,
        aggregationFilterToken: 'range(2026-03-01T00:00:00Z, 2026-04-01T00:00:00Z)'
      },
      {
        key: 'opaque-january',
        count: 1,
        aggregationFilterToken: 'range(2026-01-01T00:00:00Z, 2026-02-01T00:00:00Z)'
      }
    ]
    expect(countsByRange(ranges, buckets).map((c) => c.count)).toEqual([1, 0, 3])
  })

  it('does not go by the key of a bucket', () => {
    const buckets = [{ key: '2026-01-01T00:00:00Z..2026-02-01T00:00:00Z', count: 1 }]
    expect(countsByRange(ranges, buckets).map((c) => c.count)).toEqual([0, 0, 0])
  })

  it('counts 0 for every range without buckets', () => {
    expect(countsByRange(ranges).map((c) => c.count)).toEqual([0, 0, 0])
  })
})

describe('groupPhotosByDay', () => {
  const photo = (id: string, takenDateTime: string) => ({ id, takenDateTime }) as Photo

  it('groups consecutive photos by the date part', () => {
    const groups = groupPhotosByDay([
      photo('a', '2026-08-17T23:59:00Z'),
      photo('b', '2026-08-17T00:01:00Z'),
      photo('c', '2026-08-16T12:00:00Z')
    ])
    expect(groups.map((g) => [g.day, g.photos.length])).toEqual([
      ['2026-08-17', 2],
      ['2026-08-16', 1]
    ])
  })
})

describe('formatTileTime', () => {
  it('formats the wall time', () => {
    expect(formatTileTime('2026-07-03T15:33:26Z', 'de')).toBe('15:33')
  })

  it('returns an empty label for malformed dates instead of throwing', () => {
    expect(formatTileTime('garbage', 'en')).toBe('')
  })
})

describe('hashString', () => {
  it('is deterministic and non-negative', () => {
    expect(hashString('IMG_4021')).toBe(hashString('IMG_4021'))
    expect(hashString('IMG_4021')).toBeGreaterThanOrEqual(0)
  })
})

describe('monthRangesBetween', () => {
  it('lists every month from the first to the last date', () => {
    const ranges = monthRangesBetween('2022-11-20T16:36:58Z', '2023-02-01T08:00:00Z')
    expect(ranges.map((r) => r.from.slice(0, 7))).toEqual([
      '2022-11',
      '2022-12',
      '2023-01',
      '2023-02'
    ])
    expect(ranges[3].to).toBe('2023-03-01T00:00:00Z')
  })

  it('is a single month when both dates are in it', () => {
    expect(monthRangesBetween('2023-08-01T00:00:00Z', '2023-08-20T16:36:58Z')).toHaveLength(1)
  })
})

describe('termsTokenKey', () => {
  it('reads the key of a terms token', () => {
    expect(termsTokenKey('"ǂǂ506978656c203461"')).toBe('Pixel 4a')
    expect(termsTokenKey('"ǂǂ75307765"')).toBe('u0we')
  })

  it('reads a key with multi-byte characters', () => {
    expect(termsTokenKey('"ǂǂ4dc3bc6e6368656e"')).toBe('München')
  })

  it.each([
    'Pixel 4a',
    '"Pixel 4a"',
    '"ǂǂ"',
    '"ǂǂ5"',
    '"ǂǂ5G"',
    '"ǂǂff"',
    'range(2023-01-01T00:00:00Z, 2024-01-01T00:00:00Z)'
  ])('is undefined for %s', (token) => {
    expect(termsTokenKey(token)).toBeUndefined()
  })
})

describe('displaySize', () => {
  it('keeps the stored size of an upright photo', () => {
    expect(displaySize(4032, 3024, 1)).toEqual({ width: 4032, height: 3024 })
    expect(displaySize(4032, 3024, 3)).toEqual({ width: 4032, height: 3024 })
    expect(displaySize(4032, 3024)).toEqual({ width: 4032, height: 3024 })
  })

  it.each([5, 6, 7, 8])('swaps the sides for orientation %i', (orientation) => {
    expect(displaySize(2304, 9728, orientation)).toEqual({ width: 9728, height: 2304 })
  })

  it('has no size without one', () => {
    expect(displaySize(undefined, undefined, 8)).toEqual({ width: undefined, height: undefined })
  })
})
