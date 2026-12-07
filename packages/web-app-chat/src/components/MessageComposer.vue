<template>
  <div class="ext:px-4 ext:pt-1 ext:pb-3.5">
    <p
      class="ext:m-0 ext:h-5 ext:px-1 ext:text-xs ext:text-role-on-surface-variant"
      aria-live="polite"
      v-text="typingText"
    />
    <div
      v-if="replyTo"
      class="ext:mb-2 ext:flex ext:items-center ext:gap-2 ext:rounded-lg ext:bg-role-surface-container-high ext:py-1 ext:pr-1 ext:pl-3 ext:text-sm ext:text-role-on-surface-variant"
    >
      <oc-icon name="reply" fill-type="line" size="small" />
      <span class="ext:min-w-0 ext:flex-1 ext:truncate">
        <span class="ext:font-semibold ext:text-role-on-surface" v-text="replyTo.senderName" />
        {{ replyTo.text }}
      </span>
      <oc-button
        appearance="raw"
        :aria-label="$gettext('Cancel reply')"
        class="ext:p-1"
        @click="emit('cancelReply')"
      >
        <oc-icon name="close" fill-type="line" size="small" />
      </oc-button>
    </div>
    <div
      class="chat-composer ext:overflow-hidden ext:rounded-xl ext:border ext:border-role-outline ext:bg-role-surface"
    >
      <label class="ext:sr-only" for="chat-input" v-text="$gettext('Message')" />
      <textarea
        id="chat-input"
        ref="input"
        v-model="text"
        rows="1"
        class="ext:block ext:max-h-40 ext:min-h-11 ext:w-full ext:resize-none ext:border-0 ext:bg-transparent ext:px-3.5 ext:pt-3 ext:pb-1 ext:outline-0"
        :placeholder="placeholder"
        data-testid="chat-input"
        @input="onInput"
        @keydown.enter.exact.prevent="send"
        @keydown.esc="emit('cancelReply')"
      />
      <div class="ext:flex ext:items-center ext:gap-0.5 ext:px-1.5 ext:pb-1.5">
        <oc-button
          v-if="canStartMeeting"
          appearance="raw"
          class="ext:p-2"
          :aria-label="$gettext('Start a meeting')"
          :disabled="isStartingMeeting"
          data-testid="chat-start-meeting"
          @click="emit('startMeeting')"
        >
          <oc-icon name="video-add" fill-type="line" size="small" />
        </oc-button>
        <div class="ext:relative">
          <oc-button
            appearance="raw"
            class="ext:p-2"
            :aria-label="$gettext('Add an emoji')"
            :aria-expanded="showEmoji"
            @click="showEmoji = !showEmoji"
          >
            <oc-icon name="emotion" fill-type="line" size="small" />
          </oc-button>
          <div
            v-if="showEmoji"
            class="ext:absolute ext:bottom-10 ext:left-0 ext:z-20 ext:grid ext:grid-cols-6 ext:gap-0.5 ext:rounded-xl ext:border ext:border-role-outline-variant ext:bg-role-surface ext:p-1 ext:shadow-lg"
          >
            <button
              v-for="emoji in emojis"
              :key="emoji"
              type="button"
              class="ext:size-9 ext:cursor-pointer ext:rounded-lg ext:text-xl ext:hover:bg-role-surface-container-high"
              @click="insert(emoji)"
              v-text="emoji"
            />
          </div>
        </div>
        <span class="ext:flex-1" />
        <span
          class="ext:mr-2 ext:text-xs ext:text-role-on-surface-variant ext:max-lg:hidden"
          v-text="$gettext('Enter to send, Shift + Enter for a new line')"
        />
        <button
          type="button"
          class="ext:grid ext:size-9 ext:cursor-pointer ext:place-items-center ext:rounded-full ext:bg-role-primary ext:text-role-on-primary ext:disabled:cursor-default ext:disabled:opacity-40"
          :aria-label="$gettext('Send')"
          :disabled="!text.trim()"
          data-testid="chat-send"
          @click="send"
        >
          <oc-icon name="send-plane-2" fill-type="line" size="small" />
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { ChatMessage } from '../chat/types'

const {
  placeholder = '',
  typing = [],
  replyTo = undefined,
  canStartMeeting = false,
  isStartingMeeting = false,
  conversationId = ''
} = defineProps<{
  placeholder?: string
  /** the names of the people who are writing */
  typing?: string[]
  replyTo?: ChatMessage
  canStartMeeting?: boolean
  isStartingMeeting?: boolean
  /** what is written is kept per chat */
  conversationId?: string
}>()
const emit = defineEmits<{
  (e: 'send', text: string): void
  (e: 'typing'): void
  (e: 'cancelReply'): void
  (e: 'startMeeting'): void
}>()

const { $gettext, $ngettext } = useGettext()
const input = useTemplateRef<HTMLTextAreaElement>('input')
const text = ref('')
const showEmoji = ref(false)
const drafts = new Map<string, string>()
const emojis = ['👍', '❤️', '😄', '🎉', '🙏', '👀', '✅', '🚀', '😅', '🤔', '👏', '🙌']

const typingText = computed(() => {
  if (!typing.length) {
    return ''
  }
  return $ngettext('%{names} is writing…', '%{names} are writing…', typing.length, {
    names: typing.join(', ')
  })
})

function resize() {
  const element = input.value
  if (element) {
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }
}

function onInput() {
  resize()
  if (text.value.trim()) {
    emit('typing')
  }
}

function send() {
  if (!text.value.trim()) {
    return
  }
  emit('send', text.value)
  text.value = ''
  showEmoji.value = false
  void nextTick(resize)
}

function insert(emoji: string) {
  const element = input.value
  const at = element?.selectionStart ?? text.value.length
  text.value = text.value.slice(0, at) + emoji + text.value.slice(element?.selectionEnd ?? at)
  showEmoji.value = false
  void nextTick(() => {
    element?.focus()
    element?.setSelectionRange(at + emoji.length, at + emoji.length)
    resize()
  })
}

watch(
  () => conversationId,
  (id, before) => {
    if (before) {
      drafts.set(before, text.value)
    }
    text.value = drafts.get(id) ?? ''
    void nextTick(() => {
      resize()
      input.value?.focus()
    })
  },
  { immediate: true }
)
watch(
  () => replyTo,
  (message) => message && input.value?.focus()
)
</script>

<style scoped>
.chat-composer:focus-within {
  border-color: var(--oc-role-secondary);
  box-shadow: 0 0 0 1px var(--oc-role-secondary);
}
</style>
