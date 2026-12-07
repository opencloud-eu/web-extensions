import { useAuthStore, useConfigStore, useRouter } from '@opencloud-eu/web-pkg'
import { ref } from 'vue'
import { SharedMeeting } from '../chat/types'

// the page of a meeting in the Meetings app (web-app-opentalk)
const meetingRouteName = 'opentalk-room'

/**
 * Meetings from a chat. They are started and shown by the Meetings app of OpenCloud Web; without
 * that app, chats offer no meetings.
 */
export function useMeetings() {
  const router = useRouter()
  const authStore = useAuthStore()
  const configStore = useConfigStore()
  const isStarting = ref(false)

  const isAvailable = router.hasRoute(meetingRouteName)

  // the OpenTalk API next to OpenCloud, where the Meetings app expects it too
  function apiUrl() {
    const url = new URL(configStore.serverUrl)
    const labels = url.hostname.split('.')
    url.hostname =
      labels.length > 2
        ? ['talk-controller', ...labels.slice(1)].join('.')
        : `talk-controller.${url.hostname}`
    return url.origin
  }

  async function start(title: string): Promise<SharedMeeting> {
    isStarting.value = true
    try {
      const response = await fetch(`${apiUrl()}/v1/events`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authStore.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title,
          description: '',
          is_time_independent: true,
          is_adhoc: true,
          waiting_room: false,
          // The people of the chat join with the link, without an invitation. OpenTalk treats them
          // like guests, who would otherwise have to ask whoever started the meeting to let them in.
          guest_access: 'direct_access',
          has_shared_folder: false
        })
      })
      if (!response.ok) {
        throw new Error(`Starting the meeting failed with status ${response.status}`)
      }
      const event = (await response.json()) as { title: string; room: { id: string } }
      return { title: event.title, roomId: event.room.id }
    } finally {
      isStarting.value = false
    }
  }

  function join(meeting: SharedMeeting) {
    return router.push({ name: meetingRouteName, params: { roomId: meeting.roomId } })
  }

  /** The address of a meeting, for people who read the chat in another app. */
  function link(meeting: SharedMeeting) {
    const { href } = router.resolve({ name: meetingRouteName, params: { roomId: meeting.roomId } })
    return new URL(href, window.location.origin).toString()
  }

  return { isAvailable, isStarting, start, join, link }
}
