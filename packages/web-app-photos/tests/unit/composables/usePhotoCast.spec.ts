import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import type { MediaCast, MediaCastSession, MediaCastState } from 'media-cast'
import { Photo } from '../../../src/types'
import { usePhotoCast } from '../../../src/composables/usePhotoCast'

const requestExtensions = vi.fn()
const signUrl = vi.fn()

vi.mock('@opencloud-eu/web-pkg', () => ({
  useExtensionRegistry: () => ({ requestExtensions }),
  useClientService: () => ({ ocs: { signUrl } }),
  useConfigStore: () => ({ serverUrl: 'https://cloud.example/' }),
  useUserStore: () => ({ user: { onPremisesSamAccountName: 'alice' } })
}))

vi.mock('vue3-gettext', () => ({ useGettext: () => ({ current: 'en' }) }))

function createMediaCast(initialState: MediaCastState = 'connected') {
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

function offer(...mediaCasts: MediaCast[]) {
  requestExtensions.mockReturnValue(
    mediaCasts.map((mediaCast, index) => ({ id: `cast-${index}`, type: 'mediaCast', mediaCast }))
  )
}

function photo(name: string, mimeType: string): Photo {
  return {
    id: name,
    name,
    takenDateTime: '2023-08-21T10:00:00Z',
    resource: { name, mimeType, webDavPath: `/spaces/storage$space/Trip #1/${name}` }
  } as Photo
}

function flush() {
  return new Promise((resolve) => setTimeout(resolve))
}

describe('usePhotoCast', () => {
  beforeEach(() => {
    requestExtensions.mockReset().mockReturnValue([])
    signUrl.mockReset().mockImplementation((url: string) => Promise.resolve(`${url}&signed`))
  })

  it('is unavailable without the cast app', async () => {
    const { available, casting, receiverName, connect } = usePhotoCast()

    expect(available.value).toBe(false)
    expect(casting.value).toBe(false)
    expect(receiverName.value).toBeNull()
    expect(await connect()).toBe(false)
  })

  it('follows the state of the media cast', () => {
    const mediaCast = createMediaCast('available')
    offer(mediaCast)
    const { available, casting, receiverName } = usePhotoCast()

    expect(available.value).toBe(true)
    expect(casting.value).toBe(false)

    mediaCast.state.value = 'connected'
    expect(casting.value).toBe(true)
    expect(receiverName.value).toBe('Living room')
  })

  it('offers every device and every way of casting that is in reach', async () => {
    const outOfReach = createMediaCast('unavailable')
    const withDialog = createMediaCast('available')
    const withDevices = {
      ...createMediaCast('available'),
      name: 'Home network',
      targets: ref([
        { id: 'kitchen', name: 'Kitchen' },
        { id: 'study', name: 'Study' }
      ])
    }
    offer(outOfReach, withDialog, withDevices)
    const { available, choices, connect } = usePhotoCast()

    expect(available.value).toBe(true)
    expect(
      choices.value.map(({ label, group, opensDialog }) => [label, group, opensDialog])
    ).toEqual([
      ['Test cast', null, true],
      ['Kitchen', 'Home network', false],
      ['Study', 'Home network', false]
    ])

    expect(await connect()).toBe(false)
    await connect(choices.value[2])

    expect(withDevices.connect).toHaveBeenCalledWith({ id: 'study', name: 'Study' })
    expect(withDialog.connect).not.toHaveBeenCalled()
  })

  it('lets go of the device in use when another one is chosen', async () => {
    const connected = createMediaCast('connected')
    const other = createMediaCast('available')
    offer(connected, other)
    const { choices, connect } = usePhotoCast()

    await connect(choices.value[1])

    expect(connected.disconnect).toHaveBeenCalled()
    expect(other.connect).toHaveBeenCalled()
  })

  it('shows photos on the way to cast that is connected', async () => {
    const inReach = createMediaCast('available')
    const connected = createMediaCast('connected')
    offer(inReach, connected)
    const { casting, show } = usePhotoCast()

    expect(casting.value).toBe(true)
    await show(photo('a.jpg', 'image/jpeg'))

    expect(connected.show).toHaveBeenCalled()
    expect(inReach.show).not.toHaveBeenCalled()
  })

  it.each(['image/jpeg', 'image/heic', 'image/x-canon-cr2'])(
    'shows a %s photo as its signed JPEG preview in HD',
    async (mimeType) => {
      const mediaCast = createMediaCast()
      offer(mediaCast)
      const { show } = usePhotoCast()

      await show(photo('a.heic', mimeType))

      expect(signUrl).toHaveBeenCalledWith(
        'https://cloud.example/remote.php/dav/spaces/storage%24space/Trip%20%231/a.heic?preview=1&processor=fit&x=1920&y=1080',
        'alice'
      )
      expect(mediaCast.show).toHaveBeenCalledWith(
        {
          url: expect.stringMatching(/&signed$/),
          mimeType: 'image/jpeg',
          caption: 'August 21, 2023'
        },
        { next: undefined }
      )
    }
  )

  it('hands the device the next photo under the URL it is shown with later', async () => {
    const mediaCast = createMediaCast()
    offer(mediaCast)
    let signatures = 0
    signUrl.mockImplementation((url: string) => Promise.resolve(`${url}&signed=${++signatures}`))
    const { show } = usePhotoCast()

    await show(photo('a.jpg', 'image/jpeg'), photo('b.jpg', 'image/jpeg'))
    await show(photo('b.jpg', 'image/jpeg'))

    const [[, { next }], [shownLater]] = mediaCast.show.mock.calls
    expect(next.url).toContain('/b.jpg?')
    expect(shownLater.url).toBe(next.url)
  })

  it('gives the device one photo at a time and skips to the latest', async () => {
    const mediaCast = createMediaCast()
    offer(mediaCast)
    let finishFirst: () => void
    mediaCast.show
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finishFirst = resolve)))
      .mockResolvedValue(undefined)
    const { show } = usePhotoCast()

    const first = show(photo('first.jpg', 'image/jpeg'))
    await flush()
    show(photo('second.jpg', 'image/jpeg'))
    show(photo('third.jpg', 'image/jpeg'))
    await flush()
    expect(mediaCast.show).toHaveBeenCalledTimes(1)

    finishFirst()
    await first

    expect(mediaCast.show.mock.calls.map(([media]) => media.url)).toEqual([
      expect.stringContaining('/first.jpg?'),
      expect.stringContaining('/third.jpg?')
    ])
  })

  it('reports a failure of the photo the device should show', async () => {
    const mediaCast = createMediaCast()
    offer(mediaCast)
    mediaCast.show.mockRejectedValue(new Error('load failed'))
    const { show } = usePhotoCast()

    await expect(show(photo('a.jpg', 'image/jpeg'))).rejects.toThrow('load failed')
  })

  it('moves on when the device does not answer', async () => {
    vi.useFakeTimers()
    const mediaCast = createMediaCast()
    offer(mediaCast)
    mediaCast.show.mockImplementationOnce(() => new Promise<void>(() => undefined))
    const { show } = usePhotoCast()

    const stuck = show(photo('stuck.jpg', 'image/jpeg'))
    stuck.catch((): void => undefined)
    await vi.advanceTimersByTimeAsync(0)
    show(photo('next.jpg', 'image/jpeg'))
    await vi.advanceTimersByTimeAsync(20000)
    await stuck

    expect(mediaCast.show).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('shows nothing once the device got disconnected', async () => {
    const mediaCast = createMediaCast('available')
    offer(mediaCast)
    const { show } = usePhotoCast()

    await show(photo('a.jpg', 'image/jpeg'))

    expect(mediaCast.show).not.toHaveBeenCalled()
  })

  it('connects and disconnects through the media cast', async () => {
    const mediaCast = createMediaCast('available')
    offer(mediaCast)
    const { connect, disconnect } = usePhotoCast()

    expect(await connect()).toBe(true)
    mediaCast.state.value = 'connected'
    disconnect()

    expect(mediaCast.connect).toHaveBeenCalledTimes(1)
    expect(mediaCast.disconnect).toHaveBeenCalledTimes(1)
  })
})
