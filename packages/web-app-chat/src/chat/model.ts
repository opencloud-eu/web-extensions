import {
  Direction,
  EventStatus,
  EventType,
  KnownMembership,
  MatrixClient,
  MatrixEvent,
  NotificationCountType,
  RelationType,
  Room
} from 'matrix-js-sdk'
import {
  BRIDGE_USER,
  ChatMessage,
  Conversation,
  FILES_FIELD,
  GENERAL_FIELD,
  MEETING_FIELD,
  Presence,
  PUT_AWAY_FIELD,
  PutAway,
  Reaction,
  SharedFile,
  SharedMeeting,
  SPACE_FIELD,
  Team
} from './types'

/** The id of the OpenCloud user behind a user of the chat server. */
export function openCloudUserId(userId: string) {
  return userId.slice(1, userId.lastIndexOf(':'))
}

function presenceOf(client: MatrixClient, userId: string): Presence {
  const user = client.getUser(userId)
  if (user?.presence === 'online') {
    return 'online'
  }
  return user?.presence === 'unavailable' ? 'away' : 'offline'
}

/** The rooms that are chats with one person, by room id. */
function directPeers(client: MatrixClient) {
  const peers = new Map<string, string>()
  const direct = (client.getAccountData(EventType.Direct)?.getContent() ?? {}) as Record<
    string,
    string[]
  >
  for (const [userId, roomIds] of Object.entries(direct)) {
    for (const roomId of roomIds ?? []) {
      peers.set(roomId, userId)
    }
  }
  return peers
}

/** What the user has closed or deleted of a chat. */
export function putAwayOf(room: Room): PutAway {
  const content = room.getAccountData(PUT_AWAY_FIELD)?.getContent() ?? {}
  return {
    closed: typeof content.closed === 'number' ? content.closed : undefined,
    deleted: typeof content.deleted === 'number' ? content.deleted : undefined
  }
}

/** Whether the user has deleted the chat since this was written. */
function isDeleted(event: MatrixEvent, { deleted }: PutAway) {
  return deleted !== undefined && event.getTs() <= deleted
}

function isEdit(event: MatrixEvent) {
  return event.isRelation(RelationType.Replace)
}

function isLocked(event: MatrixEvent) {
  return event.isDecryptionFailure() || event.getType() === EventType.RoomMessageEncrypted
}

function isShownMessage(event: MatrixEvent) {
  if (event.isRedacted() || isEdit(event)) {
    return false
  }
  return event.getType() === EventType.RoomMessage || isLocked(event)
}

// Older Matrix apps repeat the message that is answered as quoted lines at the top.
function withoutQuote(body: string, isReply: boolean) {
  if (!isReply || !body.startsWith('> ')) {
    return body
  }
  const lines = body.split('\n')
  let i = 0
  while (i < lines.length && lines[i].startsWith('> ')) {
    i++
  }
  return lines.slice(lines[i] === '' ? i + 1 : i).join('\n')
}

function textOf(event: MatrixEvent) {
  if (isLocked(event)) {
    return ''
  }
  const content = event.getContent()
  const body = typeof content.body === 'string' ? content.body : ''
  return withoutQuote(body, Boolean(event.replyEventId))
}

function senderName(room: Room, event: MatrixEvent) {
  const sender = event.getSender() ?? ''
  return room.getMember(sender)?.name || event.sender?.name || sender
}

function previewOf(
  client: MatrixClient,
  room: Room,
  isDirect: boolean,
  locked: string,
  away: PutAway
) {
  const events = room.getLiveTimeline().getEvents()
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (!isShownMessage(event)) {
      continue
    }
    if (isDeleted(event, away)) {
      break
    }
    const text = isLocked(event) ? locked : textOf(event).split('\n')[0]
    const mine = event.getSender() === client.getUserId()
    return {
      text: isDirect || mine ? text : `${senderName(room, event).split(' ')[0]}: ${text}`,
      time: event.getTs(),
      hasMessage: true
    }
  }
  return { text: '', time: room.getLastActiveTimestamp(), hasMessage: false }
}

export interface ModelTexts {
  /** shown in the list instead of a message that cannot be read */
  locked: string
  /** the name of the channel every team starts with */
  general: string
}

/** The id of the Space in OpenCloud that a room of a team belongs to. */
function spaceIdOf(room: Room) {
  const id = room.currentState.getStateEvents(SPACE_FIELD, '')?.getContent().id
  return typeof id === 'string' ? id : ''
}

/**
 * Everything the user takes part in: the chats, and the teams with their channels. `hidden` has the
 * chats the user has closed or deleted; a message that is newer brings them back to `chats`.
 *
 * @param rights whether the user may add channels, by the id of the team
 */
export function listConversations(
  client: MatrixClient,
  texts: ModelTexts,
  rights: Record<string, boolean> = {}
) {
  const peers = directPeers(client)
  const rooms = client
    .getVisibleRooms()
    .filter((room) => room.getMyMembership() === KnownMembership.Join)
  const bridge = `@${BRIDGE_USER}:${client.getDomain()}`
  const teamOf = new Map<string, string>()
  const general = new Set<string>()
  const teams: Team[] = []
  for (const room of rooms.filter((room) => room.isSpaceRoom())) {
    const spaceId = spaceIdOf(room)
    // only the chat bridge makes teams
    if (!spaceId || room.getCreator() !== bridge) {
      continue
    }
    teams.push({
      id: room.roomId,
      name: room.name,
      spaceId,
      canAddChannels: Boolean(rights[room.roomId]),
      channels: []
    })
    for (const child of room.currentState.getStateEvents(EventType.SpaceChild)) {
      const content = child.getContent()
      if (child.getSender() === bridge && Array.isArray(content.via)) {
        teamOf.set(child.getStateKey() ?? '', room.roomId)
        if (content[GENERAL_FIELD]) {
          general.add(child.getStateKey() ?? '')
        }
      }
    }
  }

  const chats: Conversation[] = []
  const hidden: Conversation[] = []
  for (const room of rooms.filter((room) => !room.isSpaceRoom())) {
    const teamId = teamOf.get(room.roomId)
    // a channel whose team has not arrived yet, or is not the user's anymore
    if (!teamId && spaceIdOf(room)) {
      continue
    }
    const isPair =
      room.getInvitedAndJoinedMemberCount() <= 2 &&
      !room.currentState.getStateEvents(EventType.RoomName, '')
    const peerId = teamId
      ? undefined
      : (peers.get(room.roomId) ??
        room.getDMInviter() ??
        (isPair ? room.guessDMUserId() : undefined))
    const isDirect = Boolean(peerId) && peerId !== client.getUserId()
    // the channels of a team come and go with the Space, nobody puts them away
    const away = teamId ? {} : putAwayOf(room)
    const { text, time, hasMessage } = previewOf(client, room, isDirect, texts.locked, away)
    const isClosed = away.closed !== undefined && (!hasMessage || time <= away.closed)
    const conversation: Conversation = {
      id: room.roomId,
      kind: teamId ? 'channel' : isDirect ? 'direct' : 'group',
      name: general.has(room.roomId) ? texts.general : room.name,
      peerId: isDirect ? peerId : undefined,
      teamId,
      // the chat bridge is in every channel and is nobody
      memberCount: room.getInvitedAndJoinedMemberCount() - (teamId ? 1 : 0),
      encrypted: room.hasEncryptionStateEvent(),
      unread: room.getUnreadNotificationCount(NotificationCountType.Total),
      mentions: room.getUnreadNotificationCount(NotificationCountType.Highlight),
      preview: text,
      lastActivity: time,
      presence: isDirect && peerId ? presenceOf(client, peerId) : undefined
    }
    const team = teams.find(({ id }) => id === teamId)
    if (team) {
      team.channels.push(conversation)
    } else if (isClosed) {
      conversation.hidden = away.deleted !== undefined && !hasMessage ? 'deleted' : 'closed'
      hidden.push(conversation)
    } else {
      chats.push(conversation)
    }
  }
  chats.sort((a, b) => b.lastActivity - a.lastActivity)
  hidden.sort((a, b) => b.lastActivity - a.lastActivity)
  teams.sort((a, b) => a.name.localeCompare(b.name))
  const rank = (channel: Conversation) => (general.has(channel.id) ? 0 : 1)
  teams.forEach((team) =>
    team.channels.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
  )
  return { chats, hidden, teams }
}

function reactionsOf(client: MatrixClient, room: Room, event: MatrixEvent): Reaction[] {
  const id = event.getId()
  const relations = id
    ? room.relations.getChildEventsForEvent(id, RelationType.Annotation, EventType.Reaction)
    : undefined
  return (relations?.getSortedAnnotationsByKey() ?? [])
    .filter(([, events]) => events.size > 0)
    .map(([key, events]) => ({
      key,
      count: events.size,
      mine: [...events].some((reaction) => reaction.getSender() === client.getUserId())
    }))
}

function stateOf(event: MatrixEvent): ChatMessage['state'] {
  if (isLocked(event)) {
    return 'locked'
  }
  if (event.status === EventStatus.NOT_SENT || event.status === EventStatus.CANCELLED) {
    return 'failed'
  }
  return event.status && event.status !== EventStatus.SENT ? 'sending' : 'sent'
}

function toMessage(
  client: MatrixClient,
  room: Room,
  event: MatrixEvent,
  away: PutAway
): ChatMessage {
  const content = event.getContent()
  const me = client.getUserId() ?? ''
  const mentioned: string[] = Array.isArray(content['m.mentions']?.user_ids)
    ? content['m.mentions'].user_ids
    : []
  const answered = event.replyEventId ? room.findEventById(event.replyEventId) : undefined
  const replied = answered && !isDeleted(answered, away) ? answered : undefined
  const meeting = content[MEETING_FIELD] as SharedMeeting | undefined
  const files = content[FILES_FIELD] as SharedFile[] | undefined
  return {
    id: event.getId() ?? event.getTxnId() ?? '',
    type: 'message',
    senderId: event.getSender() ?? '',
    senderName: senderName(room, event),
    mine: event.getSender() === me,
    time: event.getTs(),
    text: textOf(event),
    state: stateOf(event),
    edited: Boolean(event.replacingEvent()),
    mentionsMe: mentioned.includes(me) || Boolean(content['m.mentions']?.room),
    mentioned: mentioned.map((userId) => room.getMember(userId)?.name ?? '').filter(Boolean),
    reply: replied
      ? {
          id: replied.getId() ?? '',
          senderName: senderName(room, replied),
          text: textOf(replied).split('\n')[0]
        }
      : undefined,
    reactions: reactionsOf(client, room, event),
    meeting: meeting?.roomId ? meeting : undefined,
    files: Array.isArray(files) ? files.filter((file) => file?.name && file?.url) : []
  }
}

export type MembershipChange = 'joined' | 'left'

/** The messages of a chat that are loaded, oldest first, with lines for people joining and leaving. */
export function listMessages(
  client: MatrixClient,
  room: Room,
  notice: (change: MembershipChange, name: string) => string,
  withNotices = true
) {
  const messages: ChatMessage[] = []
  const creator = room.getCreator()
  const away = putAwayOf(room)
  for (const event of room.getLiveTimeline().getEvents()) {
    if (isDeleted(event, away)) {
      continue
    }
    if (isShownMessage(event)) {
      messages.push(toMessage(client, room, event, away))
      continue
    }
    if (!withNotices || event.getType() !== EventType.RoomMember) {
      continue
    }
    const membership = event.getContent().membership
    const before = event.getPrevContent().membership
    const userId = event.getStateKey() ?? ''
    const change =
      membership === KnownMembership.Join && before !== KnownMembership.Join
        ? 'joined'
        : membership === KnownMembership.Leave && before === KnownMembership.Join
          ? 'left'
          : undefined
    // the person who created the chat joins it first, which is no news
    if (!change || (change === 'joined' && userId === creator)) {
      continue
    }
    const name = event.getContent().displayname || event.getPrevContent().displayname || userId
    messages.push({
      id: event.getId() ?? '',
      type: 'notice',
      senderId: userId,
      senderName: name,
      mine: false,
      time: event.getTs(),
      text: notice(change, name),
      state: 'sent',
      edited: false,
      mentionsMe: false,
      mentioned: [],
      reactions: [],
      files: []
    })
  }
  return messages
}

/** Whether the chat has messages from before the ones that are loaded, which the user may see. */
export function hasOlderMessages(room: Room) {
  const timeline = room.getLiveTimeline()
  const oldest = timeline.getEvents().at(0)
  if (oldest && isDeleted(oldest, putAwayOf(room))) {
    return false
  }
  return Boolean(timeline.getPaginationToken(Direction.Backward))
}

/**
 * The time of the newest thing in the chat. What the user closes or deletes is everything up to
 * this time, so a message that arrives a moment later is not lost.
 */
export function latestTime(room: Room) {
  const events = room.getLiveTimeline().getEvents()
  return events.length
    ? events.reduce((time, event) => Math.max(time, event.getTs()), 0)
    : Date.now()
}
