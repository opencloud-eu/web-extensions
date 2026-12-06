/** What the chat bridge answers when it signs the OpenCloud user in at the chat server. */
export interface ChatSession {
  homeserver: string
  userId: string
  name: string
  /** signs in at the chat server, valid for two minutes */
  loginToken: string
  /** the key of the user's encrypted chats, base64 */
  recoveryKey: string
}

/** A chat account of an OpenCloud user. */
export interface ChatUser {
  /** the id of the user in OpenCloud */
  id: string
  name: string
  /** the id of the user on the chat server */
  userId: string
}

export class ChatBridgeError extends Error {
  constructor(readonly status: number) {
    super(`Chat bridge request failed with status ${status}`)
  }
}

export interface BridgeAccess {
  /** the address of the chat, see config.ts */
  chatUrl: string
  accessToken: () => string
}

/**
 * The chat bridge, which runs under the address of the chat. It accepts the access token of
 * OpenCloud Web.
 */
export async function callBridge<T>(
  { chatUrl, accessToken }: BridgeAccess,
  path: string,
  body?: unknown
) {
  const headers: Record<string, string> = { Authorization: `Bearer ${accessToken()}` }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  const response = await fetch(`${chatUrl}/_chat/${path}`, {
    method: 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  if (!response.ok) {
    throw new ChatBridgeError(response.status)
  }
  return (await response.json()) as T
}
