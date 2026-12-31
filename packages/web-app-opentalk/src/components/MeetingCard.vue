<template>
  <li
    class="ext:flex ext:flex-wrap ext:items-center ext:gap-3 ext:p-3 ext:rounded-lg ext:bg-role-surface-container-low ext:border"
    :class="isActive ? 'ext:border-role-primary' : 'ext:border-transparent'"
  >
    <div
      class="ext:flex ext:items-center ext:justify-center ext:size-10 ext:rounded-full ext:bg-role-primary-container ext:text-role-on-primary-container"
    >
      <oc-icon name="vidicon" fill-type="line" />
    </div>
    <div class="ext:flex-1 ext:min-w-48">
      <div class="ext:flex ext:items-center ext:gap-2">
        <span class="ext:font-semibold ext:truncate" v-text="event.title" />
        <oc-tag v-if="isActive" size="small" appearance="filled">
          {{ $gettext('In call') }}
        </oc-tag>
      </div>
      <div class="ext:text-sm ext:text-role-on-surface-variant ext:truncate" v-text="subtitle" />
    </div>
    <oc-button appearance="filled" color-role="primary" size="small" @click="emit('join', event)">
      <span v-text="isActive ? $gettext('Back to call') : $gettext('Join')" />
    </oc-button>
    <oc-button
      v-oc-tooltip="$gettext('Copy meeting link')"
      :aria-label="$gettext('Copy meeting link')"
      appearance="raw"
      size="small"
      @click="emit('copyLink', event)"
    >
      <oc-icon name="link" fill-type="line" />
    </oc-button>
    <oc-button
      v-if="event.can_edit"
      v-oc-tooltip="$gettext('Delete meeting')"
      :aria-label="$gettext('Delete meeting')"
      appearance="raw"
      size="small"
      @click="emit('delete', event)"
    >
      <oc-icon name="delete-bin" fill-type="line" />
    </oc-button>
  </li>
</template>

<script setup lang="ts">
import { formatDateFromISO, formatRelativeDateFromISO } from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { OpenTalkEvent } from '../types'

const { event, isActive = false } = defineProps<{ event: OpenTalkEvent; isActive?: boolean }>()
const emit = defineEmits<{
  join: [event: OpenTalkEvent]
  copyLink: [event: OpenTalkEvent]
  delete: [event: OpenTalkEvent]
}>()

const { $gettext, current: language } = useGettext()

const subtitle = computed(() => {
  const organizer = event.created_by?.display_name
  if (event.starts_at) {
    return $gettext('%{date} · by %{organizer}', {
      date: formatDateFromISO(event.starts_at.datetime, language),
      organizer
    })
  }
  return $gettext('Created %{date} by %{organizer}', {
    date: formatRelativeDateFromISO(event.created_at, language),
    organizer
  })
})
</script>
