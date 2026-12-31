<template>
  <div
    class="ext:flex ext:flex-wrap ext:items-center ext:gap-2 ext:px-4 ext:py-2 ext:bg-role-surface-container ext:border-b ext:border-role-outline-variant"
  >
    <oc-icon name="vidicon" fill-type="line" />
    <h1
      class="ext:flex-1 ext:min-w-0 ext:truncate ext:text-lg ext:font-semibold ext:m-0"
      v-text="title"
    />

    <template v-if="eventId">
      <oc-button id="opentalk-invite-toggle" appearance="outline" size="small">
        <oc-icon name="user-add" fill-type="line" size="small" />
        <span v-text="$gettext('Invite')" />
      </oc-button>
      <oc-drop
        drop-id="opentalk-invite-drop"
        toggle="#opentalk-invite-toggle"
        mode="click"
        padding-size="small"
        :is-menu="false"
        :title="$gettext('Invite people')"
      >
        <invite-panel :event-id="eventId" />
      </oc-drop>
      <meeting-folder-button :event-id="eventId" />
      <oc-button
        id="opentalk-documents-toggle"
        :appearance="documentsOpen ? 'filled' : 'outline'"
        size="small"
        :aria-pressed="documentsOpen"
        @click="emit('toggleDocuments')"
      >
        <oc-icon name="file-text" fill-type="line" size="small" />
        <span v-text="$gettext('Documents')" />
      </oc-button>
    </template>

    <oc-button
      v-oc-tooltip="$gettext('Copy meeting link')"
      :aria-label="$gettext('Copy meeting link')"
      appearance="raw"
      size="small"
      @click="copyLink"
    >
      <oc-icon name="link" fill-type="line" />
    </oc-button>
    <oc-button
      v-oc-tooltip="$gettext('Keep the meeting in a small window and go back')"
      :aria-label="$gettext('Keep the meeting in a small window and go back')"
      appearance="raw"
      size="small"
      @click="emit('popOut')"
    >
      <oc-icon name="picture-in-picture-2" fill-type="line" />
    </oc-button>
    <oc-button
      v-oc-tooltip="$gettext('Open in a new tab')"
      :aria-label="$gettext('Open in a new tab')"
      appearance="raw"
      size="small"
      @click="openInNewTab"
    >
      <oc-icon name="external-link" fill-type="line" />
    </oc-button>
    <oc-button appearance="filled" color-role="primary" size="small" @click="emit('leave')">
      <oc-icon name="logout-box-r" fill-type="line" size="small" />
      <span v-text="$gettext('Leave')" />
    </oc-button>
  </div>
</template>

<script setup lang="ts">
import { useMessages } from '@opencloud-eu/web-pkg'
import { useGettext } from 'vue3-gettext'
import { useOpenTalkConfig } from '../composables/useOpenTalkConfig'
import InvitePanel from './InvitePanel.vue'
import MeetingFolderButton from './MeetingFolderButton.vue'

const {
  roomId,
  eventId = undefined,
  documentsOpen = false
} = defineProps<{
  roomId: string
  eventId?: string
  title: string
  documentsOpen?: boolean
}>()
const emit = defineEmits<{ popOut: []; leave: []; toggleDocuments: [] }>()

const { $gettext } = useGettext()
const { showMessage, showErrorMessage } = useMessages()
const { roomUrl, userRoomUrl } = useOpenTalkConfig()

async function copyLink() {
  try {
    await navigator.clipboard.writeText(roomUrl(roomId))
    showMessage({ title: $gettext('Meeting link copied') })
  } catch (e) {
    showErrorMessage({ title: $gettext('Failed to copy the meeting link'), errors: [e as Error] })
  }
}

function openInNewTab() {
  window.open(userRoomUrl(roomId), '_blank', 'noopener')
  // the new tab takes over the call
  emit('leave')
}
</script>
