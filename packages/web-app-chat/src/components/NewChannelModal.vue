<template>
  <oc-modal
    :title="$gettext('New channel in %{team}', { team: team.name })"
    :button-confirm-text="$gettext('Add channel')"
    :button-confirm-disabled="!cleanName || isAdding"
    :is-loading="isAdding"
    focus-trap-initial="#chat-channel-name"
    @cancel="emit('close')"
    @confirm="add"
  >
    <template #content>
      <oc-text-input
        id="chat-channel-name"
        v-model="name"
        :label="$gettext('Name of the channel')"
        :description-message="$gettext('Everybody in the team can read and write in it.')"
        :error-message="problem"
        :fix-message-line="true"
        maxlength="50"
        autocomplete="off"
        @keydown.enter.prevent="add"
      />
    </template>
  </oc-modal>
</template>

<script setup lang="ts">
import { useMessages } from '@opencloud-eu/web-pkg'
import { computed, ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { ChatBridgeError } from '../chat/bridge'
import { addChannel } from '../chat/teams'
import { Team } from '../chat/types'
import { useChatAccess } from '../composables/useChatAccess'

const { team } = defineProps<{ team: Team }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'added', conversationId: string): void
}>()

const { $gettext } = useGettext()
const access = useChatAccess()
const { showErrorMessage } = useMessages()

const name = ref('')
const problem = ref('')
const isAdding = ref(false)
const cleanName = computed(() => unref(name).trim().replace(/\s+/g, ' '))

watch(name, () => (problem.value = ''))

async function add() {
  if (!unref(cleanName) || unref(isAdding)) {
    return
  }
  isAdding.value = true
  try {
    emit('added', await addChannel(access, team.spaceId, unref(cleanName)))
  } catch (error) {
    const status = error instanceof ChatBridgeError ? error.status : 0
    if (status === 409) {
      problem.value = $gettext('The team already has a channel with this name.')
    } else if (status === 403) {
      problem.value = $gettext('Only people who can edit the Space can add channels.')
    } else {
      console.error(error)
      showErrorMessage({ title: $gettext('Failed to add the channel'), errors: [error as Error] })
    }
  } finally {
    isAdding.value = false
  }
}
</script>
