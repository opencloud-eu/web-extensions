import {
  ClientEvent,
  EventType,
  KnownMembership,
  MatrixClient,
  MatrixEvent,
  MatrixEventEvent,
  MsgType,
  Preset,
  RelationType,
  Room,
  RoomEvent,
  RoomMemberEvent,
  RoomStateEvent,
  UserEvent
} from 'matrix-js-sdk'
import { reactive } from 'vue'
import { ChatUser } from './bridge'
import { chatClient, onChatClient } from './client'
import {
  hasOlderMessages,
  latestTime,
  listConversations,
  listMessages,
  MembershipChange,
  ModelTexts,
  putAwayOf
} from './model'
import { ChatMessage, Conversation, PUT_AWAY_FIELD, PutAway, Team } from './types'

export interface StoreTexts extends ModelTexts {
  notice: (change: MembershipChange, name: string) => string
}

export const chatData = reactive({
  chats: [] as Conversation[],
  /** the chats the user has closed or deleted, which are not in the list */
  hidden: [] as Conversation[],
  teams: [] as Team[],
  /** whether the user may add channels, by the id of the team; the chat bridge tells, see teams.ts */
  rights: {} as Record<string, boolean>,
  /** the chat that is open */
  activeId: '',
  messages: [] as ChatMessage[],
  /** the first message that was new when the chat was opened */
  newFrom: '',
  hasOlder: false,
  isLoadingOlder: false,
  /** the names of the people who are writing in the open chat */
  typing: [] as string[]
})

let texts: StoreTexts = { locked: '', general: '', notice: (_, name) => name }
let timer: ReturnType<typeof setTimeout> | undefined

// for requests whose failure changes nothing for the user
function ignore(): void {}

export function setStoreTexts(value: StoreTexts) {
  texts = value
}

export function findConversation(id: string) {
  return (
    chatData.chats.find((chat) => chat.id === id) ??
    chatData.teams.flatMap((team) => team.channels).find((channel) => channel.id === id)
  )
}

// A chat somebody on the same server starts with you is simply there: nobody has to accept an
// invitation. The Matrix server of the chat does that itself; this is for an existing Matrix
// server, which leaves it to the app.
const joining = new Set<string>()
function acceptInvitations(client: MatrixClient) {
  const me = client.getSafeUserId()
  for (const room of client.getRooms()) {
    if (room.getMyMembership() !== KnownMembership.Invite || joining.has(room.roomId)) {
      continue
    }
    const inviter = room.getMember(me)?.events.member?.getSender() ?? ''
    if (!inviter.endsWith(`:${client.getDomain()}`)) {
      continue
    }
    joining.add(room.roomId)
    client
      .joinRoom(room.roomId)
      .catch(ignore)
      .finally(() => joining.delete(room.roomId))
  }
}

// Who joins and leaves is told in group chats. In a channel that is everybody in the team, which
// follows the members of the Space.
function hasNotices(id: string) {
  return findConversation(id)?.kind === 'group'
}

function refresh() {
  timer = undefined
  const client = chatClient()
  if (!client) {
    return
  }
  acceptInvitations(client)
  const { chats, hidden, teams } = listConversations(client, texts, chatData.rights)
  chatData.chats = chats
  chatData.hidden = hidden
  chatData.teams = teams

  const room = chatData.activeId ? client.getRoom(chatData.activeId) : null
  if (!room) {
    chatData.messages = []
    chatData.typing = []
    return
  }
  chatData.messages = listMessages(client, room, texts.notice, hasNotices(room.roomId))
  chatData.hasOlder = hasOlderMessages(room)
  chatData.typing = room.currentState
    .getMembers()
    .filter((member) => member.typing && member.userId !== client.getUserId())
    .map((member) => member.name)
}

// Many things change at once while the chats load, so they are put on screen together.
function scheduleRefresh() {
  timer ??= setTimeout(refresh, 40)
}

/** Says what the user may do in their teams. */
export function setTeamRights(rights: Record<string, boolean>) {
  chatData.rights = rights
  scheduleRefresh()
}

onChatClient((client: MatrixClient) => {
  const events = [
    ClientEvent.Room,
    ClientEvent.DeleteRoom,
    ClientEvent.AccountData,
    ClientEvent.Sync,
    RoomEvent.Timeline,
    RoomEvent.TimelineReset,
    RoomEvent.Name,
    RoomEvent.AccountData,
    RoomEvent.Receipt,
    RoomEvent.MyMembership,
    RoomEvent.LocalEchoUpdated,
    RoomEvent.Redaction,
    RoomEvent.UnreadNotifications,
    RoomStateEvent.Events,
    RoomMemberEvent.Typing,
    RoomMemberEvent.Name,
    MatrixEventEvent.Decrypted,
    MatrixEventEvent.Replaced,
    UserEvent.Presence
  ] as const
  for (const event of events) {
    client.on(event as ClientEvent.Room, scheduleRefresh)
  }
})

/** Shows a chat. Its unread messages are marked as read once the user has seen them. */
export function openConversation(id: string) {
  if (chatData.activeId === id) {
    return
  }
  chatData.activeId = id
  chatData.newFrom = ''
  chatData.messages = []
  const client = chatClient()
  const room = client?.getRoom(id)
  if (client && room) {
    // the line "New messages" goes above the first message after the one read last
    const readUpTo = room.getEventReadUpTo(client.getUserId() ?? '')
    const shown = listMessages(client, room, texts.notice, hasNotices(id))
    const index = shown.findIndex((message) => message.id === readUpTo)
    const next = index >= 0 ? shown.slice(index + 1).find((message) => !message.mine) : undefined
    chatData.newFrom = room.getUnreadNotificationCount() > 0 ? (next?.id ?? '') : ''
    void room.loadMembersIfNeeded()
  }
  refresh()
}

async function markRoomRead(client: MatrixClient, room: Room) {
  const last = room.getLiveTimeline().getEvents().at(-1)
  if (!last || last.status) {
    return
  }
  if (
    room.getUnreadNotificationCount() > 0 ||
    room.getEventReadUpTo(client.getUserId() ?? '') !== last.getId()
  ) {
    await client.sendReadReceipt(last).catch(ignore)
  }
}

export async function markRead() {
  const client = chatClient()
  const room = client?.getRoom(chatData.activeId)
  if (client && room) {
    await markRoomRead(client, room)
  }
}

export async function loadOlder() {
  const client = chatClient()
  const room = client?.getRoom(chatData.activeId)
  if (!client || !room || chatData.isLoadingOlder || !chatData.hasOlder) {
    return
  }
  chatData.isLoadingOlder = true
  try {
    await client.scrollback(room, 40)
  } finally {
    chatData.isLoadingOlder = false
    refresh()
  }
}

export interface Outgoing {
  text: string
  replyTo?: string
  /** ids on the chat server of the people who are mentioned */
  mentions?: string[]
  /** further fields of the message, see types.ts */
  extra?: Record<string, unknown>
}

export async function sendMessage({ text, replyTo, mentions, extra }: Outgoing) {
  const client = chatClient()
  if (!client || !chatData.activeId || !text.trim()) {
    return
  }
  const content: Record<string, unknown> = { msgtype: MsgType.Text, body: text.trim(), ...extra }
  content['m.mentions'] = mentions?.length ? { user_ids: mentions } : {}
  if (replyTo) {
    content['m.relates_to'] = { 'm.in_reply_to': { event_id: replyTo } }
  }
  void client.sendTyping(chatData.activeId, false, 0).catch(ignore)
  await client.sendMessage(chatData.activeId, content as never)
}

let typingSent = 0
export function sendTyping() {
  const client = chatClient()
  if (!client || !chatData.activeId || Date.now() - typingSent < 4000) {
    return
  }
  typingSent = Date.now()
  void client.sendTyping(chatData.activeId, true, 6000).catch(ignore)
}

export async function toggleReaction(messageId: string, key: string) {
  const client = chatClient()
  const room = client?.getRoom(chatData.activeId)
  if (!client || !room) {
    return
  }
  const mine = [
    ...(room.relations
      .getChildEventsForEvent(messageId, RelationType.Annotation, EventType.Reaction)
      ?.getSortedAnnotationsByKey()
      ?.find(([k]) => k === key)?.[1] ?? [])
  ].find((reaction) => reaction.getSender() === client.getUserId())
  if (mine?.getId()) {
    await client.redactEvent(room.roomId, mine.getId() as string)
  } else {
    await client.sendEvent(room.roomId, EventType.Reaction, {
      'm.relates_to': { rel_type: RelationType.Annotation, event_id: messageId, key }
    })
  }
}

export async function resend(messageId: string) {
  const client = chatClient()
  const room = client?.getRoom(chatData.activeId)
  const event = room
    ?.getPendingEvents()
    .find((pending) => pending.getId() === messageId || pending.getTxnId() === messageId)
  if (client && room && event) {
    await client.resendEvent(event, room)
  }
}

const encryption = {
  type: EventType.RoomEncryption,
  state_key: '',
  content: { algorithm: 'm.megolm.v1.aes-sha2' }
}

async function rememberDirectChat(client: MatrixClient, userId: string, roomId: string) {
  const direct = {
    ...((client.getAccountData(EventType.Direct)?.getContent() ?? {}) as Record<string, string[]>)
  }
  direct[userId] = [...new Set([...(direct[userId] ?? []), roomId])]
  await client.setAccountData(EventType.Direct, direct)
}

/** Opens the chat with one person, or starts it. Chats between people are encrypted. */
export async function startDirectChat(user: ChatUser) {
  const client = chatClient()
  if (!client) {
    throw new Error('chat is not ready')
  }
  const existing = [...chatData.chats, ...chatData.hidden].find(
    (chat) => chat.kind === 'direct' && chat.peerId === user.userId
  )
  if (existing) {
    if (existing.hidden) {
      await reopenChat(existing.id)
    }
    return existing.id
  }
  const { room_id: roomId } = await client.createRoom({
    is_direct: true,
    invite: [user.userId],
    preset: Preset.TrustedPrivateChat,
    initial_state: [encryption]
  })
  await rememberDirectChat(client, user.userId, roomId)
  return roomId
}

/** Starts a group chat. New members read on from the moment they were added. */
export async function startGroupChat(users: ChatUser[], name: string) {
  const client = chatClient()
  if (!client) {
    throw new Error('chat is not ready')
  }
  const { room_id: roomId } = await client.createRoom({
    name: name.trim() || undefined,
    invite: users.map((user) => user.userId),
    preset: Preset.PrivateChat,
    initial_state: [encryption],
    // everybody in the group can rename it
    power_level_content_override: { events: { [EventType.RoomName]: 0, [EventType.RoomTopic]: 0 } }
  })
  return roomId
}

function chatRoom(id: string) {
  const client = chatClient()
  const room = client?.getRoom(id)
  if (!client || !room) {
    throw new Error('chat is not ready')
  }
  return { client, room }
}

// The chat server keeps what the user has put away, and tells every browser of the user. The list
// follows what the server says, so this waits a moment until it has said it to this browser too.
async function putAway(client: MatrixClient, room: Room, away: PutAway) {
  let arrived = ignore
  const echo = new Promise<void>((resolve) => (arrived = resolve))
  const onData = (event: MatrixEvent) => event.getType() === PUT_AWAY_FIELD && arrived()
  const patience = setTimeout(arrived, 5000)
  room.on(RoomEvent.AccountData, onData)
  try {
    // without the fields that are not set
    const content = JSON.parse(JSON.stringify(away))
    await client.setRoomAccountData(room.roomId, PUT_AWAY_FIELD as never, content as never)
    await echo
  } finally {
    clearTimeout(patience)
    room.off(RoomEvent.AccountData, onData)
    refresh()
  }
}

/** Takes a chat out of the list until somebody writes in it again. Nobody else notices. */
export async function closeChat(id: string) {
  const { client, room } = chatRoom(id)
  await markRoomRead(client, room)
  await putAway(client, room, { ...putAwayOf(room), closed: latestTime(room) })
}

/** Puts a chat the user has closed back into the list. */
export async function reopenChat(id: string) {
  const { client, room } = chatRoom(id)
  await putAway(client, room, { deleted: putAwayOf(room).deleted })
}

/**
 * Removes a chat for the user; the other people keep it.
 *
 * The user leaves a group chat. A chat with one person stays theirs, without its messages so far:
 * if they left it, the other person would write into a chat that nobody reads. When that person
 * writes again, the chat is back with the new message only.
 */
export async function deleteChat(id: string) {
  const { client, room } = chatRoom(id)
  const chat = [...chatData.chats, ...chatData.hidden].find((chat) => chat.id === id)
  if (chat?.kind === 'group') {
    await client.leave(id)
    // the chat server then drops it from the user's account
    await client.forget(id, true).catch(ignore)
    refresh()
    return
  }
  const time = latestTime(room)
  await markRoomRead(client, room)
  await putAway(client, room, { closed: time, deleted: time })
}
