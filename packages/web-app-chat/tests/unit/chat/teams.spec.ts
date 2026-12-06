import { BridgeAccess, callBridge } from '../../../src/chat/bridge'
import { setTeamRights } from '../../../src/chat/store'
import { addChannel, folderOf, resetTeamsSync, syncTeams } from '../../../src/chat/teams'

vi.mock('../../../src/chat/bridge', () => ({ callBridge: vi.fn() }))
vi.mock('../../../src/chat/store', () => ({ setTeamRights: vi.fn() }))

const access: BridgeAccess = { chatUrl: 'https://chat.example.org', accessToken: () => 'token' }
const team = (roomId: string, canAddChannels: boolean) => ({
  roomId,
  spaceId: `space-of-${roomId}`,
  name: roomId,
  canAddChannels
})

describe('teams', () => {
  beforeEach(() => {
    vi.mocked(callBridge).mockReset()
    vi.mocked(setTeamRights).mockReset()
    resetTeamsSync()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })

  describe('syncTeams', () => {
    it('asks the chat bridge and keeps who may add channels', async () => {
      vi.mocked(callBridge).mockResolvedValue({ teams: [team('!a', true), team('!b', false)] })
      await syncTeams(access)
      expect(callBridge).toHaveBeenCalledWith(access, 'teams')
      expect(setTeamRights).toHaveBeenCalledWith({ '!a': true, '!b': false })
    })

    it('does not ask again right away, unless it has to', async () => {
      vi.mocked(callBridge).mockResolvedValue({ teams: [] })
      await syncTeams(access)
      await syncTeams(access)
      expect(callBridge).toHaveBeenCalledTimes(1)
      await syncTeams(access, true)
      expect(callBridge).toHaveBeenCalledTimes(2)
    })

    it('keeps the teams as they are when the chat bridge fails, and tries again the next time', async () => {
      vi.mocked(callBridge).mockRejectedValueOnce(new Error('down'))
      await syncTeams(access)
      expect(setTeamRights).not.toHaveBeenCalled()
      vi.mocked(callBridge).mockResolvedValue({ teams: [] })
      await syncTeams(access)
      expect(setTeamRights).toHaveBeenCalledWith({})
    })
  })

  describe('addChannel', () => {
    it('gives the id of the new channel', async () => {
      vi.mocked(callBridge).mockResolvedValue({ roomId: '!new' })
      expect(await addChannel(access, 'space-1', 'Events')).toBe('!new')
      expect(callBridge).toHaveBeenCalledWith(access, 'channels', {
        spaceId: 'space-1',
        name: 'Events'
      })
    })
  })

  describe('folderOf', () => {
    it('leads to the Space of the team', () => {
      expect(folderOf('storage$space')).toEqual({ path: '/f/storage$space' })
    })
  })
})
