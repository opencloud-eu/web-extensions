<template>
  <p
    v-if="message.type === 'notice'"
    class="ext:my-1.5 ext:mr-5 ext:ml-17 ext:text-sm ext:text-role-on-surface-variant"
    v-text="message.text"
  />
  <div
    v-else
    class="chat-message ext:relative ext:flex ext:gap-3 ext:px-5 ext:pb-0.5"
    :class="[
      continued ? 'ext:pt-px' : 'ext:pt-1.5',
      message.mentionsMe ? 'chat-message-mention' : 'ext:hover:bg-role-surface-container-low'
    ]"
    :data-message-id="message.id"
    data-testid="chat-message"
  >
    <div class="ext:flex ext:w-9 ext:flex-none ext:justify-center">
      <chat-avatar
        v-if="!continued"
        :user-id="message.senderId"
        :name="message.senderName"
        :size="36"
      />
      <span
        v-else
        class="chat-message-hover ext:pt-1 ext:text-[11px] ext:text-role-on-surface-variant"
        v-text="time"
      />
    </div>
    <div class="ext:min-w-0 ext:flex-1">
      <div v-if="!continued" class="ext:flex ext:items-baseline ext:gap-2">
        <span class="ext:font-semibold" v-text="message.senderName" />
        <span
          v-if="message.mine"
          class="ext:text-role-on-surface-variant"
          v-text="$gettext('(you)')"
        />
        <span class="ext:text-xs ext:text-role-on-surface-variant" v-text="time" />
      </div>
      <button
        v-if="message.reply"
        type="button"
        class="ext:my-0.5 ext:flex ext:max-w-[76ch] ext:cursor-pointer ext:items-baseline ext:gap-2 ext:rounded-lg ext:bg-role-surface-container-high ext:px-2.5 ext:py-1 ext:text-left ext:text-sm ext:text-role-on-surface-variant"
        @click="emit('showMessage', message.reply.id)"
      >
        <span
          class="ext:flex-none ext:font-semibold ext:text-role-on-surface"
          v-text="message.reply.senderName"
        />
        <span class="ext:truncate" v-text="message.reply.text" />
      </button>

      <p
        v-if="message.state === 'locked'"
        class="ext:m-0 ext:flex ext:items-center ext:gap-1.5 ext:text-sm ext:text-role-on-surface-variant"
      >
        <oc-icon name="lock" fill-type="line" size="small" />
        <span v-text="$gettext('This message cannot be shown yet.')" />
      </p>
      <meeting-card v-else-if="message.meeting" :meeting="message.meeting" />
      <p
        v-else-if="!message.files.length"
        class="ext:m-0 ext:max-w-[76ch] ext:break-words ext:whitespace-pre-wrap"
      >
        <template v-for="(part, index) in parts" :key="index">
          <a
            v-if="part.type === 'link'"
            :href="part.value"
            target="_blank"
            rel="noopener noreferrer"
            class="ext:underline"
            v-text="part.value"
          />
          <span
            v-else-if="part.type === 'mention'"
            class="ext:inline-block ext:rounded-md ext:px-1 ext:font-semibold"
            :class="
              message.mentionsMe
                ? 'ext:bg-role-primary ext:text-role-on-primary'
                : 'ext:bg-role-tertiary-container ext:text-role-on-tertiary-container'
            "
            v-text="part.value"
          />
          <template v-else>{{ part.value }}</template>
        </template>
        <span
          v-if="message.edited"
          class="ext:ml-1 ext:text-xs ext:text-role-on-surface-variant"
          v-text="$gettext('(edited)')"
        />
      </p>
      <ul
        v-if="message.files.length"
        class="ext:my-1.5 ext:flex ext:list-none ext:flex-col ext:gap-1.5 ext:p-0"
      >
        <li v-for="file in message.files" :key="file.url">
          <a
            :href="file.url"
            class="ext:flex ext:max-w-115 ext:items-center ext:gap-3 ext:rounded-xl ext:border ext:border-role-outline-variant ext:bg-role-surface ext:px-3 ext:py-2.5 ext:no-underline ext:hover:bg-role-surface-container-high"
          >
            <span
              class="ext:grid ext:size-9 ext:flex-none ext:place-items-center ext:rounded-lg ext:bg-role-surface-container-high"
            >
              <oc-icon :name="file.isFolder ? 'folder' : 'file'" fill-type="line" />
            </span>
            <span
              class="ext:truncate ext:font-semibold ext:text-role-on-surface"
              v-text="file.name"
            />
          </a>
        </li>
      </ul>

      <p
        v-if="message.state === 'failed'"
        class="ext:m-0 ext:flex ext:items-center ext:gap-2 ext:text-sm ext:text-role-error"
      >
        <span v-text="$gettext('Not sent.')" />
        <button
          type="button"
          class="ext:cursor-pointer ext:underline"
          @click="emit('resend', message.id)"
          v-text="$gettext('Try again')"
        />
      </p>

      <div
        v-if="message.reactions.length"
        class="ext:mt-1 ext:mb-0.5 ext:flex ext:flex-wrap ext:gap-1"
      >
        <button
          v-for="reaction in message.reactions"
          :key="reaction.key"
          type="button"
          class="ext:inline-flex ext:h-6.5 ext:cursor-pointer ext:items-center ext:gap-1.5 ext:rounded-full ext:border ext:px-2 ext:text-sm"
          :class="
            reaction.mine
              ? 'ext:border-transparent ext:bg-role-secondary-container ext:text-role-on-secondary-container'
              : 'ext:border-role-outline-variant ext:bg-role-surface'
          "
          :aria-pressed="reaction.mine"
          @click="emit('react', message.id, reaction.key)"
        >
          <span v-text="reaction.key" />
          <span class="ext:text-xs ext:font-semibold" v-text="reaction.count" />
        </button>
      </div>
    </div>

    <div
      v-if="message.state === 'sent'"
      class="chat-message-actions ext:absolute ext:-top-3.5 ext:right-4 ext:z-10 ext:rounded-lg ext:border ext:border-role-outline-variant ext:bg-role-surface ext:p-0.5 ext:shadow-md"
    >
      <button
        v-for="emoji in quickReactions"
        :key="emoji"
        type="button"
        class="ext:grid ext:size-7.5 ext:cursor-pointer ext:place-items-center ext:rounded-md ext:text-base ext:hover:bg-role-surface-container-highest"
        :aria-label="$gettext('React with %{emoji}', { emoji })"
        @click="emit('react', message.id, emoji)"
        v-text="emoji"
      />
      <button
        type="button"
        class="ext:grid ext:size-7.5 ext:cursor-pointer ext:place-items-center ext:rounded-md ext:text-role-on-surface-variant ext:hover:bg-role-surface-container-highest"
        :aria-label="$gettext('Reply')"
        @click="emit('reply', message)"
      >
        <oc-icon name="reply" fill-type="line" size="small" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { splitText } from '../chat/text'
import { ChatMessage } from '../chat/types'
import ChatAvatar from './ChatAvatar.vue'
import MeetingCard from './MeetingCard.vue'

const { message, continued = false } = defineProps<{
  message: ChatMessage
  /** follows a message of the same person closely, so name and picture are left out */
  continued?: boolean
}>()
const emit = defineEmits<{
  (e: 'reply', message: ChatMessage): void
  (e: 'react', messageId: string, key: string): void
  (e: 'resend', messageId: string): void
  (e: 'showMessage', messageId: string): void
}>()

const { $gettext, current } = useGettext()
const quickReactions = ['👍', '❤️', '😄', '🎉']

const time = computed(() =>
  new Intl.DateTimeFormat(current, { hour: '2-digit', minute: '2-digit' }).format(message.time)
)
const parts = computed(() => splitText(message.text, message.mentioned))
</script>

<style scoped>
.chat-message {
  --chat-presence-ring: var(--oc-role-surface);
}
/* shown while the pointer or the keyboard focus is on the message */
.chat-message-actions {
  display: none;
}
.chat-message:hover .chat-message-actions,
.chat-message:focus-within .chat-message-actions {
  display: flex;
}
.chat-message-hover {
  opacity: 0;
}
.chat-message:hover .chat-message-hover {
  opacity: 1;
}
.chat-message-mention {
  background: color-mix(in srgb, var(--oc-role-primary) 22%, var(--oc-role-surface));
}
</style>
