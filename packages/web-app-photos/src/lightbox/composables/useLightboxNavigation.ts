import { computed, ref, unref, type Ref } from 'vue'
import { Photo } from '../../types'
import { readUrlParam, writeUrlParams } from '../../urlState'
import { TimelineSection } from '../../timeline/composables/usePhotoTimeline'

/**
 * Lightbox state and navigation across the timeline's sections: stepping
 * fills neighboring months on demand, the current photo is mirrored into the
 * url (?photo= plus ?date=) and restored from it.
 */
export function useLightboxNavigation(
  sections: Ref<TimelineSection[]>,
  fillSection: (section: TimelineSection) => Promise<void>
) {
  const lightboxPhoto = ref<Photo | null>(null)

  function locate(id: string): { sectionIdx: number; photoIdx: number } | null {
    for (let i = 0; i < unref(sections).length; i++) {
      const idx = unref(sections)[i].photos?.findIndex((p) => p.id === id) ?? -1
      if (idx >= 0) {
        return { sectionIdx: i, photoIdx: idx }
      }
    }
    return null
  }

  function neighborExists(dir: 1 | -1): boolean {
    const current = unref(lightboxPhoto)
    if (!current) {
      return false
    }
    const pos = locate(current.id)
    if (!pos) {
      return false
    }
    const photos = unref(sections)[pos.sectionIdx].photos ?? []
    const withinIdx = pos.photoIdx + dir
    if (withinIdx >= 0 && withinIdx < photos.length) {
      return true
    }
    for (let i = pos.sectionIdx + dir; i >= 0 && i < unref(sections).length; i += dir) {
      if (unref(sections)[i].count > 0) {
        return true
      }
    }
    return false
  }

  const hasNext = computed(() => neighborExists(1))
  const hasPrev = computed(() => neighborExists(-1))

  /** the neighboring photo when it is already loaded, the lightbox shows it while sliding */
  function loadedNeighbor(dir: 1 | -1): Photo | null {
    const current = unref(lightboxPhoto)
    if (!current) {
      return null
    }
    const pos = locate(current.id)
    if (!pos) {
      return null
    }
    const within = unref(sections)[pos.sectionIdx].photos?.[pos.photoIdx + dir]
    if (within) {
      return within
    }
    for (let i = pos.sectionIdx + dir; i >= 0 && i < unref(sections).length; i += dir) {
      const list = unref(sections)[i].photos
      if (list?.length) {
        return dir > 0 ? list[0] : list[list.length - 1]
      }
      if (unref(sections)[i].count) {
        break
      }
    }
    return null
  }

  const preload = computed(() => loadedNeighbor(1))
  const previous = computed(() => loadedNeighbor(-1))

  /** the neighboring photo, filling months on the way as needed; null at the
   * end of the library and at a month that cannot be filled */
  async function neighbor(dir: 1 | -1): Promise<Photo | null> {
    const current = unref(lightboxPhoto)
    if (!current) {
      return null
    }
    const pos = locate(current.id)
    if (!pos) {
      return null
    }
    const photos = unref(sections)[pos.sectionIdx].photos ?? []
    const withinIdx = pos.photoIdx + dir
    if (withinIdx >= 0 && withinIdx < photos.length) {
      return photos[withinIdx]
    }
    for (let i = pos.sectionIdx + dir; i >= 0 && i < unref(sections).length; i += dir) {
      const section = unref(sections)[i]
      if (!section.count) {
        continue
      }
      await fillSection(section)
      if (section.photos === null) {
        return null
      }
      if (section.photos.length) {
        return dir > 0 ? section.photos[0] : section.photos[section.photos.length - 1]
      }
    }
    return null
  }

  function open(photo: Photo) {
    lightboxPhoto.value = photo
    // the photo id plus its day: the day locates the month on restore,
    // the id picks the photo within it
    writeUrlParams({ photo: photo.id, date: photo.takenDateTime.slice(0, 10) })
  }

  /** opens what the lookup finds, unless the lightbox moved on or closed while it ran */
  async function openFound(lookup: () => Promise<Photo | null>) {
    const from = unref(lightboxPhoto)
    const found = await lookup()
    if (found && from && unref(lightboxPhoto)?.id === from.id && found.id !== from.id) {
      open(found)
    }
  }

  function step(dir: 1 | -1) {
    return openFound(() => neighbor(dir))
  }

  function close() {
    lightboxPhoto.value = null
    writeUrlParams({ photo: null })
  }

  async function newest(): Promise<Photo | null> {
    for (const section of unref(sections)) {
      if (!section.count) {
        continue
      }
      await fillSection(section)
      if (section.photos?.length) {
        return section.photos[0]
      }
    }
    return null
  }

  /** jumps back to the newest photo; the slideshow loops through this */
  function rewind() {
    return openFound(newest)
  }

  /** initial deep link: reopen the photo once its month is filled */
  function restore() {
    const photoId = readUrlParam('photo')
    if (!photoId) {
      return
    }
    const pos = locate(photoId)
    if (pos) {
      lightboxPhoto.value = unref(sections)[pos.sectionIdx].photos![pos.photoIdx]
    }
  }

  return {
    lightboxPhoto,
    hasPrev,
    hasNext,
    preload,
    previous,
    open,
    step,
    close,
    restore,
    rewind
  }
}
