<template>
  <span
    class="ext:relative ext:inline-flex ext:flex-none"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <span
      v-if="icon"
      class="ext:grid ext:size-full ext:place-items-center ext:rounded-full ext:bg-role-tertiary-container ext:text-role-on-tertiary-container"
    >
      <oc-icon :name="icon" :fill-type="icon === 'hashtag' ? 'none' : 'line'" size="small" />
    </span>
    <user-avatar v-else :user-id="openCloudId" :user-name="name" :width="size" />
    <span
      v-if="presence"
      class="chat-presence ext:absolute ext:-right-0.5 ext:-bottom-0.5 ext:size-3 ext:rounded-full ext:border-2"
      :class="`chat-presence-${presence}`"
      :title="label"
    />
    <span v-if="presence" class="ext:sr-only" v-text="label" />
  </span>
</template>

<script setup lang="ts">
import { UserAvatar } from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { openCloudUserId } from '../chat/model'
import { Presence } from '../chat/types'

const {
  userId = '',
  name = '',
  size = 32,
  presence = undefined,
  icon = ''
} = defineProps<{
  /** the id of a person on the chat server; their OpenCloud picture is shown */
  userId?: string
  name?: string
  size?: number
  presence?: Presence
  /** an icon instead of a person, for groups and channels */
  icon?: string
}>()

const { $gettext } = useGettext()
const openCloudId = computed(() => (userId ? openCloudUserId(userId) : ''))
const label = computed(() => {
  if (presence === 'online') {
    return $gettext('Available')
  }
  return presence === 'away' ? $gettext('Away') : $gettext('Offline')
})
</script>

<style scoped>
/* the ring around the dot takes the color of what is behind the avatar */
.chat-presence {
  border-color: var(--chat-presence-ring, var(--oc-role-surface-container));
}
.chat-presence-online {
  background: #2e9e55;
}
.chat-presence-away {
  background: #c77700;
}
.chat-presence-offline {
  background: var(--chat-presence-ring, var(--oc-role-surface-container));
  box-shadow: inset 0 0 0 2px var(--oc-role-outline);
}
</style>
