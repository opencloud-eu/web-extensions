import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { Photo } from '../../../../src/types'
import { useLightboxSlideshow } from '../../../../src/lightbox/composables/useLightboxSlideshow'

function setup(options: { hasNext?: boolean; hasPrev?: boolean } = {}) {
  const photo = ref({ id: 'a' } as Photo)
  const shownPhotoId = ref<string | null>('a')
  const motionPlaying = ref(false)
  const onNext = vi.fn()
  const onRewind = vi.fn()
  const slideshow = useLightboxSlideshow({
    photo: () => photo.value,
    hasNext: () => options.hasNext ?? true,
    hasPrev: () => options.hasPrev ?? true,
    shownPhotoId,
    motionPlaying,
    onNext,
    onRewind
  })
  return { photo, shownPhotoId, motionPlaying, onNext, onRewind, ...slideshow }
}

describe('useLightboxSlideshow', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it('moves on after the time of a slide', () => {
    const { toggle, onNext, playing } = setup()

    toggle()
    expect(playing.value).toBe(true)
    vi.advanceTimersByTime(4900)
    expect(onNext).not.toHaveBeenCalled()

    vi.advanceTimersByTime(200)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('tells how far the slide will have run when its next value comes', async () => {
    const { toggle, progress, shownPhotoId, photo } = setup()

    toggle()
    vi.advanceTimersByTime(2500)
    expect(progress.value).toBe(52)

    vi.advanceTimersByTime(2400)
    expect(progress.value).toBe(100)

    photo.value = { id: 'b' } as Photo
    await nextTick()
    expect(progress.value).toBe(0)
    vi.advanceTimersByTime(100)
    expect(progress.value).toBe(0)

    shownPhotoId.value = 'b'
    vi.advanceTimersByTime(1000)
    expect(progress.value).toBeGreaterThan(0)

    toggle()
    expect(progress.value).toBe(0)
  })

  it('counts the time of a slide from the moment its image is on screen', () => {
    const { toggle, onNext, shownPhotoId } = setup()
    shownPhotoId.value = null

    toggle()
    vi.advanceTimersByTime(8000)
    expect(onNext).not.toHaveBeenCalled()

    shownPhotoId.value = 'a'
    vi.advanceTimersByTime(4900)
    expect(onNext).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('lets a running motion clip finish', () => {
    const { toggle, onNext, motionPlaying } = setup()
    motionPlaying.value = true

    toggle()
    vi.advanceTimersByTime(7000)
    expect(onNext).not.toHaveBeenCalled()

    motionPlaying.value = false
    vi.advanceTimersByTime(200)
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('starts over after the last photo', () => {
    const { toggle, onNext, onRewind } = setup({ hasNext: false })

    toggle()
    vi.advanceTimersByTime(5200)

    expect(onNext).not.toHaveBeenCalled()
    expect(onRewind).toHaveBeenCalledTimes(1)
  })

  it('stops', () => {
    const { toggle, onNext, playing } = setup()
    toggle()

    toggle()
    vi.advanceTimersByTime(10000)

    expect(playing.value).toBe(false)
    expect(onNext).not.toHaveBeenCalled()
  })
})
