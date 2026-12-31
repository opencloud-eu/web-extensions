import { Resource } from '@opencloud-eu/web-client'
import { useConfigStore, useMessages, useRouter } from '@opencloud-eu/web-pkg'
import { ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { NewMeeting, OpenTalkEvent } from '../types'
import { useActiveCall } from './useActiveCall'
import { useOpenTalkApi } from './useOpenTalkApi'
import { useOpenTalkConfig } from './useOpenTalkConfig'

export const roomRouteName = 'opentalk-room'
export const dashboardRouteName = 'opentalk-dashboard'

/** The link to a file, folder or space that meetings about it carry in their description. */
export function resourceLink(resource: Resource, serverUrl: string) {
  if (resource.privateLink) {
    return resource.privateLink
  }
  return new URL(`f/${encodeURIComponent(resource.fileId || resource.id)}`, serverUrl).toString()
}

/** Whether a meeting was started for the given file, folder or space. */
export function isMeetingAbout(event: OpenTalkEvent, resource: Resource, serverUrl: string) {
  const id = resource.fileId || resource.id
  const description = event.description ?? ''
  return (
    description.includes(resourceLink(resource, serverUrl)) ||
    description.includes(`/f/${id}`) ||
    description.includes(`/f/${encodeURIComponent(id)}`)
  )
}

export function useStartMeeting() {
  const api = useOpenTalkApi()
  const router = useRouter()
  const configStore = useConfigStore()
  const { showErrorMessage } = useMessages()
  const { $gettext } = useGettext()
  const { join } = useActiveCall()
  const { config } = useOpenTalkConfig()
  const isStarting = ref(false)

  async function openMeeting(event: Pick<OpenTalkEvent, 'id' | 'title' | 'room'>) {
    join({ roomId: event.room.id, eventId: event.id, title: event.title })
    await router.push({ name: roomRouteName, params: { roomId: event.room.id } })
  }

  async function startMeeting(meeting: NewMeeting) {
    isStarting.value = true
    try {
      const event = await api.createMeeting(meeting)
      await openMeeting(event)
      return event
    } catch (e) {
      console.error(e)
      showErrorMessage({ title: $gettext('Failed to start the meeting'), errors: [e as Error] })
    } finally {
      isStarting.value = false
    }
  }

  function startMeetingAbout(resource: Resource) {
    const name = resource.name || $gettext('Space')
    return startMeeting({
      title: name,
      description: [
        $gettext('Meeting about %{name}', { name }),
        resourceLink(resource, configStore.serverUrl)
      ].join('\n'),
      sharedFolder: unref(config).sharedFolderForResources
    })
  }

  return { isStarting, openMeeting, startMeeting, startMeetingAbout }
}
