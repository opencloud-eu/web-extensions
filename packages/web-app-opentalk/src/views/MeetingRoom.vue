<template>
  <div class="ext:flex ext:flex-col ext:size-full ext:min-h-0">
    <room-toolbar
      :room-id="roomId"
      :event-id="activeCall?.eventId"
      :title="activeCall?.title ?? ''"
      :documents-open="showDocuments"
      @toggle-documents="showDocuments = !showDocuments"
      @pop-out="popOut"
      @leave="leaveMeeting"
    />
    <div class="ext:flex ext:flex-1 ext:min-h-0">
      <div ref="dockElement" class="ext:flex-1 ext:min-w-0 ext:bg-black" />
      <documents-pane
        v-if="showDocuments && activeCall?.eventId"
        :event-id="activeCall.eventId"
        :title="activeCall.title"
        class="ext:basis-3/5 ext:shrink-0 ext:border-l ext:border-role-outline-variant"
        @close="showDocuments = false"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from '@opencloud-eu/web-pkg'
import { onBeforeUnmount, onMounted, ref, unref, useTemplateRef, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import DocumentsPane from '../components/DocumentsPane.vue'
import RoomToolbar from '../components/RoomToolbar.vue'
import { useActiveCall } from '../composables/useActiveCall'
import { linkedResourceIds } from '../composables/useMeetingDocuments'
import { useOpenTalkApi } from '../composables/useOpenTalkApi'
import { dashboardRouteName } from '../composables/useStartMeeting'

const { roomId } = defineProps<{ roomId: string }>()

const router = useRouter()
const { $gettext } = useGettext()
const api = useOpenTalkApi()
const { activeCall, join, leave, dock, undock } = useActiveCall()
const dockElement = useTemplateRef<HTMLElement>('dockElement')
const showDocuments = ref(false)
let resizeObserver: ResizeObserver | undefined

async function joinRoom() {
  if (unref(activeCall)?.roomId === roomId) {
    return
  }
  // opened by link: the title comes from the event of the room
  join({ roomId, title: $gettext('Meeting') })
  try {
    const event = await api.getRoomEvent(roomId)
    if (unref(activeCall)?.roomId === roomId) {
      join({ roomId, eventId: event.id, title: event.title })
    }
  } catch (e) {
    console.warn('OpenTalk: no event found for room', roomId, e)
  }
}

function updateDock() {
  const element = unref(dockElement)
  if (!element) {
    return
  }
  const { top, left, width, height } = element.getBoundingClientRect()
  dock({ top, left, width, height })
}

function popOut() {
  if (window.history.length > 1) {
    router.back()
    return
  }
  router.push('/')
}

function leaveMeeting() {
  leave()
  router.push({ name: dashboardRouteName })
}

// meetings about a file or folder show their documents next to the call right away
watch(
  () => unref(activeCall)?.eventId,
  async (eventId) => {
    if (!eventId) {
      return
    }
    try {
      const { description } = await api.getEvent(eventId)
      if (linkedResourceIds(description).length && unref(activeCall)?.eventId === eventId) {
        showDocuments.value = true
      }
    } catch (e) {
      console.warn('OpenTalk: could not load the event of the room', e)
    }
  },
  { immediate: true }
)

watch(() => roomId, joinRoom)

onMounted(() => {
  joinRoom()
  updateDock()
  resizeObserver = new ResizeObserver(updateDock)
  resizeObserver.observe(unref(dockElement)!)
  window.addEventListener('resize', updateDock)
  window.addEventListener('scroll', updateDock, true)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', updateDock)
  window.removeEventListener('scroll', updateDock, true)
  undock()
})
</script>
