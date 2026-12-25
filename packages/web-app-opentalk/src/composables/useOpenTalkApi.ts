import { useAuthStore } from '@opencloud-eu/web-pkg'
import { unref } from 'vue'
import {
  NewMeeting,
  OpenTalkAsset,
  OpenTalkEvent,
  OpenTalkSharedFolder,
  OpenTalkUserProfile,
  OpenTalkUserSearchResult
} from '../types'
import { useOpenTalkConfig } from './useOpenTalkConfig'

/** A request to the OpenTalk API that failed with an HTTP error. */
export class OpenTalkApiError extends Error {
  constructor(readonly status: number) {
    super(`OpenTalk API request failed with status ${status}`)
  }
}

type Params = Record<string, string | number | boolean>

/**
 * The OpenTalk controller API, on the controller's own domain. Requests carry the access token of
 * OpenCloud Web, which the controller accepts because both share the identity provider. They send
 * no other headers, so that the controller's CORS rules allow them; this is why they do not use the
 * HTTP client of OpenCloud Web.
 */
export function useOpenTalkApi() {
  const authStore = useAuthStore()
  const { apiUrl } = useOpenTalkConfig()

  async function send(
    method: string,
    path: string,
    { params, body }: { params?: Params; body?: unknown } = {}
  ) {
    const url = new URL(`${unref(apiUrl)}/v1/${path}`)
    for (const [key, value] of Object.entries(params ?? {})) {
      url.searchParams.set(key, String(value))
    }
    const headers: Record<string, string> = { Authorization: `Bearer ${authStore.accessToken}` }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    if (!response.ok) {
      throw new OpenTalkApiError(response.status)
    }
    return response
  }

  async function request<T>(
    method: string,
    path: string,
    options?: { params?: Params; body?: unknown }
  ): Promise<T> {
    const response = await send(method, path, options)
    const text = await response.text()
    return (text ? JSON.parse(text) : undefined) as T
  }

  function getMe() {
    return request<OpenTalkUserProfile>('GET', 'users/me')
  }

  async function listEvents() {
    const events = await request<OpenTalkEvent[]>('GET', 'events', {
      params: { per_page: 100, invitees_max: 5 }
    })
    // the list also holds exceptions of recurring events, they have no room
    return events.filter((event) => !!event.room)
  }

  /** The event, with up to `inviteesMax` of its invitees (guests invited by email included). */
  function getEvent(eventId: string, { inviteesMax = 0 }: { inviteesMax?: number } = {}) {
    return request<OpenTalkEvent>('GET', `events/${encodeURIComponent(eventId)}`, {
      params: { invitees_max: inviteesMax }
    })
  }

  /** The event a room belongs to, for rooms that are opened by link. */
  function getRoomEvent(roomId: string) {
    return request<Pick<OpenTalkEvent, 'id' | 'title' | 'is_adhoc'>>(
      'GET',
      `rooms/${encodeURIComponent(roomId)}/event`
    )
  }

  function createMeeting({ title, description, waitingRoom, sharedFolder }: NewMeeting) {
    return request<OpenTalkEvent>('POST', 'events', {
      body: {
        title,
        description: description ?? '',
        is_time_independent: true,
        is_adhoc: true,
        waiting_room: waitingRoom ?? false,
        has_shared_folder: sharedFolder ?? false
      }
    })
  }

  function updateEvent(
    eventId: string,
    changes: Partial<Pick<OpenTalkEvent, 'title' | 'description'>>
  ) {
    return request<OpenTalkEvent>('PATCH', `events/${encodeURIComponent(eventId)}`, {
      body: changes
    })
  }

  async function deleteEvent(eventId: string) {
    await send('DELETE', `events/${encodeURIComponent(eventId)}`)
  }

  function createSharedFolder(eventId: string) {
    return request<OpenTalkSharedFolder>(
      'PUT',
      `events/${encodeURIComponent(eventId)}/shared_folder`
    )
  }

  function findUsers(query: string) {
    return request<OpenTalkUserSearchResult[]>('GET', 'users/find', { params: { q: query } })
  }

  /**
   * Invites a user to an event. Users who have not used OpenTalk yet are invited by email; the
   * invitation becomes theirs when they first sign in.
   */
  async function invite(eventId: string, user: OpenTalkUserSearchResult) {
    const body =
      user.kind === 'registered' ? { invitee: user.id, role: 'user' } : { email: user.email }
    await send('POST', `events/${encodeURIComponent(eventId)}/invites`, { body })
  }

  /** Files the meeting produced, newest first. */
  async function listRoomAssets(roomId: string) {
    const assets = await request<OpenTalkAsset[]>(
      'GET',
      `rooms/${encodeURIComponent(roomId)}/assets`
    )
    return [...assets].sort((a, b) => b.created_at.localeCompare(a.created_at))
  }

  async function downloadRoomAsset(roomId: string, assetId: string) {
    const response = await send(
      'GET',
      `rooms/${encodeURIComponent(roomId)}/assets/${encodeURIComponent(assetId)}`
    )
    return response.arrayBuffer()
  }

  return {
    getMe,
    listEvents,
    getEvent,
    getRoomEvent,
    updateEvent,
    createMeeting,
    deleteEvent,
    createSharedFolder,
    findUsers,
    invite,
    listRoomAssets,
    downloadRoomAsset
  }
}
