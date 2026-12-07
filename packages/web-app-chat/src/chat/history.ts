import {
  ClientEvent,
  KnownMembership,
  MatrixClient,
  MatrixEvent,
  MatrixEventEvent,
  ReceivedToDeviceMessage,
  SyncState
} from 'matrix-js-sdk'
import type { IMegolmSessionData } from 'matrix-js-sdk/lib/@types/crypto'

/**
 * Lets people read encrypted messages that were sent before their browser had keys: when somebody
 * is written to before they ever opened the chat, or is added to a group later.
 *
 * The encryption of Matrix gives the key of a message only to the devices that exist when it is sent.
 * So a browser that cannot read a message asks the other members of that chat for its key, and
 * any of them hands it over, encrypted for that browser. Nobody has to do anything; until the
 * answer arrives, the message shows as "cannot be shown yet".
 *
 * The two browsers need not be open at the same time: the chat server keeps the question until a
 * browser of the other person is opened, and the answer until the asking browser is opened again.
 *
 * Keys are only given to members of the chat the message is in, the same people the chat server
 * shows the message to.
 */
const REQUEST = 'eu.opencloud.chat.key_request'
const KEYS = 'eu.opencloud.chat.keys'
const MAX_MEMBERS_ASKED = 30
const KEYS_PER_MESSAGE = 40
const MAX_REMEMBERED = 500

interface KeyRequest {
  room_id: string
  session_ids: string[]
  device_id: string
}

interface KeysMessage {
  room_id: string
  keys: IMegolmSessionData[]
}

async function membershipOf(client: MatrixClient, roomId: string, userId: string) {
  const room = client.getRoom(roomId)
  await room?.loadMembersIfNeeded().catch(() => false)
  return room?.getMember(userId)?.membership
}

/**
 * The keys this browser has asked for, by session, with the chat they belong to. Kept in the
 * browser, so that an answer that arrives after the page was reloaded is still taken.
 */
function askedKeys(userId: string) {
  const name = `opencloud-chat:asked:${userId}`
  let sessions: Record<string, string> = {}
  try {
    sessions = JSON.parse(localStorage.getItem(name) ?? '{}') ?? {}
  } catch {
    sessions = {}
  }
  const save = () => {
    const kept = Object.entries(sessions).slice(-MAX_REMEMBERED)
    sessions = Object.fromEntries(kept)
    try {
      localStorage.setItem(name, JSON.stringify(sessions))
    } catch {
      // the browser keeps no data for this site; answers are then only taken until a reload
    }
  }
  return {
    add(sessionId: string, roomId: string) {
      delete sessions[sessionId]
      sessions[sessionId] = roomId
      save()
    },
    has: (sessionId: string, roomId: string) => sessions[sessionId] === roomId,
    remove(sessionIds: string[]) {
      sessionIds.forEach((sessionId) => delete sessions[sessionId])
      save()
    }
  }
}

/** Resolves once the first sync is done: before that, the chats of the user are not known yet. */
function firstSync(client: MatrixClient) {
  return new Promise<void>((resolve) => {
    if (client.isInitialSyncComplete()) {
      resolve()
      return
    }
    const onSync = (state: SyncState) => {
      if (state === SyncState.Prepared || state === SyncState.Syncing) {
        client.off(ClientEvent.Sync, onSync)
        resolve()
      }
    }
    client.on(ClientEvent.Sync, onSync)
  })
}

export function shareKeysOnRequest(client: MatrixClient) {
  const crypto = client.getCrypto()
  if (!crypto) {
    return
  }
  const me = client.getUserId() ?? ''
  const asked = new Set<string>()
  const remembered = askedKeys(me)
  const waiting = new Map<string, Set<string>>()
  // Questions and answers that waited on the chat server arrive with the first sync, before the
  // chats they are about. They are handled once the chats are there.
  const synced = firstSync(client)
  let timer: ReturnType<typeof setTimeout> | undefined

  // --- the browser that cannot read a message asks for its key ---

  async function ask() {
    timer = undefined
    for (const [roomId, sessionIds] of waiting) {
      waiting.delete(roomId)
      const room = client.getRoom(roomId)
      if (!room) {
        continue
      }
      await room.loadMembersIfNeeded().catch(() => false)
      const members = room.getJoinedMembers().slice(0, MAX_MEMBERS_ASKED)
      const request: KeyRequest = {
        room_id: roomId,
        session_ids: [...sessionIds],
        device_id: client.getDeviceId() ?? ''
      }
      const targets = new Map(members.map((member) => [member.userId, new Map([['*', request]])]))
      await client
        .sendToDevice(REQUEST, targets)
        .catch((error) => console.warn('chat: key request failed', error))
    }
  }

  function onDecrypted(event: MatrixEvent) {
    const roomId = event.getRoomId()
    const sessionId = event.getWireContent().session_id as string | undefined
    if (!event.isDecryptionFailure() || !roomId || !sessionId || asked.has(sessionId)) {
      return
    }
    asked.add(sessionId)
    remembered.add(sessionId, roomId)
    if (!waiting.has(roomId)) {
      waiting.set(roomId, new Set())
    }
    waiting.get(roomId)?.add(sessionId)
    // the backup of the user's own keys gets a moment to deliver first
    timer ??= setTimeout(() => void ask(), 2500)
  }

  // --- a member who has the key answers ---

  interface Question {
    sender: string
    deviceId: string
    roomId: string
    sessionIds: Set<string>
  }
  const questions: { sender: string; request: KeyRequest }[] = []
  let answering = false

  const keyOf = (roomId: string, sessionId: string) => JSON.stringify([roomId, sessionId])
  // only for a device that really belongs to the person who asks
  const ownDevice = async ({ sender, deviceId }: Question) =>
    !!(await crypto.getDeviceVerificationStatus(sender, deviceId))?.signedByOwner

  /** The same browser may ask about one chat more than once: that is one question. */
  function collect(batch: typeof questions) {
    const collected = new Map<string, Question>()
    for (const { sender, request } of batch) {
      const { room_id: roomId, session_ids: sessionIds, device_id: deviceId } = request
      if (typeof roomId !== 'string' || typeof deviceId !== 'string' || !roomId || !deviceId) {
        continue
      }
      if (!Array.isArray(sessionIds) || (sender === me && deviceId === client.getDeviceId())) {
        continue
      }
      const id = JSON.stringify([sender, deviceId, roomId])
      const question = collected.get(id) ?? { sender, deviceId, roomId, sessionIds: new Set() }
      sessionIds.forEach((sessionId) => {
        if (typeof sessionId === 'string') {
          question.sessionIds.add(sessionId)
        }
      })
      collected.set(id, question)
    }
    return [...collected.values()]
  }

  async function answerAll(batch: typeof questions) {
    const members: Question[] = []
    for (const question of collect(batch)) {
      if ((await membershipOf(client, question.roomId, question.sender)) === KnownMembership.Join) {
        members.push(question)
      }
    }
    const allowed: Question[] = []
    const unknown: Question[] = []
    for (const question of members) {
      if (await ownDevice(question)) {
        allowed.push(question)
      } else {
        unknown.push(question)
      }
    }
    if (unknown.length) {
      // browsers this one has not heard of yet: their people's devices are looked up once
      await crypto.getUserDeviceInfo([...new Set(unknown.map(({ sender }) => sender))], true)
      for (const question of unknown) {
        if (await ownDevice(question)) {
          allowed.push(question)
        }
      }
    }
    if (!allowed.length) {
      return
    }
    // reading all keys of this browser takes a while: once for all questions
    const wanted = new Set(
      allowed.flatMap(({ roomId, sessionIds }) => [...sessionIds].map((id) => keyOf(roomId, id)))
    )
    const found = new Map<string, IMegolmSessionData[]>()
    for (const key of await crypto.exportRoomKeys()) {
      const id = keyOf(key.room_id, key.session_id)
      if (wanted.has(id)) {
        found.set(id, [...(found.get(id) ?? []), key])
      }
    }
    for (const { sender, deviceId, roomId, sessionIds } of allowed) {
      const keys = [...sessionIds].flatMap((id) => found.get(keyOf(roomId, id)) ?? [])
      for (let i = 0; i < keys.length; i += KEYS_PER_MESSAGE) {
        const message: KeysMessage = { room_id: roomId, keys: keys.slice(i, i + KEYS_PER_MESSAGE) }
        await crypto
          .encryptToDeviceMessages(KEYS, [{ userId: sender, deviceId }], message)
          .then((encrypted) => client.queueToDevice(encrypted))
          .catch((error) => console.warn('chat: key answer failed', error))
      }
    }
  }

  async function answer() {
    if (answering) {
      return
    }
    answering = true
    try {
      await synced
      // the questions that waited on the chat server come together, and the chats are shown first
      await new Promise((resolve) => setTimeout(resolve, 1000))
      while (questions.length) {
        await answerAll(questions.splice(0))
      }
    } finally {
      answering = false
    }
  }

  // --- the browser that asked takes the key, and the message becomes readable ---

  async function accept(sender: string, { room_id: roomId, keys }: KeysMessage) {
    if (!roomId || !Array.isArray(keys)) {
      return
    }
    await synced
    if (
      (await membershipOf(client, roomId, me)) !== KnownMembership.Join ||
      !(await membershipOf(client, roomId, sender))
    ) {
      return
    }
    const wanted = keys.filter(
      (key) => key.room_id === roomId && remembered.has(key.session_id, roomId)
    )
    if (wanted.length) {
      await crypto.importRoomKeys(wanted)
      remembered.remove(wanted.map((key) => key.session_id))
    }
  }

  client.on(MatrixEventEvent.Decrypted, onDecrypted)
  client.on(
    ClientEvent.ReceivedToDeviceMessage,
    ({ message, encryptionInfo }: ReceivedToDeviceMessage) => {
      if (message.type === REQUEST) {
        questions.push({ sender: message.sender, request: message.content as KeyRequest })
        void answer().catch((error) => console.warn('chat: key answer failed', error))
      } else if (message.type === KEYS && encryptionInfo) {
        void accept(message.sender, message.content as KeysMessage).catch((error) =>
          console.warn('chat: key import failed', error)
        )
      }
    }
  )
}
