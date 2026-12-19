import { Photo, SearchAggregation, SearchBucket } from './types'

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** a range of a date aggregation, from inclusive, to exclusive */
export interface DateRange {
  from: string
  to: string
}

/** range bounds have to be RFC 3339, the server rejects a date without a time */
function midnight(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}T00:00:00Z`
}

export function yearRange(year: number): DateRange {
  return {
    from: midnight(new Date(Date.UTC(year, 0, 1))),
    to: midnight(new Date(Date.UTC(year + 1, 0, 1)))
  }
}

/** first day of the month to first day of the next; out-of-range months
 * normalize through Date (month 0 = last December) */
export function monthRange(year: number, month: number): DateRange {
  return {
    from: midnight(new Date(Date.UTC(year, month - 1, 1))),
    to: midnight(new Date(Date.UTC(year, month, 1)))
  }
}

export function dayRange(year: number, month: number, day: number): DateRange {
  return {
    from: midnight(new Date(Date.UTC(year, month - 1, day))),
    to: midnight(new Date(Date.UTC(year, month - 1, day + 1)))
  }
}

/** every calendar month from the one of the first date to the one of the
 * last date, both "YYYY-MM..." */
export function monthRangesBetween(first: string, last: string): DateRange[] {
  const [firstYear, firstMonth] = first.split('-').map(Number)
  const [lastYear, lastMonth] = last.split('-').map(Number)
  const count = (lastYear - firstYear) * 12 + lastMonth - firstMonth + 1
  return Array.from({ length: Math.max(count, 0) }, (_, i) => monthRange(firstYear, firstMonth + i))
}

/** every day of a year */
export function dayRangesOfYear(year: number): DateRange[] {
  const ranges = []
  for (let day = new Date(Date.UTC(year, 0, 1)); day.getUTCFullYear() === year;) {
    const next = new Date(day.getTime() + 24 * 60 * 60 * 1000)
    ranges.push({ from: midnight(day), to: midnight(next) })
    day = next
  }
  return ranges
}

/**
 * How strongly a count shows in a heatmap: 0 for none, 1 to 4 for the share
 * of the maximum. The square root keeps a few ordinary days visible next to
 * one day with hundreds of photos.
 */
export function heatLevel(count: number, max: number): number {
  return count > 0 && max > 0 ? Math.max(1, Math.ceil(Math.sqrt(count / max) * 4)) : 0
}

export interface RangeCount {
  range: DateRange
  count: number
}

/**
 * The counts of a range aggregation in the order of the requested ranges, a
 * range without a bucket counts 0.
 *
 * A bucket does not carry the range it counted as fields and its key is
 * opaque, so the buckets are found by their aggregationFilterToken. The spec
 * defines that one for a range bucket as `range({from}, {to})` with the bounds
 * of the requested range.
 */
export function countsByRange(ranges: DateRange[], buckets: SearchBucket[] = []): RangeCount[] {
  const counts = new Map(buckets.map((b) => [b.aggregationFilterToken, b.count] as const))
  return ranges.map((range) => ({
    range,
    count: counts.get(`range(${range.from}, ${range.to})`) ?? 0
  }))
}

/**
 * The key of the bucket a terms aggregationFilterToken stands for. The spec
 * defines the token as the key in lowercase hex of its UTF-8 bytes, behind
 * `ǂǂ` and in double quotes. undefined for anything else.
 */
export function termsTokenKey(token: string): string | undefined {
  const hex = /^"ǂǂ((?:[0-9a-f]{2})+)"$/.exec(token)?.[1]
  if (!hex) {
    return undefined
  }
  const bytes = Uint8Array.from(hex.match(/../g), (byte) => parseInt(byte, 16))
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return undefined
  }
}

/**
 * The size a photo is shown in. The image facet carries the size the pixels
 * are stored in, and the EXIF orientations 5 to 8 turn them by a quarter, so
 * a panorama shot upright is stored tall and shown wide.
 */
export function displaySize(
  width?: number,
  height?: number,
  orientation?: number
): { width?: number; height?: number } {
  return orientation >= 5 && orientation <= 8 ? { width: height, height: width } : { width, height }
}

export function formatCount(value: number, language: string): string {
  return new Intl.NumberFormat(language).format(value)
}

export function formatBytes(bytes: number, language: string): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit++
  }
  const digits = value >= 100 || unit === 0 ? 0 : 1
  return `${new Intl.NumberFormat(language, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`
}

/** Sorts "YYYY-MM" keyed buckets chronologically */
export function sortedMonthBuckets(aggregation: SearchAggregation): SearchBucket[] {
  return [...(aggregation.buckets ?? [])].sort((a, b) => a.key.localeCompare(b.key))
}

export function monthLabel(key: string, language: string, withYear = false): string {
  const [year, month] = key.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString(language, {
    month: 'short',
    ...(withYear && { year: 'numeric' })
  })
}

/** Small deterministic hash used to pick placeholder art for a photo id */
export function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

// scenic duotone placeholders, shown until the thumbnail of a tile is loaded
const placeholderArt = [
  'radial-gradient(120% 90% at 70% 10%, rgba(255,236,190,0.55), transparent 60%), linear-gradient(160deg, #f0a56f 0%, #c2586f 55%, #5b3a6e 100%)',
  'radial-gradient(120% 90% at 30% 15%, rgba(255,255,255,0.4), transparent 55%), linear-gradient(165deg, #9fb8c8 0%, #5d7b8a 55%, #2f4858 100%)',
  'radial-gradient(110% 80% at 60% 20%, rgba(255,250,200,0.35), transparent 60%), linear-gradient(170deg, #a8c686 0%, #4f7a52 60%, #22452f 100%)',
  'radial-gradient(130% 90% at 40% 10%, rgba(220,245,255,0.45), transparent 55%), linear-gradient(160deg, #7fc4d4 0%, #3a7ca5 55%, #16425b 100%)',
  'radial-gradient(120% 90% at 65% 15%, rgba(255,244,200,0.6), transparent 60%), linear-gradient(165deg, #e8c977 0%, #b98a45 60%, #6e4e23 100%)',
  'radial-gradient(110% 80% at 50% 0%, rgba(200,210,255,0.3), transparent 55%), linear-gradient(170deg, #8b9dc3 0%, #3e4a89 55%, #1b2145 100%)'
]

export function placeholderArtFor(id: string): string {
  return placeholderArt[hashString(id) % placeholderArt.length]
}

export interface DayGroup {
  /** "YYYY-MM-DD" in local time */
  day: string
  photos: Photo[]
}

/** taken timestamps are wall time with a nominal Z suffix: build a Date that
 * carries the literal clock values instead of shifting by the timezone */
export function wallClock(dateTime: string): Date {
  const [datePart, timePart = '00:00:00'] = dateTime.split('T')
  const [year, month, day] = datePart.split('-').map(Number)
  const [hour, minute, second] = timePart
    .replace('Z', '')
    .split(':')
    .map((v) => Number(v) || 0)
  return new Date(year, month - 1, day, hour, minute, second)
}

/** groups photos by calendar day, keeping the given order */
export function groupPhotosByDay(photos: Photo[]): DayGroup[] {
  const groups: DayGroup[] = []
  for (const photo of photos) {
    // slice, not Date math: keeps client day groups aligned with the server's
    // date buckets and the day deep links
    const day = photo.takenDateTime.slice(0, 10)
    const last = groups[groups.length - 1]
    if (last?.day === day) {
      last.photos.push(photo)
    } else {
      groups.push({ day, photos: [photo] })
    }
  }
  return groups
}

// label formatting runs on hot paths (every month render, every scroll frame
// for the chip, every tile title); Intl is expensive, so cache the results
const labelCache = new Map<string, string>()

export function dayLabel(day: string, language: string): string {
  const cacheKey = `d|${language}|${day}`
  let label = labelCache.get(cacheKey)
  if (label === undefined) {
    const [year, month, date] = day.split('-').map(Number)
    label = new Date(year, month - 1, date).toLocaleDateString(language, {
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
    labelCache.set(cacheKey, label)
  }
  return label
}

const DAY_MS = 24 * 60 * 60 * 1000

/** "Today", "Yesterday", the weekday for the days before that, the full date from a week on */
export function recentDayLabel(day: string, language: string, today = new Date()): string {
  const [year, month, date] = day.split('-').map(Number)
  const daysAgo = Math.round(
    (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) -
      Date.UTC(year, month - 1, date)) /
      DAY_MS
  )
  if (daysAgo < 0 || daysAgo > 6) {
    return dayLabel(day, language)
  }
  const cacheKey = `r|${language}|${day}|${daysAgo}`
  let label = labelCache.get(cacheKey)
  if (label === undefined) {
    label =
      daysAgo < 2
        ? new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(-daysAgo, 'day')
        : new Date(year, month - 1, date).toLocaleDateString(language, { weekday: 'long' })
    label = label.charAt(0).toLocaleUpperCase(language) + label.slice(1)
    labelCache.set(cacheKey, label)
  }
  return label
}

export function monthYearLabel(key: string, language: string): string {
  const cacheKey = `m|${language}|${key}`
  let label = labelCache.get(cacheKey)
  if (label === undefined) {
    const [year, month] = key.split('-').map(Number)
    label = new Date(year, month - 1, 1).toLocaleDateString(language, {
      month: 'long',
      year: 'numeric'
    })
    labelCache.set(cacheKey, label)
  }
  return label
}

const timeFormatters = new Map<string, Intl.DateTimeFormat>()

export function formatTileTime(iso: string, language: string): string {
  const cacheKey = `t|${language}|${iso}`
  let label = labelCache.get(cacheKey)
  if (label === undefined) {
    let formatter = timeFormatters.get(language)
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit' })
      timeFormatters.set(language, formatter)
    }
    const date = wallClock(iso)
    // a malformed taken date must not crash the tile (format() throws on
    // an invalid Date)
    label = Number.isNaN(date.getTime()) ? '' : formatter.format(date)
    labelCache.set(cacheKey, label)
  }
  return label
}

/** indexes of the ascending positions that keep at least minGap to the one kept before */
export function spacedOut(positions: number[], minGap: number): number[] {
  const kept: number[] = []
  for (let i = 0; i < positions.length; i++) {
    if (!kept.length || positions[i] - positions[kept[kept.length - 1]] >= minGap) {
      kept.push(i)
    }
  }
  return kept
}

/**
 * Splits total proportionally to the weights while giving each entry at least
 * its minimum. Falls back to the plain proportional split when the minimums
 * alone exceed total.
 */
export function distributeWithMinimums(
  weights: number[],
  minimums: number[],
  total: number
): number[] {
  function proportional(indexes: number[], amount: number): number[] {
    const weightSum = indexes.reduce((sum, i) => sum + weights[i], 0)
    return indexes.map((i) => (weightSum ? (weights[i] / weightSum) * amount : 0))
  }
  const all = weights.map((_, i) => i)
  if (minimums.reduce((sum, minimum) => sum + minimum, 0) > total) {
    return proportional(all, total)
  }

  const result = new Array<number>(weights.length).fill(0)
  let flexible = all
  let remaining = total
  for (;;) {
    const shares = proportional(flexible, remaining)
    const short = flexible.filter((i, position) => shares[position] < minimums[i])
    if (!short.length) {
      flexible.forEach((i, position) => (result[i] = shares[position]))
      return result
    }
    for (const i of short) {
      result[i] = minimums[i]
      remaining -= minimums[i]
    }
    flexible = flexible.filter((i) => !short.includes(i))
  }
}

/**
 * Draws the keyboard focus ring of OpenCloud Web inside a positioned element
 * instead of around it, for elements whose surroundings would cut it off.
 */
export const INSET_FOCUS_RING =
  'ext:after:pointer-events-none ext:after:absolute ext:after:inset-0 ext:after:z-10 ext:after:rounded-[inherit] ext:focus-visible:shadow-none! ext:focus-visible:outline-none! ext:focus-visible:after:shadow-[inset_0_0_0_2px_var(--oc-role-secondary),inset_0_0_0_4px_var(--oc-role-on-secondary)]'
