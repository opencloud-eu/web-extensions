<template>
  <div
    class="ext:my-1 ext:flex ext:max-w-130 ext:items-center ext:gap-3 ext:rounded-xl ext:bg-role-surface-container ext:p-3"
    data-testid="chat-meeting"
  >
    <span
      class="ext:grid ext:size-10 ext:flex-none ext:place-items-center ext:rounded-full ext:bg-role-primary-container ext:text-role-on-primary-container"
    >
      <oc-icon name="video-chat" fill-type="line" />
    </span>
    <span class="ext:flex ext:min-w-0 ext:flex-1 ext:flex-col">
      <span class="ext:truncate ext:font-semibold" v-text="meeting.title" />
      <span class="ext:text-sm ext:text-role-on-surface-variant" v-text="$gettext('Meeting')" />
    </span>
    <oc-button
      v-if="isAvailable"
      appearance="filled"
      color-role="primary"
      size="small"
      @click="join(meeting)"
    >
      <span v-text="$gettext('Join')" />
    </oc-button>
  </div>
</template>

<script setup lang="ts">
import { useGettext } from 'vue3-gettext'
import { SharedMeeting } from '../chat/types'
import { useMeetings } from '../composables/useMeetings'

const { meeting } = defineProps<{ meeting: SharedMeeting }>()

const { $gettext } = useGettext()
const { isAvailable, join } = useMeetings()
</script>
