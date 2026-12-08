import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { Photo } from '../../../../src/types'
import { useLightboxNavigation } from '../../../../src/lightbox/composables/useLightboxNavigation'
import { TimelineSection } from '../../../../src/timeline/composables/usePhotoTimeline'

function photo(id: string, takenDateTime: string): Photo {
  return { id, takenDateTime } as Photo
}

const MAY = [photo('may-2', '2024-05-20T10:00:00Z'), photo('may-1', '2024-05-02T10:00:00Z')]
const MARCH = [photo('march-2', '2024-03-20T10:00:00Z'), photo('march-1', '2024-03-02T10:00:00Z')]

function section(key: string, photos: Photo[] | null, count = 2): TimelineSection {
  return { key, count, photos, filling: false, failed: false }
}

/** a fill that the test finishes by hand */
function controlledFill(photosByKey: Record<string, Photo[] | null>) {
  const pending: (() => void)[] = []
  function fillSection(target: TimelineSection): Promise<void> {
    return new Promise((resolve) => {
      pending.push(() => {
        target.photos = photosByKey[target.key]
        resolve()
      })
    })
  }
  function finish() {
    pending.splice(0).forEach((run) => run())
  }
  return { fillSection, finish }
}

function immediateFill(photosByKey: Record<string, Photo[] | null>) {
  return (target: TimelineSection): Promise<void> => {
    target.photos = photosByKey[target.key]
    return Promise.resolve()
  }
}

describe('useLightboxNavigation', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/photos/timeline')
  })

  it('writes the open photo and its day into the URL', () => {
    const sections = ref([section('2024-05', MAY)])
    const { open } = useLightboxNavigation(sections, immediateFill({}))

    open(MAY[0])

    expect(window.location.search).toBe('?photo=may-2&date=2024-05-20')
  })

  it('removes the photo from the URL on close and keeps the day', () => {
    const sections = ref([section('2024-05', MAY)])
    const { open, close, lightboxPhoto } = useLightboxNavigation(sections, immediateFill({}))
    open(MAY[0])

    close()

    expect(lightboxPhoto.value).toBeNull()
    expect(window.location.search).toBe('?date=2024-05-20')
  })

  it('steps within a month', async () => {
    const sections = ref([section('2024-05', MAY)])
    const { open, step, lightboxPhoto, hasNext, hasPrev } = useLightboxNavigation(
      sections,
      immediateFill({})
    )
    open(MAY[0])
    expect(hasPrev.value).toBe(false)

    await step(1)

    expect(lightboxPhoto.value.id).toBe('may-1')
    expect(hasNext.value).toBe(false)
  })

  it('steps into the next month and fills it on the way', async () => {
    const sections = ref([section('2024-05', MAY), section('2024-03', null)])
    const { open, step, lightboxPhoto } = useLightboxNavigation(
      sections,
      immediateFill({ '2024-03': MARCH })
    )
    open(MAY[1])

    await step(1)

    expect(lightboxPhoto.value.id).toBe('march-2')
  })

  it('steps back to the last photo of the month before', async () => {
    const sections = ref([section('2024-05', null), section('2024-03', MARCH)])
    const { open, step, lightboxPhoto } = useLightboxNavigation(
      sections,
      immediateFill({ '2024-05': MAY })
    )
    open(MARCH[0])

    await step(-1)

    expect(lightboxPhoto.value.id).toBe('may-1')
  })

  it('waits for a month that is still filling instead of skipping it', async () => {
    const april = { ...section('2024-04', null), filling: true }
    const sections = ref([section('2024-05', MAY), april, section('2024-03', MARCH)])
    const fill = controlledFill({ '2024-04': [photo('april-1', '2024-04-10T10:00:00Z')] })
    const { open, step, lightboxPhoto } = useLightboxNavigation(sections, fill.fillSection)
    open(MAY[1])

    const stepping = step(1)
    await Promise.resolve()
    expect(lightboxPhoto.value.id).toBe('may-1')

    fill.finish()
    await stepping

    expect(lightboxPhoto.value.id).toBe('april-1')
  })

  it('stays on the photo when the next month cannot be filled', async () => {
    const sections = ref([
      section('2024-05', MAY),
      section('2024-04', null),
      section('2024-03', MARCH)
    ])
    const { open, step, lightboxPhoto } = useLightboxNavigation(
      sections,
      immediateFill({ '2024-04': null })
    )
    open(MAY[1])

    await step(1)

    expect(lightboxPhoto.value.id).toBe('may-1')
  })

  it('does not reopen when the lightbox was closed while a month filled', async () => {
    const sections = ref([section('2024-05', MAY), section('2024-03', null)])
    const fill = controlledFill({ '2024-03': MARCH })
    const { open, step, close, lightboxPhoto } = useLightboxNavigation(sections, fill.fillSection)
    open(MAY[1])

    const stepping = step(1)
    close()
    fill.finish()
    await stepping

    expect(lightboxPhoto.value).toBeNull()
    expect(window.location.search).not.toContain('photo=')
  })

  it('rewinds to the newest photo', async () => {
    const sections = ref([section('2024-05', null), section('2024-03', MARCH)])
    const { open, rewind, lightboxPhoto } = useLightboxNavigation(
      sections,
      immediateFill({ '2024-05': MAY })
    )
    open(MARCH[1])

    await rewind()

    expect(lightboxPhoto.value.id).toBe('may-2')
  })

  it('restores the photo of the URL once its month is filled', () => {
    window.history.replaceState(null, '', '/photos/timeline?photo=march-1&date=2024-03-02')
    const sections = ref([section('2024-05', null), section('2024-03', MARCH)])
    const { restore, lightboxPhoto } = useLightboxNavigation(sections, immediateFill({}))

    restore()

    expect(lightboxPhoto.value.id).toBe('march-1')
  })

  it('restores nothing for a photo the timeline does not hold', () => {
    window.history.replaceState(null, '', '/photos/timeline?photo=unknown')
    const sections = ref([section('2024-03', MARCH)])
    const { restore, lightboxPhoto } = useLightboxNavigation(sections, immediateFill({}))

    restore()

    expect(lightboxPhoto.value).toBeNull()
  })
})
