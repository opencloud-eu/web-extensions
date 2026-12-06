<template>
  <div
    class="ext:flex ext:size-full ext:min-h-0 ext:bg-role-surface-container"
    data-testid="chat-app"
  >
    <div
      v-if="chatState.status !== 'ready'"
      class="ext:flex ext:flex-1 ext:flex-col ext:items-center ext:justify-center ext:gap-3 ext:p-6 ext:text-center"
      :data-testid="`chat-${chatState.status}`"
    >
      <template v-if="chatState.status === 'elsewhere'">
        <oc-icon name="chat-3" fill-type="line" size="xlarge" />
        <p
          class="ext:m-0 ext:max-w-md"
          v-text="$gettext('The chat is open in another tab of this browser.')"
        />
        <oc-button appearance="filled" color-role="primary" @click="start(true)">
          <span v-text="$gettext('Use it here')" />
        </oc-button>
      </template>
      <template v-else-if="chatState.status === 'failed'">
        <oc-icon name="error-warning" fill-type="line" size="xlarge" />
        <p
          class="ext:m-0 ext:max-w-md"
          v-text="$gettext('The chat cannot be reached at the moment.')"
        />
        <oc-button appearance="outline" @click="start()">
          <span v-text="$gettext('Try again')" />
        </oc-button>
      </template>
      <oc-spinner v-else size="large" :aria-label="$gettext('Loading the chat')" />
    </div>

    <template v-else>
      <conversation-list
        :class="active ? onlyWide : 'ext:flex'"
        :chats="chatData.chats"
        :teams="chatData.teams"
        :closed="closed"
        :active-id="chatData.activeId"
        @select="open"
        @reopen="reopen"
        @new-chat="showNewChat = true"
        @add-channel="channelTeam = $event"
      />
      <div
        class="ext:min-w-0 ext:flex-1 ext:md:py-2 ext:md:pr-2"
        :class="active ? 'ext:flex' : onlyWide"
      >
        <conversation-view
          v-if="active"
          :conversation="active"
          :messages="chatData.messages"
          :team="team"
          :new-from="chatData.newFrom"
          :has-older="chatData.hasOlder"
          :is-loading-older="chatData.isLoadingOlder"
          :typing="chatData.typing"
          @back="open('')"
        />
        <div
          v-else
          class="ext:flex ext:flex-1 ext:flex-col ext:items-center ext:justify-center ext:gap-2 ext:rounded-xl ext:border ext:border-role-outline-variant ext:bg-role-surface ext:p-6 ext:text-center ext:text-role-on-surface-variant"
        >
          <oc-icon name="chat-3" fill-type="line" size="xlarge" />
          <p
            class="ext:m-0"
            v-text="
              conversationId
                ? $gettext('Opening the chat…')
                : $gettext('Pick a chat on the left or start a new one.')
            "
          />
        </div>
      </div>
      <new-chat-modal v-if="showNewChat" @close="showNewChat = false" @started="started" />
      <new-channel-modal
        v-if="channelTeam"
        :team="channelTeam"
        @close="channelTeam = undefined"
        @added="started"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { useMessages, useRouter } from '@opencloud-eu/web-pkg'
import { computed, onMounted, ref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { chatState, startChat } from '../chat/client'
import {
  chatData,
  findConversation,
  openConversation,
  reopenChat,
  setStoreTexts
} from '../chat/store'
import ConversationList from '../components/ConversationList.vue'
import ConversationView from '../components/ConversationView.vue'
import { Team } from '../chat/types'
import NewChannelModal from '../components/NewChannelModal.vue'
import NewChatModal from '../components/NewChatModal.vue'
import { useChatAccess } from '../composables/useChatAccess'
import { useTeams } from '../composables/useTeams'

const { conversationId = '' } = defineProps<{
  /** the chat in the address of the page */
  conversationId?: string
}>()

const { $gettext } = useGettext()
const router = useRouter()
const { showErrorMessage } = useMessages()
const access = useChatAccess()
const showNewChat = ref(false)
// On a small screen the list and the open chat take turns. The one that is out of sight must not
// carry ext:flex as well: styles of other apps can make that class win over the hiding one.
const onlyWide = 'ext:max-md:hidden ext:md:flex'
/** the team that gets a new channel */
const channelTeam = ref<Team>()
useTeams()

setStoreTexts({
  locked: $gettext('Encrypted message'),
  general: $gettext('General'),
  notice: (change, name) =>
    change === 'joined' ? $gettext('%{name} joined', { name }) : $gettext('%{name} left', { name })
})

// revision makes this look again when the chats have loaded
const active = computed(() =>
  chatData.activeId && chatState.revision >= 0 ? findConversation(chatData.activeId) : undefined
)
const team = computed(() => chatData.teams.find(({ id }) => id === active.value?.teamId))
// a chat the user has deleted is not listed anywhere: it starts again with "New chat"
const closed = computed(() => chatData.hidden.filter((chat) => chat.hidden === 'closed'))

function start(takeOver = false) {
  void startChat(access, takeOver)
}

function open(id: string) {
  void router.push({ name: 'chat', params: { conversationId: id || undefined } })
}

async function reopen(id: string) {
  try {
    await reopenChat(id)
    open(id)
  } catch (error) {
    console.error(error)
    showErrorMessage({ title: $gettext('Failed to open the chat'), errors: [error as Error] })
  }
}

function started(id: string) {
  showNewChat.value = false
  channelTeam.value = undefined
  open(id)
}

// The address of the page says which chat is open. A chat that was just started appears a moment
// later, so this also runs whenever the list of chats changes.
watch(
  () =>
    [
      conversationId,
      chatState.status,
      chatData.chats.length,
      chatData.teams.length,
      chatData.hidden.length
    ] as const,
  ([id, status]) => {
    if (status !== 'ready') {
      return
    }
    // the address of a chat the user has closed or deleted, from the history of the browser
    if (id && chatData.hidden.some((chat) => chat.id === id)) {
      void router.replace({ name: 'chat' })
      return
    }
    openConversation(id)
  },
  { immediate: true }
)

// A chat can go away while it is open: the user closes or deletes it, or leaves the Space of the
// team that a channel belongs to.
watch(active, (now, before) => {
  if (before && !now && before.id === conversationId) {
    // not a step in the history of the browser: going back must not lead to the chat that is gone
    void router.replace({ name: 'chat' })
  }
})

onMounted(start)
</script>
