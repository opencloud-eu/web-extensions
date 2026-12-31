<template>
  <div class="ext:flex ext:flex-col ext:gap-3 ext:p-4">
    <oc-button
      appearance="filled"
      color-role="primary"
      :show-spinner="isStarting"
      :disabled="isStarting || !resource"
      @click="startAboutResource"
    >
      <oc-icon name="video-add" fill-type="line" size="small" />
      <span v-text="$gettext('Start a meeting about this')" />
    </oc-button>
    <oc-spinner v-if="isLoading" :aria-label="$gettext('Loading meetings')" />
    <p
      v-else-if="!meetings.length"
      class="ext:text-sm ext:text-role-on-surface-variant ext:m-0"
      v-text="$gettext('No meetings about this yet.')"
    />
    <ul v-else class="ext:list-none ext:p-0 ext:m-0 ext:flex ext:flex-col ext:gap-2">
      <li
        v-for="event in meetings"
        :key="event.id"
        class="ext:flex ext:items-center ext:gap-2 ext:p-2 ext:rounded-lg ext:bg-role-surface-container-low"
      >
        <oc-icon name="vidicon" fill-type="line" size="small" />
        <div class="ext:flex-1 ext:min-w-0">
          <div class="ext:truncate ext:text-sm" v-text="event.title" />
          <div
            class="ext:truncate ext:text-xs ext:text-role-on-surface-variant"
            v-text="formatRelativeDateFromISO(event.created_at, language)"
          />
        </div>
        <oc-button appearance="outline" size="small" @click="openMeeting(event)">
          <span
            v-text="activeCall?.roomId === event.room.id ? $gettext('Back') : $gettext('Join')"
          />
        </oc-button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { Resource } from '@opencloud-eu/web-client'
import { formatRelativeDateFromISO, useConfigStore } from '@opencloud-eu/web-pkg'
import { computed, ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useActiveCall } from '../composables/useActiveCall'
import { useOpenTalkApi } from '../composables/useOpenTalkApi'
import { isMeetingAbout, useStartMeeting } from '../composables/useStartMeeting'
import { OpenTalkEvent } from '../types'

const { panelContext } = defineProps<{ panelContext: { items?: Resource[] } }>()

const { current: language } = useGettext()
const configStore = useConfigStore()
const api = useOpenTalkApi()
const { activeCall } = useActiveCall()
const { isStarting, openMeeting, startMeetingAbout } = useStartMeeting()

const meetings = ref<OpenTalkEvent[]>([])
const isLoading = ref(false)
const resource = computed(() => panelContext.items?.[0])

async function loadMeetings() {
  const current = unref(resource)
  meetings.value = []
  if (!current) {
    return
  }
  isLoading.value = true
  try {
    const events = await api.listEvents()
    meetings.value = events
      .filter((event) => isMeetingAbout(event, current, configStore.serverUrl))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
  } catch (e) {
    console.error('OpenTalk: could not load meetings', e)
  } finally {
    isLoading.value = false
  }
}

function startAboutResource() {
  const current = unref(resource)
  if (current) {
    startMeetingAbout(current)
  }
}

watch(() => unref(resource)?.id, loadMeetings, { immediate: true })
</script>
