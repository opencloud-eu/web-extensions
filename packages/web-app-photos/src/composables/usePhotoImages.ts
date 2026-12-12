import { useClientService, useConfigStore } from '@opencloud-eu/web-pkg'
import { urlJoin } from '@opencloud-eu/web-client'
import { sleep } from '../helpers'
import { createObjectUrlCache, ObjectUrlCache } from '../objectUrlCache'
import { Photo } from '../types'

/**
 * The tiles sit in rows of a constant height, so only the height is asked
 * for: with processor=fit the width follows the aspect ratio. The server
 * rounds each axis up to its ladder of edge lengths (WEBDAV_THUMBNAILS_RESOLUTIONS),
 * 512 is one of the default rungs.
 */
const THUMBNAIL_HEIGHT = 512
/** cap for viewport-driven fetches; without it a fast scroll fires hundreds
 * of parallel requests that starve the tiles the user actually looks at */
const MAX_PRIORITY_LOADS = 8
const RETRY_DELAYS_MS = [500, 2000]

/** the longer edge of a lightbox image, the top rung of the default ladder;
 * zooming further loads the original */
const LIGHTBOX_EDGE = 2048

interface ImageRequest {
  /** the preview parameters, none for the original file */
  params?: Record<string, string | number>
  timeout: number
}

type Inflight = Map<string, Promise<string | undefined>>

// module level: previews stay cached for the whole session
const thumbnailUrls = new Map<string, string>()
const inflightThumbnails = new Map<string, Promise<void>>()
// the lightbox shows one photo and preloads the next, so a few recent ones
// are enough; originals are several megabytes each
const lightboxUrls = createObjectUrlCache(20)
const originalUrls = createObjectUrlCache(3)
const inflightLightbox: Inflight = new Map()
const inflightOriginals: Inflight = new Map()
// LIFO: the most recently visible tile wins over one scrolled past long ago
const priorityStack: (() => Promise<void>)[] = []
let activePriorityLoads = 0

function pumpPriorityStack() {
  while (activePriorityLoads < MAX_PRIORITY_LOADS && priorityStack.length) {
    const load = priorityStack.pop()!
    activePriorityLoads++
    load().finally(() => {
      activePriorityLoads--
      pumpPriorityStack()
    })
  }
}

function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status
}

/** DAV path of the photo with each segment percent-encoded: names with
 * '#', '%' or '?' would otherwise truncate or corrupt the URL. The resource's
 * webDavPath addresses the photo in its drive, also the root of a share. */
export function davPath(photo: Photo): string {
  return photo.resource.webDavPath.split('/').map(encodeURIComponent).join('/')
}

/** the previews and the original file of a photo, as object urls */
export function usePhotoImages() {
  const clientService = useClientService()
  const configStore = useConfigStore()

  async function download(photo: Photo, request: ImageRequest): Promise<string> {
    const url = urlJoin(configStore.serverUrl, 'remote.php/dav', davPath(photo))
    const { data } = await clientService.httpAuthenticated.get(url, {
      ...request,
      responseType: 'blob'
    })
    return URL.createObjectURL(data as Blob)
  }

  /** fetches a tile preview into the cache, retrying transient failures */
  async function fetchThumbnail(photo: Photo): Promise<void> {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        const url = await download(photo, {
          // processor=fit preserves the aspect ratio, the default crops
          params: { preview: 1, y: THUMBNAIL_HEIGHT, processor: 'fit' },
          // a hung request would occupy its scheduler slot forever
          timeout: 15000
        })
        thumbnailUrls.set(photo.id, url)
        return
      } catch (e) {
        const status = httpStatus(e)
        if (status === 404 || status === 403) {
          // no preview exists, retrying will not help; the placeholder stays
          console.warn('[photos] preview does not exist', photo.name, status)
          return
        }
        if (attempt === RETRY_DELAYS_MS.length) {
          console.warn('[photos] preview failed after retries', photo.name, status ?? e)
          return
        }
        await sleep(RETRY_DELAYS_MS[attempt])
      }
    }
  }

  /** starts (or joins) the actual fetch for a photo, deduplicated */
  function runFetch(photo: Photo): Promise<void> {
    let load = inflightThumbnails.get(photo.id)
    if (!load) {
      load = fetchThumbnail(photo).finally(() => inflightThumbnails.delete(photo.id))
      inflightThumbnails.set(photo.id, load)
    }
    return load
  }

  /** Loads a preview and attaches it as object url; cached and deduplicated. */
  async function attachThumbnail(photo: Photo): Promise<void> {
    if (photo.thumbnailUrl) {
      return
    }
    const cached = thumbnailUrls.get(photo.id)
    if (cached) {
      photo.thumbnailUrl = cached
      return
    }
    await new Promise<void>((resolve) => {
      priorityStack.push(async () => {
        // may have been loaded by another tile in the meantime
        if (!thumbnailUrls.has(photo.id)) {
          await runFetch(photo)
        }
        resolve()
      })
      pumpPriorityStack()
    })
    photo.thumbnailUrl = thumbnailUrls.get(photo.id)
  }

  /** a download through a cache, joined while it runs; undefined on failure */
  function loadCached(
    photo: Photo,
    cache: ObjectUrlCache,
    inflight: Inflight,
    request: ImageRequest
  ): Promise<string | undefined> {
    const cached = cache.get(photo.id)
    if (cached) {
      return Promise.resolve(cached)
    }
    let load = inflight.get(photo.id)
    if (!load) {
      load = download(photo, request)
        .then((url) => {
          cache.set(photo.id, url)
          return url
        })
        .catch((e): undefined => {
          console.warn('[photos] image download failed', photo.name, httpStatus(e) ?? e)
          return undefined
        })
        .finally(() => inflight.delete(photo.id))
      inflight.set(photo.id, load)
    }
    return load
  }

  /** loads the large lightbox rendition; undefined when no preview exists */
  function loadLightboxImage(photo: Photo): Promise<string | undefined> {
    return loadCached(photo, lightboxUrls, inflightLightbox, {
      params: { preview: 1, x: LIGHTBOX_EDGE, y: LIGHTBOX_EDGE, processor: 'fit' },
      timeout: 30000
    })
  }

  /** loads the untouched original file, e.g. to zoom beyond the preview
   * resolution; undefined on failure */
  function loadOriginalImage(photo: Photo): Promise<string | undefined> {
    return loadCached(photo, originalUrls, inflightOriginals, { timeout: 120000 })
  }

  return { attachThumbnail, loadLightboxImage, loadOriginalImage }
}
