import { Resource, SpaceResource } from '@opencloud-eu/web-client'
import { ActionExtension } from '@opencloud-eu/web-pkg'
import { defaultComponentMocks, getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { mock } from 'vitest-mock-extended'
import { computed, ref, unref } from 'vue'
import { extensions } from '../../src/extensions'
import {
  MediaCast,
  MediaCastExtension,
  mediaCastExtensionPoint,
  MediaCastSession,
  MediaCastState
} from 'media-cast'

function createMediaCast(initialState: MediaCastState = 'available') {
  const state = ref(initialState)
  const show = vi.fn<MediaCastSession['show']>().mockResolvedValue(undefined)
  const disconnect = vi.fn<MediaCastSession['end']>()
  const connected: MediaCastSession = {
    target: { id: 'living-room', name: 'Living room' },
    show,
    end: disconnect
  }
  return {
    name: 'Test cast',
    state,
    session: computed(() => (state.value === 'connected' ? connected : null)),
    connect: vi.fn<MediaCast['connect']>().mockResolvedValue(connected),
    show,
    disconnect
  }
}

function getExtensions(mediaCast: MediaCast = createMediaCast()) {
  const mocks = defaultComponentMocks()
  let instance: ReturnType<typeof extensions>
  getComposableWrapper(
    () => {
      instance = extensions({ mediaCast })
    },
    { mocks, provide: mocks }
  )
  const [actionExtension, mediaCastExtension] = unref(instance)
  return {
    mocks,
    action: (actionExtension as ActionExtension).action,
    mediaCastExtension: mediaCastExtension as MediaCastExtension
  }
}

describe('cast action', () => {
  describe('isVisible', () => {
    it('is false while casting is unavailable', () => {
      const { action } = getExtensions(createMediaCast('unavailable'))
      const resource = mock<Resource>({ isFolder: false })

      expect(action.isVisible({ space: undefined, resources: [resource] })).toBe(false)
    })

    it('is false for a folder', () => {
      const { action } = getExtensions()
      const resource = mock<Resource>({ isFolder: true })

      expect(action.isVisible({ space: undefined, resources: [resource] })).toBe(false)
    })

    it('is true for a file while a device is in reach', () => {
      const { action } = getExtensions()
      const resource = mock<Resource>({ isFolder: false })

      expect(action.isVisible({ space: undefined, resources: [resource] })).toBe(true)
    })
  })

  describe('handler', () => {
    it('shows the file on the device, with its url and mime type', async () => {
      const mediaCast = createMediaCast()
      const { action, mocks } = getExtensions(mediaCast)
      const resource = mock<Resource>({ isFolder: false, mimeType: 'image/png' })
      mocks.$clientService.webdav.getFileUrl.mockResolvedValue('imageUrl')

      await action.handler({ space: mock<SpaceResource>(), resources: [resource] })

      expect(mediaCast.connect).toHaveBeenCalledTimes(1)
      expect(mediaCast.show).toHaveBeenCalledWith({ url: 'imageUrl', mimeType: 'image/png' })
    })

    it('shows nothing when no device gets connected', async () => {
      const mediaCast = createMediaCast()
      mediaCast.connect.mockResolvedValue(null)
      const { action } = getExtensions(mediaCast)
      const resource = mock<Resource>({ isFolder: false })

      await action.handler({ space: mock<SpaceResource>(), resources: [resource] })

      expect(mediaCast.show).not.toHaveBeenCalled()
    })

    it('logs when the device cannot show the file', async () => {
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      const mediaCast = createMediaCast()
      mediaCast.show.mockRejectedValue(new Error('load failed'))
      const { action, mocks } = getExtensions(mediaCast)
      mocks.$clientService.webdav.getFileUrl.mockResolvedValue('imageUrl')

      await action.handler({ space: mock<SpaceResource>(), resources: [mock<Resource>()] })

      expect(errorLog).toHaveBeenCalledTimes(1)
    })
  })
})

describe('media cast extension', () => {
  it('offers the media cast on its extension point', () => {
    const mediaCast = createMediaCast()
    const { mediaCastExtension } = getExtensions(mediaCast)

    expect(mediaCastExtension.type).toBe(mediaCastExtensionPoint.extensionType)
    expect(mediaCastExtension.extensionPointIds).toEqual([mediaCastExtensionPoint.id])
    expect(mediaCastExtension.mediaCast).toBe(mediaCast)
  })
})
