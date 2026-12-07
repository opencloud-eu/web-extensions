<template>
  <section
    class="chat-conversation ext:flex ext:min-w-0 ext:flex-1 ext:flex-col ext:overflow-hidden ext:rounded-xl ext:border ext:border-role-outline-variant ext:bg-role-surface"
    :aria-label="$gettext('Conversation')"
  >
    <header
      class="ext:flex ext:items-center ext:gap-3 ext:border-b ext:border-role-outline-variant ext:px-4 ext:py-2.5"
    >
      <span class="ext:md:hidden">
        <oc-button
          appearance="raw"
          class="ext:p-1"
          :aria-label="$gettext('Back to the chats')"
          @click="emit('back')"
        >
          <oc-icon name="arrow-left-s" fill-type="line" />
        </oc-button>
      </span>
      <chat-avatar
        v-if="conversation.kind === 'direct'"
        :user-id="conversation.peerId"
        :name="conversation.name"
        :presence="conversation.presence"
        :size="36"
      />
      <chat-avatar v-else :icon="conversation.kind === 'group' ? 'group' : 'hashtag'" :size="36" />
      <div class="ext:min-w-0 ext:flex-1">
        <h2
          class="ext:m-0 ext:truncate ext:text-base ext:font-bold"
          data-testid="chat-title"
          v-text="conversation.name"
        />
        <p
          class="ext:m-0 ext:flex ext:items-center ext:gap-1.5 ext:truncate ext:text-sm ext:text-role-on-surface-variant"
        >
          <span v-text="subtitle" />
          <template v-if="conversation.encrypted">
            <span aria-hidden="true">·</span>
            <oc-icon name="lock" fill-type="line" size="xsmall" />
            <span class="ext:max-sm:hidden" v-text="$gettext('Encrypted')" />
          </template>
        </p>
      </div>
      <oc-button
        v-if="team"
        type="router-link"
        :to="folderOf(team.spaceId)"
        appearance="outline"
        size="small"
        :aria-label="$gettext('Open the folder of %{team}', { team: team.name })"
        data-testid="chat-open-folder"
      >
        <oc-icon name="folder-open" fill-type="line" size="small" />
        <span class="ext:max-sm:hidden" v-text="$gettext('Folder')" />
      </oc-button>
      <oc-button
        v-if="meetings.isAvailable"
        appearance="outline"
        size="small"
        :disabled="unref(meetings.isStarting)"
        :show-spinner="unref(meetings.isStarting)"
        data-testid="chat-start-meeting"
        @click="startMeeting"
      >
        <oc-icon name="video-add" fill-type="line" size="small" />
        <span class="ext:max-sm:hidden" v-text="$gettext('Start meeting')" />
      </oc-button>
      <template v-if="conversation.kind !== 'channel'">
        <oc-button
          id="chat-more"
          v-oc-tooltip="$gettext('More')"
          appearance="raw"
          class="ext:p-1.5 ext:text-role-on-surface-variant"
          :aria-label="$gettext('More actions for this chat')"
          data-testid="chat-more"
        >
          <oc-icon name="more-2" fill-type="line" />
        </oc-button>
        <oc-drop
          drop-id="chat-more-drop"
          toggle="#chat-more"
          mode="click"
          position="bottom-end"
          padding-size="small"
          :title="conversation.name"
          close-on-click
        >
          <oc-list>
            <li v-for="action in actions" :key="action.id">
              <oc-button
                appearance="raw"
                justify-content="left"
                class="ext:w-full ext:p-2 ext:hover:bg-role-surface-container-highest"
                :data-testid="`chat-${action.id}`"
                @click="action.run"
              >
                <oc-icon :name="action.icon" fill-type="line" size="medium" />
                <span v-text="action.label" />
              </oc-button>
            </li>
          </oc-list>
        </oc-drop>
      </template>
    </header>

    <message-list
      :key="conversation.id"
      :messages="messages"
      :new-from="newFrom"
      :has-older="hasOlder"
      :is-loading-older="isLoadingOlder"
      @reply="replyTo = $event"
      @react="toggleReaction"
      @resend="resend"
      @load-older="loadOlder"
      @seen="markRead"
    >
      <template #intro>
        <strong
          class="ext:block ext:text-base ext:text-role-on-surface"
          v-text="conversation.name"
        />
        <span v-text="intro" />
      </template>
    </message-list>

    <message-composer
      :conversation-id="conversation.id"
      :placeholder="$gettext('Write to %{name}', { name: conversation.name })"
      :typing="typing"
      :reply-to="replyTo"
      @send="send"
      @typing="sendTyping"
      @cancel-reply="replyTo = undefined"
    />
  </section>
</template>

<script setup lang="ts">
import { useMessages, useModals } from '@opencloud-eu/web-pkg'
import { computed, ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { chatState } from '../chat/client'
import {
  closeChat,
  deleteChat,
  loadOlder,
  markRead,
  resend,
  sendMessage,
  sendTyping,
  toggleReaction
} from '../chat/store'
import { folderOf } from '../chat/teams'
import { ChatMessage, Conversation, MEETING_FIELD, Team } from '../chat/types'
import { useMeetings } from '../composables/useMeetings'
import ChatAvatar from './ChatAvatar.vue'
import MessageComposer from './MessageComposer.vue'
import MessageList from './MessageList.vue'

const {
  conversation,
  messages,
  team = undefined,
  newFrom = '',
  hasOlder = false,
  isLoadingOlder = false,
  typing = []
} = defineProps<{
  conversation: Conversation
  messages: ChatMessage[]
  /** channels: their team */
  team?: Team
  newFrom?: string
  hasOlder?: boolean
  isLoadingOlder?: boolean
  typing?: string[]
}>()
const emit = defineEmits<{ (e: 'back'): void }>()

const { $gettext, $ngettext } = useGettext()
const { showMessage, showErrorMessage } = useMessages()
const { dispatchModal } = useModals()
const meetings = useMeetings()
const replyTo = ref<ChatMessage>()

const people = computed(() =>
  $ngettext('%{n} person', '%{n} people', conversation.memberCount, {
    n: String(conversation.memberCount)
  })
)
const subtitle = computed(() => {
  if (conversation.kind === 'direct') {
    if (conversation.presence === 'online') {
      return $gettext('Available')
    }
    return conversation.presence === 'away' ? $gettext('Away') : $gettext('Offline')
  }
  return team ? `${team.name} · ${unref(people)}` : unref(people)
})
const intro = computed(() => {
  if (conversation.kind === 'direct') {
    return $gettext('This is the start of your chat. It is between the two of you and encrypted.')
  }
  if (conversation.kind === 'group') {
    return $gettext('This is the start of the group chat. It is between its members and encrypted.')
  }
  return $gettext('This is the start of the channel. Everybody in the team can read it.')
})

watch(
  () => conversation.id,
  () => (replyTo.value = undefined)
)

async function send(text: string) {
  const reply = unref(replyTo)
  replyTo.value = undefined
  try {
    await sendMessage({ text, replyTo: reply?.id })
  } catch (error) {
    // the message stays in the chat as "not sent"
    console.error(error)
  }
}

// What the user can do with a chat of their own. A channel belongs to its team.
const actions = computed(() => [
  { id: 'close', icon: 'inbox-archive', label: $gettext('Close chat'), run: close },
  conversation.kind === 'group'
    ? { id: 'delete', icon: 'logout-box-r', label: $gettext('Leave group'), run: askToDelete }
    : { id: 'delete', icon: 'delete-bin-5', label: $gettext('Delete chat'), run: askToDelete }
])

async function close() {
  try {
    await closeChat(conversation.id)
    showMessage({
      title: $gettext('Chat closed'),
      desc: $gettext('It is back in your list as soon as somebody writes in it.')
    })
  } catch (error) {
    console.error(error)
    showErrorMessage({ title: $gettext('Failed to close the chat'), errors: [error as Error] })
  }
}

function askToDelete() {
  const { id, kind, name } = conversation
  const isGroup = kind === 'group'
  dispatchModal({
    title: isGroup
      ? $gettext('Leave “%{name}”?', { name })
      : $gettext('Delete the chat with %{name}?', { name }),
    message: isGroup
      ? $gettext(
          'The group chat and its messages are removed for you, and you get no more messages from it. The other members keep the chat.'
        )
      : $gettext(
          'The messages of this chat are removed for you, in every browser you use. %{name} keeps them. This cannot be undone.',
          { name }
        ),
    confirmText: isGroup ? $gettext('Leave') : $gettext('Delete'),
    showCancelAction: true,
    onConfirm: async () => {
      try {
        await deleteChat(id)
        showMessage({
          title: isGroup ? $gettext('You left the group chat') : $gettext('Chat deleted')
        })
      } catch (error) {
        console.error(error)
        showErrorMessage({
          title: isGroup
            ? $gettext('Failed to leave the group chat')
            : $gettext('Failed to delete the chat'),
          errors: [error as Error]
        })
      }
    }
  })
}

async function startMeeting() {
  const title =
    conversation.kind === 'direct'
      ? $gettext('%{me} and %{name}', { me: chatState.name, name: conversation.name })
      : team
        ? `${team.name} – ${conversation.name}`
        : conversation.name
  try {
    const meeting = await meetings.start(title)
    await sendMessage({
      text: `${$gettext('Meeting started: %{title}', { title: meeting.title })}\n${meetings.link(meeting)}`,
      extra: { [MEETING_FIELD]: meeting }
    })
    await meetings.join(meeting)
  } catch (error) {
    console.error(error)
    showErrorMessage({ title: $gettext('Failed to start the meeting'), errors: [error as Error] })
  }
}
</script>

<style scoped>
.chat-conversation {
  --chat-presence-ring: var(--oc-role-surface);
}
</style>
