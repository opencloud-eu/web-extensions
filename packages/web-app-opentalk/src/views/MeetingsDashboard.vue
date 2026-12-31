<template>
  <div class="ext:size-full ext:overflow-y-auto">
    <div class="ext:max-w-4xl ext:mx-auto ext:p-6">
      <div class="ext:flex ext:flex-wrap ext:items-center ext:gap-3 ext:mb-6">
        <h1
          class="ext:flex-1 ext:text-2xl ext:font-semibold ext:m-0"
          v-text="$gettext('Meetings')"
        />
        <oc-button appearance="outline" size="small" @click="openScheduler">
          <oc-icon name="calendar-event" fill-type="line" size="small" />
          <span v-text="$gettext('Schedule a meeting')" />
        </oc-button>
      </div>

      <form
        class="ext:flex ext:flex-wrap ext:items-end ext:gap-3 ext:p-4 ext:mb-8 ext:rounded-xl ext:bg-role-surface-container"
        @submit.prevent="startNow"
      >
        <oc-text-input
          v-model="title"
          class="ext:flex-1 ext:min-w-60"
          :label="$gettext('Start a meeting now')"
          :placeholder="defaultTitle"
        />
        <oc-checkbox v-model="withFolder" :label="$gettext('With a shared folder')" />
        <oc-button
          submit="submit"
          appearance="filled"
          color-role="primary"
          :show-spinner="isStarting"
          :disabled="isStarting"
        >
          <oc-icon name="video-add" fill-type="line" size="small" />
          <span v-text="$gettext('Start meeting')" />
        </oc-button>
      </form>

      <h2 class="ext:text-lg ext:font-semibold ext:mb-3" v-text="$gettext('Your meetings')" />
      <oc-spinner v-if="isLoading" :aria-label="$gettext('Loading meetings')" />
      <p
        v-else-if="!events.length"
        class="ext:text-role-on-surface-variant"
        v-text="$gettext('No meetings yet. Start one above or from any file or folder.')"
      />
      <ul v-else class="ext:list-none ext:p-0 ext:m-0 ext:flex ext:flex-col ext:gap-2">
        <meeting-card
          v-for="event in events"
          :key="event.id"
          :event="event"
          :is-active="activeCall?.roomId === event.room.id"
          @join="openMeeting"
          @copy-link="copyLink"
          @delete="deleteMeeting"
        />
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useMessages, useModals, useUserStore } from '@opencloud-eu/web-pkg'
import { computed, onMounted, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import MeetingCard from '../components/MeetingCard.vue'
import { useActiveCall } from '../composables/useActiveCall'
import { useOpenTalkApi } from '../composables/useOpenTalkApi'
import { useOpenTalkConfig } from '../composables/useOpenTalkConfig'
import { useStartMeeting } from '../composables/useStartMeeting'
import { OpenTalkEvent } from '../types'

const { $gettext } = useGettext()
const { showMessage, showErrorMessage } = useMessages()
const { dispatchModal } = useModals()
const userStore = useUserStore()
const api = useOpenTalkApi()
const { dashboardUrl, roomUrl } = useOpenTalkConfig()
const { activeCall, leave } = useActiveCall()
const { isStarting, openMeeting, startMeeting } = useStartMeeting()

const events = ref<OpenTalkEvent[]>([])
const isLoading = ref(true)
const title = ref('')
const withFolder = ref(false)

const defaultTitle = computed(() =>
  $gettext("%{name}'s meeting", { name: userStore.user?.displayName ?? '' })
)

function sortKey(event: OpenTalkEvent) {
  return event.starts_at?.datetime ?? event.created_at
}

async function loadEvents() {
  isLoading.value = true
  try {
    const now = Date.now()
    events.value = (await api.listEvents())
      .filter((event) => !event.ends_at || Date.parse(event.ends_at.datetime) > now)
      .sort((a, b) => sortKey(b).localeCompare(sortKey(a)))
  } catch (e) {
    showErrorMessage({ title: $gettext('Failed to load meetings'), errors: [e as Error] })
  } finally {
    isLoading.value = false
  }
}

function startNow() {
  return startMeeting({
    title: unref(title).trim() || unref(defaultTitle),
    sharedFolder: unref(withFolder)
  })
}

function openScheduler() {
  window.open(dashboardUrl(), '_blank', 'noopener')
}

async function copyLink(event: OpenTalkEvent) {
  try {
    await navigator.clipboard.writeText(roomUrl(event.room.id))
    showMessage({ title: $gettext('Meeting link copied') })
  } catch (e) {
    showErrorMessage({ title: $gettext('Failed to copy the meeting link'), errors: [e as Error] })
  }
}

function deleteMeeting(event: OpenTalkEvent) {
  dispatchModal({
    title: $gettext('Delete meeting "%{title}"?', { title: event.title }),
    message: $gettext('Invited people can no longer join it.'),
    confirmText: $gettext('Delete'),
    onConfirm: () => removeMeeting(event)
  })
}

async function removeMeeting(event: OpenTalkEvent) {
  try {
    await api.deleteEvent(event.id)
    if (unref(activeCall)?.roomId === event.room.id) {
      leave()
    }
    events.value = unref(events).filter(({ id }) => id !== event.id)
    showMessage({ title: $gettext('Meeting "%{title}" deleted', { title: event.title }) })
  } catch (e) {
    showErrorMessage({ title: $gettext('Failed to delete the meeting'), errors: [e as Error] })
  }
}

onMounted(loadEvents)
</script>
