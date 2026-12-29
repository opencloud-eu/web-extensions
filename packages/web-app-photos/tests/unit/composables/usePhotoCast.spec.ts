import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import type { CastProvider, CastSession, CastTarget } from '@opencloud-eu/cast-pkg'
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

type ProviderState = 'available' | 'connected'

function createProvider(initialState: ProviderState = 'connected') {
  const state = ref<ProviderState>(initialState)
  const show = vi.fn<NonNullable<CastSession['show']>>().mockResolvedValue(undefined)
  const disconnect = vi.fn<CastSession['end']>().mockResolvedValue(undefined)
  const target: CastTarget = { id: 'living-room', name: 'Living room', kinds: ['image'] }
  const connected: CastSession = { target, closed: ref<null>(null), show, end: disconnect }
  return {
    name: 'Test cast',
    state,
    targets: ref([target]),
    session: computed(() => (state.value === 'connected' ? connected : null)),
    connect: vi.fn<CastProvider['connect']>().mockResolvedValue(connected),
    connected,
    show,
    disconnect
  }
}

function offer(...providers: CastProvider[]) {
  requestExtensions.mockReturnValue(
    providers.map((provider, index) => ({ id: `cast-${index}`, type: 'castProvider', provider }))
  )
}

function photo(name: string, mimeType: string): Photo {
  return {
    id: name,
    name,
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

  it('shows on no device without the cast app', () => {
    const { casting, receiverName } = usePhotoCast()

    expect(casting.value).toBe(false)
    expect(receiverName.value).toBeNull()
  })

  it('follows the connection of a provider', () => {
    const provider = createProvider('available')
    offer(provider)
    const { casting, receiverName } = usePhotoCast()

    expect(casting.value).toBe(false)

    provider.state.value = 'connected'
    expect(casting.value).toBe(true)
    expect(receiverName.value).toBe('Living room')
  })

  it('shows photos on the provider that is connected', async () => {
    const inReach = createProvider('available')
    const connected = createProvider('connected')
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
      const provider = createProvider()
      offer(provider)
      const { show } = usePhotoCast()

      await show(photo('a.heic', mimeType))

      expect(signUrl).toHaveBeenCalledWith(
        'https://cloud.example/remote.php/dav/spaces/storage%24space/Trip%20%231/a.heic?preview=1&processor=fit&x=1920&y=1080',
        'alice'
      )
      expect(provider.show).toHaveBeenCalledWith({
        url: expect.stringMatching(/&signed$/),
        mimeType: 'image/jpeg',
        title: 'a.heic'
      })
    }
  )

  it('gives the device one photo at a time and skips to the latest', async () => {
    const provider = createProvider()
    offer(provider)
    let finishFirst: () => void
    provider.show
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finishFirst = resolve)))
      .mockResolvedValue(undefined)
    const { show } = usePhotoCast()

    const first = show(photo('first.jpg', 'image/jpeg'))
    await flush()
    show(photo('second.jpg', 'image/jpeg'))
    show(photo('third.jpg', 'image/jpeg'))
    await flush()
    expect(provider.show).toHaveBeenCalledTimes(1)

    finishFirst()
    await first

    expect(provider.show.mock.calls.map(([media]) => media.url)).toEqual([
      expect.stringContaining('/first.jpg?'),
      expect.stringContaining('/third.jpg?')
    ])
  })

  it('reports a failure of the photo the device should show', async () => {
    const provider = createProvider()
    offer(provider)
    provider.show.mockRejectedValue(new Error('load failed'))
    const { show } = usePhotoCast()

    await expect(show(photo('a.jpg', 'image/jpeg'))).rejects.toThrow('load failed')
  })

  it('moves on when the device does not answer', async () => {
    vi.useFakeTimers()
    const provider = createProvider()
    offer(provider)
    provider.show.mockImplementationOnce(() => new Promise<void>(() => undefined))
    const { show } = usePhotoCast()

    const stuck = show(photo('stuck.jpg', 'image/jpeg'))
    stuck.catch((): void => undefined)
    await vi.advanceTimersByTimeAsync(0)
    show(photo('next.jpg', 'image/jpeg'))
    await vi.advanceTimersByTimeAsync(20000)
    await stuck

    expect(provider.show).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('shows nothing once the device got disconnected', async () => {
    const provider = createProvider('available')
    offer(provider)
    const { show } = usePhotoCast()

    await show(photo('a.jpg', 'image/jpeg'))

    expect(provider.show).not.toHaveBeenCalled()
  })

  it('does not take a device that shows nothing for one that shows photos', async () => {
    const speaker = createProvider()
    delete speaker.connected.show
    offer(speaker)
    const { casting, show } = usePhotoCast()

    expect(casting.value).toBe(false)
    await show(photo('a.jpg', 'image/jpeg'))
    expect(speaker.show).not.toHaveBeenCalled()
  })

  it('ends the connection', () => {
    const provider = createProvider()
    offer(provider)
    const { disconnect } = usePhotoCast()

    disconnect()

    expect(provider.disconnect).toHaveBeenCalledTimes(1)
  })
})
