import { mock } from 'vitest-mock-extended'
import { useGoogleCast } from '../../../src/composables/useGoogleCast'

const CastState = {
  NO_DEVICES_AVAILABLE: 'NO_DEVICES_AVAILABLE',
  NOT_CONNECTED: 'NOT_CONNECTED',
  CONNECTING: 'CONNECTING',
  CONNECTED: 'CONNECTED'
} as unknown as typeof cast.framework.CastState

let context: ReturnType<typeof mock<cast.framework.CastContext>>
let emitCastState: (castState: cast.framework.CastState) => void
const MediaInfo = vi.fn()
const LoadRequest = vi.fn()

function createSession(friendlyName = 'Living room') {
  const session = mock<cast.framework.CastSession>()
  session.getCastDevice.mockReturnValue({ friendlyName, label: 'device-1' } as chrome.cast.Receiver)
  session.loadMedia.mockResolvedValue(undefined)
  return session
}

function initialized(castState = CastState.NOT_CONNECTED) {
  context.getCastState.mockReturnValue(castState)
  const googleCast = useGoogleCast('APP_ID')
  googleCast.initialize()
  return googleCast.mediaCast
}

describe('useGoogleCast', () => {
  beforeEach(() => {
    MediaInfo.mockClear()
    LoadRequest.mockClear()
    context = mock<cast.framework.CastContext>()
    context.addEventListener.mockImplementation((_type: unknown, handler: unknown) => {
      emitCastState = (castState) =>
        (handler as (event: { castState: cast.framework.CastState }) => void)({ castState })
    })
    vi.stubGlobal('cast', {
      framework: {
        CastContext: { getInstance: () => context },
        CastState,
        CastContextEventType: { CAST_STATE_CHANGED: 'caststatechanged' }
      }
    })
    vi.stubGlobal('chrome', {
      cast: {
        AutoJoinPolicy: { ORIGIN_SCOPED: 'origin_scoped' },
        media: { MediaInfo, LoadRequest }
      }
    })
  })

  it('is unavailable before the Cast SDK is there', async () => {
    const { mediaCast } = useGoogleCast('APP_ID')

    expect(mediaCast.name).toBe('Google Cast')
    expect(mediaCast.state.value).toBe('unavailable')
    expect(mediaCast.session.value).toBeNull()
    expect(await mediaCast.connect()).toBeNull()
  })

  it('sets the receiver application up', () => {
    initialized()

    expect(context.setOptions).toHaveBeenCalledWith({
      receiverApplicationId: 'APP_ID',
      autoJoinPolicy: 'origin_scoped'
    })
  })

  it.each([
    [CastState.NO_DEVICES_AVAILABLE, 'unavailable'],
    [CastState.NOT_CONNECTED, 'available'],
    [CastState.CONNECTING, 'connecting'],
    [CastState.CONNECTED, 'connected']
  ])('follows the cast state %s', (castState, state) => {
    const mediaCast = initialized(CastState.NO_DEVICES_AVAILABLE)

    emitCastState(castState)

    expect(mediaCast.state.value).toBe(state)
  })

  it('has a session for the connected device, and none after', () => {
    const mediaCast = initialized()
    context.getCurrentSession.mockReturnValue(createSession('Living room'))

    emitCastState(CastState.CONNECTED)
    expect(mediaCast.session.value.target).toEqual({ id: 'device-1', name: 'Living room' })

    context.getCurrentSession.mockReturnValue(null)
    emitCastState(CastState.NOT_CONNECTED)
    expect(mediaCast.session.value).toBeNull()
  })

  describe('connect', () => {
    it('lets the user pick a device', async () => {
      const mediaCast = initialized()
      context.requestSession.mockImplementation(() => {
        context.getCurrentSession.mockReturnValue(createSession())
        return Promise.resolve(undefined)
      })

      const session = await mediaCast.connect()

      expect(session.target.name).toBe('Living room')
      expect(mediaCast.session.value).toStrictEqual(session)
      expect(context.requestSession).toHaveBeenCalledTimes(1)
    })

    it('keeps a connected device', async () => {
      const mediaCast = initialized(CastState.CONNECTED)
      context.getCurrentSession.mockReturnValue(createSession())

      expect((await mediaCast.connect()).target.name).toBe('Living room')
      expect(context.requestSession).not.toHaveBeenCalled()
    })

    it('tells when the user closed the device picker', async () => {
      const mediaCast = initialized()
      context.requestSession.mockRejectedValue('cancel')

      expect(await mediaCast.connect()).toBeNull()
    })
  })

  describe('show', () => {
    it('loads the media on the device', async () => {
      const mediaCast = initialized(CastState.CONNECTED)
      const session = createSession()
      context.getCurrentSession.mockReturnValue(session)

      const shown = await mediaCast.connect()
      await shown.show({ url: 'https://cloud.example/photo.jpg', mimeType: 'image/jpeg' })

      expect(MediaInfo).toHaveBeenCalledWith('https://cloud.example/photo.jpg', 'image/jpeg')
      expect(session.loadMedia).toHaveBeenCalledTimes(1)
    })

    it('points the device to another origin when one is given', async () => {
      context.getCastState.mockReturnValue(CastState.CONNECTED)
      context.getCurrentSession.mockReturnValue(createSession())
      const { mediaCast, initialize } = useGoogleCast('APP_ID', {
        mediaOrigin: 'http://192.168.0.2:9280'
      })
      initialize()

      const shown = await mediaCast.connect()
      await shown.show({
        url: 'https://cloud.example:9200/photo.jpg?signature=abc',
        mimeType: 'image/jpeg'
      })

      expect(MediaInfo).toHaveBeenCalledWith(
        'http://192.168.0.2:9280/photo.jpg?signature=abc',
        'image/jpeg'
      )
    })

    it('fails when the device cannot load the media', async () => {
      const mediaCast = initialized(CastState.CONNECTED)
      const session = createSession()
      session.loadMedia.mockResolvedValue('LOAD_FAILED' as chrome.cast.ErrorCode)
      context.getCurrentSession.mockReturnValue(session)

      const shown = await mediaCast.connect()
      await expect(shown.show({ url: 'url', mimeType: 'image/jpeg' })).rejects.toThrow(
        'LOAD_FAILED'
      )
    })
  })

  it('ends the connection through its session', async () => {
    const mediaCast = initialized(CastState.CONNECTED)
    context.getCurrentSession.mockReturnValue(createSession())

    const session = await mediaCast.connect()
    session.end()

    expect(context.endCurrentSession).toHaveBeenCalledWith(true)
  })

  describe('with the slideshow page as receiver', () => {
    const NAMESPACE = 'urn:x-cast:eu.opencloud.cast.slideshow'

    function connected() {
      const session = createSession()
      session.sendMessage.mockResolvedValue(undefined)
      context.getCurrentSession.mockReturnValue(session)
      context.getCastState.mockReturnValue(CastState.CONNECTED)
      const googleCast = useGoogleCast('SLIDESHOW_ID', {
        slideshow: true,
        mediaOrigin: 'http://192.168.0.2:9280'
      })
      googleCast.initialize()
      return { session, shown: googleCast.mediaCast.session.value }
    }

    function answer(session: ReturnType<typeof createSession>, message: object) {
      const [, listener] = session.addMessageListener.mock.calls.at(-1)
      listener(NAMESPACE, JSON.stringify(message))
    }

    it('sends the media as a message and waits until the device shows it', async () => {
      const { session, shown: device } = connected()
      const done = vi.fn()

      const shown = device
        .show(
          { url: 'https://cloud.example/a.jpg?sig=1', mimeType: 'image/jpeg', caption: 'A day' },
          { next: { url: 'https://cloud.example/b.jpg?sig=2', mimeType: 'image/jpeg' } }
        )
        .then(done)
      await Promise.resolve()

      expect(session.loadMedia).not.toHaveBeenCalled()
      expect(session.sendMessage).toHaveBeenCalledWith(NAMESPACE, {
        type: 'show',
        url: 'http://192.168.0.2:9280/a.jpg?sig=1',
        caption: 'A day',
        preload: 'http://192.168.0.2:9280/b.jpg?sig=2'
      })
      expect(done).not.toHaveBeenCalled()

      answer(session, { type: 'shown', url: 'http://192.168.0.2:9280/other.jpg' })
      await Promise.resolve()
      expect(done).not.toHaveBeenCalled()

      answer(session, { type: 'shown', url: 'http://192.168.0.2:9280/a.jpg?sig=1' })
      await shown

      device.show({ url: 'https://cloud.example/b.jpg', mimeType: 'image/jpeg' })
      expect(session.addMessageListener).toHaveBeenCalledTimes(1)
    })

    it('fails when the device could not load the media', async () => {
      const { session, shown: device } = connected()

      const shown = device.show({ url: 'https://cloud.example/a.jpg', mimeType: 'image/jpeg' })
      answer(session, { type: 'failed', url: 'http://192.168.0.2:9280/a.jpg' })

      await expect(shown).rejects.toThrow('could not load')
    })
  })
})
