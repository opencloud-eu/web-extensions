import { useDemoCast } from '../../../src/dev/useDemoCast'

describe('useDemoCast', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('names its devices', () => {
    const demoCast = useDemoCast()

    expect(demoCast.state.value).toBe('available')
    expect(demoCast.targets.value.map(({ name }) => name)).toEqual(['Kitchen', 'Study', 'Bedroom'])
  })

  it('has no dialog of its own to pick a device', async () => {
    expect(await useDemoCast().connect()).toBeNull()
  })

  it('connects to a device after a moment, and lets go of it', async () => {
    const demoCast = useDemoCast()
    const [kitchen] = demoCast.targets.value

    const connecting = demoCast.connect(kitchen)
    expect(demoCast.state.value).toBe('connecting')

    await vi.runAllTimersAsync()
    const session = await connecting
    expect(session.target).toEqual(kitchen)
    expect(demoCast.session.value).toStrictEqual(session)
    expect(demoCast.state.value).toBe('connected')

    await session.show({ url: 'https://cloud.example/a.jpg', mimeType: 'image/jpeg' })
    session.end()
    expect(demoCast.session.value).toBeNull()
    expect(demoCast.state.value).toBe('available')
  })
})
