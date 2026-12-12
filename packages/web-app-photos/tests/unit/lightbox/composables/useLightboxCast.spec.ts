import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { Photo } from '../../../../src/types'
import { useLightboxCast } from '../../../../src/lightbox/composables/useLightboxCast'

const casting = ref(false)
const receiverName = ref<string | null>(null)
const show = vi.fn()
const connect = vi.fn()
const disconnect = vi.fn()
const showErrorMessage = vi.fn()
const dispatchModal = vi.fn()
const modals: unknown[] = []

vi.mock('../../../../src/composables/usePhotoCast', () => ({
  usePhotoCast: () => ({
    available: ref(true),
    casting,
    receiverName,
    choices: ref([]),
    show,
    connect,
    disconnect
  })
}))

vi.mock('@opencloud-eu/web-pkg', () => ({
  useMessages: () => ({ showErrorMessage }),
  useModals: () => ({ dispatchModal, modals })
}))

vi.mock('vue3-gettext', () => ({
  useGettext: () => ({
    $gettext: (message: string, parameters: Record<string, string> = {}) =>
      message.replace(/%\{ (\w+) \}/g, (_, key) => parameters[key])
  })
}))

let scope: EffectScope

/** in a scope, so the watcher of one test does not fire in the next */
function lightboxCast(photo: () => Photo) {
  return scope.run(() => useLightboxCast(photo))
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve))
}

describe('useLightboxCast', () => {
  beforeEach(() => {
    scope = effectScope()
    casting.value = false
    receiverName.value = null
    modals.length = 0
    show.mockReset().mockResolvedValue(undefined)
    connect.mockReset().mockResolvedValue(true)
    disconnect.mockReset()
    showErrorMessage.mockReset()
    dispatchModal.mockReset()
  })

  afterEach(() => {
    scope.stop()
  })

  it('shows nothing while no device is connected', async () => {
    lightboxCast(() => ({ id: 'a' }) as Photo)
    await flush()

    expect(show).not.toHaveBeenCalled()
  })

  it('shows the open photo on a connected device right away', async () => {
    casting.value = true
    const photo = { id: 'a' } as Photo

    lightboxCast(() => photo)
    await flush()

    expect(show).toHaveBeenCalledWith(photo, null)
  })

  it('shows the photo as soon as a device connects', async () => {
    const photo = { id: 'a' } as Photo
    lightboxCast(() => photo)

    casting.value = true
    await nextTick()

    expect(show).toHaveBeenCalledWith(photo, null)
  })

  it('follows the lightbox to the next photo', async () => {
    casting.value = true
    const photo = ref({ id: 'a' } as Photo)
    lightboxCast(() => photo.value)

    photo.value = { id: 'b' } as Photo
    await nextTick()

    expect(show).toHaveBeenLastCalledWith({ id: 'b' }, null)
    expect(show).toHaveBeenCalledTimes(2)
  })

  it('tells when the device could not show a photo', async () => {
    casting.value = true
    receiverName.value = 'Living room'
    show.mockRejectedValue(new Error('load failed'))

    lightboxCast(() => ({ id: 'a', name: 'a.jpg' }) as Photo)
    await flush()

    expect(showErrorMessage).toHaveBeenCalledWith(
      expect.objectContaining({ title: '»a.jpg« could not be shown on »Living room«' })
    )
  })

  it('toggles between connecting and disconnecting', () => {
    const { toggle } = lightboxCast(() => ({ id: 'a' }) as Photo)

    toggle()
    expect(connect).toHaveBeenCalledTimes(1)

    casting.value = true
    toggle()
    expect(disconnect).toHaveBeenCalledTimes(1)
  })

  it('asks before a slideshow on the device ends', () => {
    receiverName.value = 'Living room'
    const onConfirm = vi.fn()
    const { confirmEndSlideshow } = lightboxCast(() => ({ id: 'a' }) as Photo)

    confirmEndSlideshow(onConfirm)

    expect(dispatchModal).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Closing the photo ends the slideshow on »Living room«.',
        onConfirm
      })
    )
  })

  it('knows when a dialog is open', () => {
    const { isDialogOpen } = lightboxCast(() => ({ id: 'a' }) as Photo)

    expect(isDialogOpen()).toBe(false)
    modals.push({})
    expect(isDialogOpen()).toBe(true)
  })
})
