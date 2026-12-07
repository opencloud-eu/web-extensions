<template>
  <div
    ref="scroller"
    class="ext:flex ext:min-h-0 ext:flex-1 ext:flex-col ext:overflow-y-auto"
    tabindex="-1"
    data-testid="chat-messages"
    @scroll.passive="onScroll"
  >
    <div class="ext:mt-auto ext:pt-4 ext:pb-2">
      <div v-if="isLoadingOlder" class="ext:flex ext:justify-center ext:py-2">
        <oc-spinner :aria-label="$gettext('Loading older messages')" />
      </div>
      <div
        v-else-if="!hasOlder"
        class="ext:max-w-160 ext:px-5 ext:pt-2 ext:pb-1 ext:pl-17 ext:text-role-on-surface-variant"
      >
        <slot name="intro" />
      </div>
      <template v-for="(message, index) in messages" :key="message.id">
        <div
          v-if="startsDay(index)"
          :class="[dividerClass, 'chat-divider ext:text-role-on-surface-variant']"
        >
          <span v-text="dayLabel(message.time)" />
        </div>
        <div
          v-if="message.id === newFrom"
          :class="[dividerClass, 'chat-divider chat-divider-new']"
          data-testid="chat-new-line"
        >
          <span v-text="$gettext('New messages')" />
        </div>
        <message-item
          :message="message"
          :continued="continues(index)"
          :class="{ 'chat-flash': message.id === flashId }"
          @reply="emit('reply', $event)"
          @react="(id, key) => emit('react', id, key)"
          @resend="emit('resend', $event)"
          @show-message="showMessage"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { isSameDay } from '../chat/text'
import { ChatMessage } from '../chat/types'
import MessageItem from './MessageItem.vue'

const {
  messages,
  newFrom = '',
  hasOlder = false,
  isLoadingOlder = false
} = defineProps<{
  messages: ChatMessage[]
  /** the first message that is new for the user */
  newFrom?: string
  hasOlder?: boolean
  isLoadingOlder?: boolean
}>()
const emit = defineEmits<{
  (e: 'reply', message: ChatMessage): void
  (e: 'react', messageId: string, key: string): void
  (e: 'resend', messageId: string): void
  (e: 'loadOlder'): void
  /** the user sees the newest message */
  (e: 'seen'): void
}>()

const { $gettext, current } = useGettext()
const scroller = useTemplateRef<HTMLElement>('scroller')
const flashId = ref('')
const dividerClass =
  'ext:mx-5 ext:mt-3.5 ext:mb-1.5 ext:flex ext:items-center ext:gap-3 ext:text-xs ext:font-semibold'
let atBottom = true

function startsDay(index: number) {
  return index === 0 || !isSameDay(messages[index - 1].time, messages[index].time)
}

function continues(index: number) {
  const message = messages[index]
  const before = messages[index - 1]
  return (
    Boolean(before) &&
    before.type === 'message' &&
    before.senderId === message.senderId &&
    message.time - before.time < 5 * 60_000 &&
    !startsDay(index) &&
    message.id !== newFrom &&
    !message.reply
  )
}

function dayLabel(time: number) {
  const now = Date.now()
  if (isSameDay(time, now)) {
    return $gettext('Today')
  }
  if (isSameDay(time, now - 24 * 3600_000)) {
    return $gettext('Yesterday')
  }
  return new Intl.DateTimeFormat(current, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }).format(time)
}

function toBottom() {
  const element = scroller.value
  if (element) {
    element.scrollTop = element.scrollHeight
  }
}

function onScroll() {
  const element = scroller.value
  if (!element) {
    return
  }
  atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 80
  if (atBottom && document.hasFocus()) {
    emit('seen')
  }
  if (element.scrollTop < 120 && hasOlder && !isLoadingOlder) {
    emit('loadOlder')
  }
}

function showMessage(id: string) {
  const target = scroller.value?.querySelector(`[data-message-id="${CSS.escape(id)}"]`)
  if (target) {
    target.scrollIntoView({ block: 'center' })
    flashId.value = id
    setTimeout(() => (flashId.value = ''), 1800)
  }
}

// New messages keep the view at the bottom; older ones that are loaded above keep it in place.
let firstBefore = ''
let lastBefore = ''
// a short chat does not fill the view: load on until it does or its start is reached
watch(
  () => [hasOlder, isLoadingOlder] as const,
  () => void nextTick(onScroll)
)

watch(
  () => [messages.length, messages.at(-1)?.id ?? '', messages[0]?.id ?? ''] as const,
  async ([, lastId, firstId]) => {
    const element = scroller.value
    const loadedOlder = Boolean(firstBefore) && firstId !== firstBefore && lastId === lastBefore
    firstBefore = firstId
    lastBefore = lastId
    if (!element) {
      return
    }
    const height = element.scrollHeight
    const top = element.scrollTop
    await nextTick()
    if (loadedOlder) {
      element.scrollTop = top + (element.scrollHeight - height)
      onScroll()
    } else if (atBottom || messages.at(-1)?.mine) {
      toBottom()
      if (document.hasFocus()) {
        emit('seen')
      }
    }
  },
  { immediate: true }
)

onMounted(async () => {
  await nextTick()
  const line = scroller.value?.querySelector('[data-testid="chat-new-line"]')
  if (line) {
    line.scrollIntoView({ block: 'center' })
  } else {
    toBottom()
  }
  onScroll()
})

defineExpose({ toBottom })
</script>

<style scoped>
.chat-divider::before,
.chat-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--oc-role-outline-variant);
}
.chat-divider-new {
  color: var(--oc-role-tertiary);
}
.chat-divider-new::before,
.chat-divider-new::after {
  background: var(--oc-role-tertiary);
  opacity: 0.6;
}
.chat-flash {
  animation: chat-flash 1.8s;
}
@keyframes chat-flash {
  0%,
  60% {
    background: var(--oc-role-secondary-container);
  }
}
</style>
