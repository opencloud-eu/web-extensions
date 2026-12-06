import { EventType, KnownMembership, MatrixClient, Room } from 'matrix-js-sdk'
import {
  hasOlderMessages,
  latestTime,
  listConversations,
  listMessages
} from '../../../src/chat/model'
import { GENERAL_FIELD, PutAway, SPACE_FIELD } from '../../../src/chat/types'

const server = 'chat.example.org'
const bridge = `@opencloud-chat:${server}`
const me = `@me:${server}`
const texts = { locked: 'Encrypted message', general: 'Allgemein' }

interface State {
  type: string
  key?: string
  sender?: string
  content: Record<string, unknown>
}

interface FakeRoom {
  id: string
  name: string
  creator?: string
  isSpace?: boolean
  members?: number
  state?: State[]
  /** the times of its messages, oldest first; their text is "message" and the time */
  messages?: number[]
  /** what the user has closed or deleted of it */
  away?: PutAway
  hasOlder?: boolean
}

function message(time: number) {
  return {
    getId: () => 'event-' + time,
    getTxnId: (): string | undefined => undefined,
    getTs: () => time,
    getType: () => EventType.RoomMessage,
    getSender: () => '@mary:' + server,
    getContent: () => ({ msgtype: 'm.text', body: 'message ' + time }),
    isRedacted: () => false,
    isRelation: () => false,
    isDecryptionFailure: () => false,
    replacingEvent: (): unknown => null,
    replyEventId: undefined as string | undefined,
    status: null as string | null,
    sender: { name: 'Mary' }
  }
}

function stateEvent({ key = '', sender = bridge, content }: State) {
  return { getContent: () => content, getStateKey: () => key, getSender: () => sender }
}

function room({
  id,
  name,
  creator = bridge,
  isSpace = false,
  members = 3,
  state = [],
  messages = [],
  away,
  hasOlder = false
}: FakeRoom) {
  const events = messages.map(message)
  return {
    roomId: id,
    name,
    getAccountData: () => (away ? { getContent: () => away } : undefined),
    getMember: (): unknown => null,
    findEventById: (eventId: string) => events.find((event) => event.getId() === eventId),
    relations: { getChildEventsForEvent: (): unknown => undefined },
    getMyMembership: () => KnownMembership.Join,
    isSpaceRoom: () => isSpace,
    getCreator: () => creator,
    getInvitedAndJoinedMemberCount: () => members,
    getDMInviter: (): string | undefined => undefined,
    guessDMUserId: () => me,
    hasEncryptionStateEvent: () => false,
    getUnreadNotificationCount: () => 0,
    getLastActiveTimestamp: () => messages.at(-1) ?? 0,
    getLiveTimeline: () => ({
      getEvents: () => events,
      getPaginationToken: () => (hasOlder ? 'token' : null)
    }),
    currentState: {
      getStateEvents: (type: string, key?: string) => {
        const events = state.filter((event) => event.type === type).map(stateEvent)
        return key === undefined ? events : (events.find((e) => e.getStateKey() === key) ?? null)
      }
    }
  } as unknown as Room
}

function client(rooms: Room[]) {
  return {
    getVisibleRooms: () => rooms,
    getDomain: () => server,
    getUserId: () => me,
    getAccountData: (): unknown => undefined,
    getUser: (): unknown => null
  } as unknown as MatrixClient
}

const marker = (id = 'space-1'): State => ({ type: SPACE_FIELD, content: { id } })
const child = (roomId: string, content: Record<string, unknown> = {}, sender = bridge): State => ({
  type: EventType.SpaceChild,
  key: roomId,
  sender,
  content: { via: [server], ...content }
})
const channel = (id: string, name: string, members = 3) =>
  room({ id, name, members, state: [marker(), { type: EventType.RoomName, content: { name } }] })

describe('listConversations', () => {
  it('lists the Spaces of OpenCloud as teams, the first channel on top and under its translated name', () => {
    const team = room({
      id: '!team',
      name: 'Marketing',
      isSpace: true,
      state: [
        marker(),
        child('!b'),
        child('!a'),
        child('!g', { order: '0', [GENERAL_FIELD]: true })
      ]
    })
    const { teams, chats } = listConversations(
      client([team, channel('!b', 'Beta'), channel('!g', 'General'), channel('!a', 'Alpha')]),
      texts,
      { '!team': true }
    )
    expect(chats).toEqual([])
    expect(teams).toHaveLength(1)
    expect(teams[0]).toMatchObject({ name: 'Marketing', spaceId: 'space-1', canAddChannels: true })
    expect(teams[0].channels.map(({ name }) => name)).toEqual(['Allgemein', 'Alpha', 'Beta'])
    expect(
      teams[0].channels.every(({ kind, teamId }) => kind === 'channel' && teamId === '!team')
    ).toBe(true)
  })

  it('does not count the chat bridge as a member of a channel', () => {
    const team = room({
      id: '!team',
      name: 'Marketing',
      isSpace: true,
      state: [marker(), child('!a')]
    })
    const { teams } = listConversations(client([team, channel('!a', 'Alpha', 5)]), texts)
    expect(teams[0].channels[0].memberCount).toBe(4)
    expect(teams[0].canAddChannels).toBe(false)
  })

  it('takes only what the chat bridge made for a team', () => {
    const foreign = room({
      id: '!foreign',
      name: 'Not a team',
      creator: `@somebody:${server}`,
      isSpace: true,
      state: [marker('space-2'), child('!x', {}, `@somebody:${server}`)]
    })
    const team = room({
      id: '!team',
      name: 'Marketing',
      isSpace: true,
      state: [marker(), child('!a'), child('!sneaked', {}, `@somebody:${server}`)]
    })
    const group = room({
      id: '!sneaked',
      name: 'A group chat',
      state: [{ type: EventType.RoomName, content: { name: 'A group chat' } }]
    })
    const { teams, chats } = listConversations(
      client([foreign, team, channel('!a', 'Alpha'), group]),
      texts
    )
    expect(teams.map(({ id }) => id)).toEqual(['!team'])
    expect(teams[0].channels.map(({ id }) => id)).toEqual(['!a'])
    expect(chats.map(({ id, kind }) => [id, kind])).toEqual([['!sneaked', 'group']])
  })

  it('leaves out a channel whose team is not there', () => {
    const { teams, chats } = listConversations(client([channel('!orphan', 'Alpha')]), texts)
    expect(teams).toEqual([])
    expect(chats).toEqual([])
  })
})

describe('chats the user has closed or deleted', () => {
  const chat = (id: string, messages: number[], away?: PutAway) =>
    room({ id, name: id, creator: me, members: 2, messages, away })
  const lists = (...rooms: Room[]) => {
    const { chats, hidden } = listConversations(client(rooms), texts)
    return {
      chats: chats.map(({ id }) => id),
      hidden: hidden.map(({ id, hidden: how }) => [id, how])
    }
  }
  const shown = (chat: Room) =>
    listMessages(client([chat]), chat, (_, name) => name).map(({ text }) => text)

  it('keeps a closed chat out of the list until a newer message arrives', () => {
    expect(lists(chat('!open', [10, 20]), chat('!closed', [10, 20], { closed: 20 }))).toEqual({
      chats: ['!open'],
      hidden: [['!closed', 'closed']]
    })
    expect(lists(chat('!closed', [10, 20, 21], { closed: 20 }))).toEqual({
      chats: ['!closed'],
      hidden: []
    })
  })

  it('keeps all messages of a closed chat', () => {
    expect(shown(chat('!closed', [10, 20], { closed: 20 }))).toEqual(['message 10', 'message 20'])
  })

  it('lists a closed chat without messages as closed, a deleted one as deleted', () => {
    expect(
      lists(chat('!new', [], { closed: 5 }), chat('!gone', [10], { closed: 10, deleted: 10 }))
    ).toEqual({
      chats: [],
      hidden: [
        ['!gone', 'deleted'],
        ['!new', 'closed']
      ]
    })
  })

  it('brings a deleted chat back with the new messages only', () => {
    const back = chat('!back', [10, 20, 30, 40], { closed: 20, deleted: 20 })
    const { chats, hidden } = listConversations(client([back]), texts)
    expect(hidden).toEqual([])
    expect(chats).toMatchObject([{ id: '!back', preview: 'Mary: message 40', lastActivity: 40 }])
    expect(shown(back)).toEqual(['message 30', 'message 40'])
  })

  it('shows nothing of a deleted chat that is opened again', () => {
    const again = chat('!again', [10, 20], { deleted: 20 })
    const { chats } = listConversations(client([again]), texts)
    expect(chats).toMatchObject([{ id: '!again', preview: '' }])
    expect(shown(again)).toEqual([])
  })

  it('closes a chat again that came back after it was deleted', () => {
    expect(lists(chat('!twice', [10, 20, 30], { closed: 30, deleted: 20 }))).toEqual({
      chats: [],
      hidden: [['!twice', 'closed']]
    })
  })

  it('does not put the channels of a team away', () => {
    const team = room({
      id: '!team',
      name: 'Marketing',
      isSpace: true,
      state: [marker(), child('!a')]
    })
    const alpha = room({
      id: '!a',
      name: 'Alpha',
      state: [marker()],
      messages: [10],
      away: { closed: 10, deleted: 10 }
    })
    const { teams, hidden } = listConversations(client([team, alpha]), texts)
    expect(teams[0].channels.map(({ id }) => id)).toEqual(['!a'])
    expect(hidden).toEqual([])
  })

  it('does not load messages from before the chat was deleted', () => {
    const older = { id: '!c', name: 'c', hasOlder: true, messages: [10, 20] }
    expect(hasOlderMessages(room(older))).toBe(true)
    expect(hasOlderMessages(room({ ...older, away: { deleted: 5 } }))).toBe(true)
    expect(hasOlderMessages(room({ ...older, away: { deleted: 10 } }))).toBe(false)
  })

  it('closes and deletes up to the newest message', () => {
    expect(latestTime(room({ id: '!c', name: 'c', messages: [10, 30, 20] }))).toBe(30)
    expect(latestTime(room({ id: '!c', name: 'c' }))).toBeGreaterThan(1_000_000)
  })
})
