<template>
  <button
    type="button"
    class="ext:flex ext:w-full ext:cursor-pointer ext:items-center ext:gap-2.5 ext:rounded-xl ext:border ext:px-2 ext:py-1.5 ext:text-left"
    :class="
      active
        ? 'chat-row-active ext:border-role-outline-variant ext:bg-role-surface'
        : 'ext:border-transparent ext:hover:bg-role-surface-container-highest'
    "
    :aria-current="active ? 'page' : undefined"
    @click="emit('select', conversation.id)"
  >
    <chat-avatar
      v-if="conversation.kind === 'direct'"
      :user-id="conversation.peerId"
      :name="conversation.name"
      :presence="conversation.presence"
    />
    <chat-avatar v-else-if="conversation.kind === 'group'" icon="group" />
    <span
      v-else
      class="ext:grid ext:size-6 ext:flex-none ext:place-items-center ext:text-role-on-surface-variant"
    >
      <oc-icon name="hashtag" fill-type="none" size="small" />
    </span>
    <span class="ext:flex ext:min-w-0 ext:flex-1 ext:flex-col">
      <span
        class="ext:truncate"
        :class="{ 'ext:font-bold': isUnread }"
        v-text="conversation.name"
      />
      <span
        v-if="conversation.kind !== 'channel' && conversation.preview"
        class="ext:truncate ext:text-xs"
        :class="isUnread ? 'ext:text-role-on-surface' : 'ext:text-role-on-surface-variant'"
        v-text="conversation.preview"
      />
    </span>
    <span
      v-if="conversation.mentions"
      class="ext:grid ext:h-5 ext:min-w-5 ext:flex-none ext:place-items-center ext:rounded-full ext:bg-role-primary ext:px-1.5 ext:text-xs ext:font-bold ext:text-role-on-primary"
      :aria-label="$gettext('You were mentioned')"
      v-text="'@'"
    />
    <span
      v-if="conversation.unread"
      class="ext:grid ext:h-5 ext:min-w-5 ext:flex-none ext:place-items-center ext:rounded-full ext:bg-role-secondary ext:px-1.5 ext:text-xs ext:font-bold ext:text-role-on-secondary"
      :aria-label="
        $ngettext('%{n} unread message', '%{n} unread messages', conversation.unread, {
          n: String(conversation.unread)
        })
      "
      v-text="conversation.unread > 99 ? '99+' : conversation.unread"
    />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { Conversation } from '../chat/types'
import ChatAvatar from './ChatAvatar.vue'

const { conversation, active = false } = defineProps<{
  conversation: Conversation
  active?: boolean
}>()
const emit = defineEmits<{ (e: 'select', id: string): void }>()

const { $gettext, $ngettext } = useGettext()
const isUnread = computed(() => conversation.unread > 0)
</script>

<style scoped>
.chat-row-active {
  --chat-presence-ring: var(--oc-role-surface);
}
</style>
