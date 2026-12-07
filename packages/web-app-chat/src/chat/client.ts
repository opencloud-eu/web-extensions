import type { MatrixClient } from 'matrix-js-sdk'
import type { CryptoBackend } from 'matrix-js-sdk/lib/common-crypto/CryptoBackend'
import { reactive } from 'vue'
import { BridgeAccess, callBridge, ChatSession } from './bridge'
import { decodeKey, hasKeys, refreshEncryption, setUpEncryption } from './encryption'

/**
 * - `starting`: signing in and loading the chats
 * - `ready`: the chats are loaded and stay up to date
 * - `elsewhere`: the chat runs in another tab of this browser
 * - `failed`: the chat server cannot be reached
 */
export type ChatStatus = 'idle' | 'starting' | 'ready' | 'elsewhere' | 'failed'

export const chatState = reactive({
  status: 'idle' as ChatStatus,
  userId: '',
  name: '',
  /** counts up whenever something in the chats changed */
  revision: 0
})

let client: MatrixClient | undefined
let run = 0
let releaseTab: (() => void) | undefined
let listeners: ((client: MatrixClient) => void)[] = []

/** The connection to the chat server while the status is `ready`. */
export function chatClient() {
  return client
}

/** Calls back with every new connection to the chat server, so that listeners can be attached. */
export function onChatClient(listener: (client: MatrixClient) => void) {
  listeners.push(listener)
  if (client) {
    listener(client)
  }
}

// Tabs of one browser share the store of the encryption keys, which only one of them may use at a
// time. So one tab runs the chat, and another one can take it over.
const tabs =
  typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('opencloud-chat')
tabs?.addEventListener('message', ({ data }) => {
  if (data?.type === 'takeover' && data.userId === chatState.userId && releaseTab) {
    stopChat('elsewhere')
  }
})

function claimTab(userId: string, wait: boolean) {
  return new Promise<(() => void) | undefined>((resolve) => {
    if (!navigator.locks) {
      resolve(() => undefined)
      return
    }
    void navigator.locks.request(
      `opencloud-chat:${userId}`,
      wait ? {} : { ifAvailable: true },
      (lock) => {
        if (!lock) {
          resolve(undefined)
          return
        }
        return new Promise<void>((release) => resolve(release))
      }
    )
  })
}

function deviceName() {
  const browser = /(Firefox|Edg|Chrome|Safari)\//.exec(navigator.userAgent)?.[1] ?? 'Browser'
  return `OpenCloud Web (${browser === 'Edg' ? 'Edge' : browser})`
}

async function signIn(session: ChatSession) {
  const deviceKey = `opencloud-chat:device:${session.userId}`
  const response = await fetch(new URL('_matrix/client/v3/login', session.homeserver), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'org.matrix.login.jwt',
      token: session.loginToken,
      // the same device every time, so that this browser keeps its keys
      device_id: localStorage.getItem(deviceKey) ?? undefined,
      initial_device_display_name: deviceName()
    })
  })
  if (!response.ok) {
    throw new Error(`Chat sign-in failed with status ${response.status}`)
  }
  const { access_token: accessToken, device_id: deviceId } = (await response.json()) as {
    access_token: string
    device_id: string
  }
  localStorage.setItem(deviceKey, deviceId)
  return { accessToken, deviceId }
}

/**
 * Signs the OpenCloud user in at the chat server and keeps the chats up to date, without asking
 * the user anything.
 *
 * @param takeOver stop the chat in the other tab of this browser that runs it
 */
export async function startChat(access: BridgeAccess, takeOver = false) {
  if (chatState.status === 'starting' || chatState.status === 'ready') {
    return
  }
  const current = ++run
  chatState.status = 'starting'
  try {
    // loaded while the chat bridge answers: the chat library is large
    const library = import('matrix-js-sdk')
    // a failure is reported below, where the library is needed
    library.catch(() => {})
    const session = await callBridge<ChatSession>(access, 'session')
    chatState.userId = session.userId
    chatState.name = session.name

    if (takeOver) {
      tabs?.postMessage({ type: 'takeover', userId: session.userId })
    }
    const release = await claimTab(session.userId, takeOver)
    if (!release) {
      chatState.status = 'elsewhere'
      return
    }
    if (current !== run) {
      release()
      return
    }
    releaseTab = release

    const sdk = await library
    const key = decodeKey(session.recoveryKey)
    const { accessToken, deviceId } = await signIn(session)
    const matrix = sdk.createClient({
      baseUrl: session.homeserver,
      userId: session.userId,
      accessToken,
      deviceId,
      timelineSupport: true,
      cryptoCallbacks: {
        getSecretStorageKey: ({ keys }) => {
          const keyId = Object.keys(keys)[0]
          return Promise.resolve(keyId ? [keyId, key] : null)
        }
      }
    })
    await matrix.initRustCrypto({ cryptoDatabasePrefix: `opencloud-chat:${session.userId}` })
    const crypto = matrix.getCrypto() as CryptoBackend | undefined
    const allowNewKeys = () => callBridge<{ password?: string }>(access, 'reset-keys')
    // A browser that was set up before can read the chats at once. A new one has to get the keys
    // of the account first, or it would show the older messages as "cannot be shown yet".
    const known = await hasKeys(matrix)
    if (!known) {
      // A new browser has to ask the chat server for the keys of its user. The encryption library
      // sends such questions after a sync, which comes later, and until then every step of the
      // setup would wait a second for the answer. So it is told to send them now.
      crypto?.onSyncCompleted({})
      await setUpEncryption(matrix, key, allowNewKeys)
    }
    // The chat server tells about new browsers of other people only since the last sync, and this
    // app starts without one each time. So the browsers of everybody known are looked up again:
    // one that somebody started while this browser was closed gets the keys of new messages too.
    // Only now, right before the sync that sends the question: while it is open, every look at the
    // keys of the user waits a second for the answer, and the steps above look several times.
    await crypto?.markAllTrackedUsersAsDirty()

    const synced = new Promise<void>((resolve, reject) => {
      matrix.on(sdk.ClientEvent.Sync, (state) => {
        if (state === sdk.SyncState.Prepared) {
          resolve()
        } else if (state === sdk.SyncState.Error && chatState.status === 'starting') {
          reject(new Error('The first sync with the chat server failed'))
        }
      })
    })
    matrix.on(sdk.HttpApiEvent.SessionLoggedOut, () => {
      // signed out on the server, for example by the takeover of another tab: sign in again
      stopChat('idle')
      void startChat(access)
    })
    if (current !== run) {
      matrix.stopClient()
      return
    }
    const { shareKeysOnRequest } = await import('./history')
    shareKeysOnRequest(matrix)
    client = matrix
    listeners.forEach((listener) => listener(matrix))
    await matrix.startClient({ lazyLoadMembers: true, initialSyncLimit: 30 })
    if (known) {
      // The rest of the setup takes a dozen requests and changes nothing in what this browser can
      // read, so it runs next to the first sync and the chats do not wait for it.
      refreshEncryption(matrix, key, allowNewKeys).catch((error) =>
        console.error('chat: encryption', error)
      )
    }
    await synced
    if (current === run) {
      chatState.status = 'ready'
      chatState.revision++
    }
  } catch (error) {
    console.error('chat:', error)
    if (current === run) {
      stopChat('failed')
    }
  }
}

/** Ends the connection to the chat server. The keys of this browser stay for the next time. */
export function stopChat(status: ChatStatus = 'idle') {
  run++
  client?.stopClient()
  client?.removeAllListeners()
  client = undefined
  releaseTab?.()
  releaseTab = undefined
  chatState.status = status
}

/** For tests. */
export function resetChatListeners() {
  listeners = []
}
