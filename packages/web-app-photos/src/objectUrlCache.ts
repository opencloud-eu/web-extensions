export interface ObjectUrlCache {
  get(key: string): string | undefined
  set(key: string, url: string): void
}

/**
 * Keeps the most recently used object urls and revokes the ones it drops,
 * which frees the blobs behind them.
 */
export function createObjectUrlCache(limit: number): ObjectUrlCache {
  const urls = new Map<string, string>()

  function get(key: string): string | undefined {
    const url = urls.get(key)
    if (url === undefined) {
      return undefined
    }
    urls.delete(key)
    urls.set(key, url)
    return url
  }

  function set(key: string, url: string): void {
    const previous = urls.get(key)
    if (previous !== undefined && previous !== url) {
      URL.revokeObjectURL(previous)
    }
    urls.delete(key)
    urls.set(key, url)
    while (urls.size > limit) {
      const [oldestKey, oldestUrl] = urls.entries().next().value as [string, string]
      urls.delete(oldestKey)
      URL.revokeObjectURL(oldestUrl)
    }
  }

  return { get, set }
}
