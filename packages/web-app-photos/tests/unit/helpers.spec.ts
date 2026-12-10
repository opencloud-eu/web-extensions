import { describe, expect, it } from 'vitest'
import {
  countsByRange,
  dayRange,
  dayRangesOfYear,
  displaySize,
  distributeWithMinimums,
  formatBytes,
  formatTileTime,
  groupPhotosByDay,
  heatLevel,
  hashString,
  monthLabel,
  monthRangesBetween,
  recentDayLabel,
  termsTokenKey,
  monthRange,
  sortedMonthBuckets,
  spacedOut,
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

describe('dayRangesOfYear', () => {
  it('lists every day of a year', () => {
    const ranges = dayRangesOfYear(2023)
    expect(ranges).toHaveLength(365)
    expect(ranges[0]).toEqual({ from: '2023-01-01T00:00:00Z', to: '2023-01-02T00:00:00Z' })
    expect(ranges[364]).toEqual({ from: '2023-12-31T00:00:00Z', to: '2024-01-01T00:00:00Z' })
  })

  it('has the leap day', () => {
    const ranges = dayRangesOfYear(2020)
    expect(ranges).toHaveLength(366)
    expect(ranges[59].from).toBe('2020-02-29T00:00:00Z')
  })
})

describe('heatLevel', () => {
  it('is 0 without photos', () => {
    expect(heatLevel(0, 100)).toBe(0)
    expect(heatLevel(0, 0)).toBe(0)
  })

  it('shows a single photo next to a day with hundreds', () => {
    expect(heatLevel(1, 500)).toBe(1)
  })

  it('is 4 for the maximum', () => {
    expect(heatLevel(100, 100)).toBe(4)
    expect(heatLevel(1, 1)).toBe(4)
  })

  it('grows with the count', () => {
    const levels = [1, 10, 30, 60, 100].map((count) => heatLevel(count, 100))
    expect(levels).toEqual([...levels].sort((a, b) => a - b))
    expect(levels).toEqual([1, 2, 3, 4, 4])
  })
})

describe('spacedOut', () => {
  it('keeps every position when all are far enough apart', () => {
    expect(spacedOut([0, 20, 40], 14)).toEqual([0, 1, 2])
  })

  it('drops positions closer than the gap to the one kept before', () => {
    expect(spacedOut([0, 5, 14, 20, 28], 14)).toEqual([0, 2, 4])
  })

  it('keeps only the first of positions that all coincide', () => {
    expect(spacedOut([0, 0, 0], 14)).toEqual([0])
  })

  it('returns nothing for no positions', () => {
    expect(spacedOut([], 14)).toEqual([])
  })
})

describe('distributeWithMinimums', () => {
  it('splits proportionally when no minimum is undercut', () => {
    expect(distributeWithMinimums([1, 3], [0, 0], 100)).toEqual([25, 75])
  })

  it('raises an entry to its minimum and takes the difference from the others', () => {
    expect(distributeWithMinimums([1, 50, 50], [14, 0, 0], 100)).toEqual([14, 43, 43])
  })

  it('keeps the total', () => {
    const heights = distributeWithMinimums([1, 2, 300, 4], [14, 14, 0, 14], 200)
    expect(heights.reduce((sum, height) => sum + height, 0)).toBeCloseTo(200)
    expect(heights[0]).toBe(14)
    expect(heights[1]).toBe(14)
    expect(heights[3]).toBe(14)
  })

  it('raises entries that only fall short after others were raised', () => {
    const heights = distributeWithMinimums([1, 10, 89], [50, 9, 0], 100)
    expect(heights[0]).toBe(50)
    expect(heights[1]).toBe(9)
    expect(heights[2]).toBeCloseTo(41)
  })

  it('falls back to the proportional split when the minimums exceed the total', () => {
    expect(distributeWithMinimums([1, 1], [14, 14], 20)).toEqual([10, 10])
  })
})

describe('recentDayLabel', () => {
  const today = new Date(2026, 11, 10, 9)

  it.each([
    ['2026-12-10', 'Today'],
    ['2026-12-09', 'Yesterday'],
    ['2026-12-08', 'Tuesday'],
    ['2026-12-04', 'Friday'],
    ['2026-12-03', 'Thu, December 3, 2026'],
    ['2026-12-11', 'Fri, December 11, 2026']
  ])('labels %s as %s', (day, label) => {
    expect(recentDayLabel(day, 'en', today)).toBe(label)
  })

  it('follows the language', () => {
    expect(recentDayLabel('2026-12-09', 'de', today)).toBe('Gestern')
  })

  it('counts calendar days, not hours', () => {
    expect(recentDayLabel('2026-12-09', 'en', new Date(2026, 11, 10, 0, 5))).toBe('Yesterday')
  })
})
