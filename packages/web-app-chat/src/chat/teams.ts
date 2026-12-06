import { BridgeAccess, callBridge } from './bridge'
import { setTeamRights } from './store'

/** What the chat bridge tells about a team of the user. */
interface BridgeTeam {
  /** the id of the team on the chat server */
  roomId: string
  spaceId: string
  name: string
  canAddChannels: boolean
}

// often enough for somebody who was just added to a Space and looks for the team
const pause = 20_000
let last = 0

/**
 * Has the chat bridge bring the teams of the user in line with their Spaces in OpenCloud: the user
 * gets into the channels of the Spaces they are a member of and out of all others. The channels
 * then show up in the chats by themselves.
 *
 * @param force also when it was done a moment ago
 */
export async function syncTeams(access: BridgeAccess, force = false) {
  if (!force && Date.now() - last < pause) {
    return
  }
  last = Date.now()
  try {
    const { teams } = await callBridge<{ teams: BridgeTeam[] }>(access, 'teams')
    setTeamRights(Object.fromEntries(teams.map((team) => [team.roomId, team.canAddChannels])))
  } catch (error) {
    // the teams stay as they are, the next time may work
    console.error('chat:', error)
    last = 0
  }
}

/** Adds a channel to the team of a Space and gives its id. Everybody in the team is in it. */
export async function addChannel(access: BridgeAccess, spaceId: string, name: string) {
  const { roomId } = await callBridge<{ roomId: string }>(access, 'channels', { spaceId, name })
  return roomId
}

/** Where the folder of a team is in OpenCloud Web: its Space. */
export function folderOf(spaceId: string) {
  return { path: `/f/${spaceId}` }
}

/** For tests. */
export function resetTeamsSync() {
  last = 0
}
