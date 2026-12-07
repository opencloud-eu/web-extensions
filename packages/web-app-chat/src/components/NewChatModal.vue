<template>
  <oc-modal
    :title="$gettext('New chat')"
    :button-confirm-text="
      selected.length > 1 ? $gettext('Start group chat') : $gettext('Start chat')
    "
    :button-confirm-disabled="!selected.length || isStarting"
    :is-loading="isStarting"
    focus-trap-initial="#chat-new-search"
    @cancel="emit('close')"
    @confirm="start"
  >
    <template #content>
      <oc-text-input
        id="chat-new-search"
        v-model="term"
        :label="$gettext('Who do you want to write to?')"
        :placeholder="$gettext('Search by name')"
        autocomplete="off"
      />
      <ul
        v-if="selected.length"
        class="ext:mt-3 ext:mb-0 ext:flex ext:list-none ext:flex-wrap ext:gap-1.5 ext:p-0"
      >
        <li
          v-for="user in selected"
          :key="user.id"
          class="ext:inline-flex ext:h-8 ext:items-center ext:gap-1.5 ext:rounded-full ext:bg-role-secondary-container ext:py-0 ext:pr-1 ext:pl-3 ext:text-sm ext:text-role-on-secondary-container"
        >
          <span v-text="user.name" />
          <oc-button
            appearance="raw"
            class="ext:p-1"
            :aria-label="$gettext('Remove %{name}', { name: user.name })"
            @click="toggle(user)"
          >
            <oc-icon name="close" fill-type="line" size="small" />
          </oc-button>
        </li>
      </ul>
      <oc-text-input
        v-if="selected.length > 1"
        v-model="groupName"
        class="ext:mt-3"
        :label="$gettext('Name of the group (optional)')"
      />

      <div class="ext:mt-3 ext:min-h-40">
        <oc-spinner v-if="isSearching" :aria-label="$gettext('Searching')" />
        <p
          v-else-if="term.trim().length < minLength"
          class="ext:text-sm ext:text-role-on-surface-variant"
          v-text="$gettext('Type at least three letters of a name.')"
        />
        <p
          v-else-if="!results.length"
          class="ext:text-sm ext:text-role-on-surface-variant"
          v-text="$gettext('Nobody found.')"
        />
        <ul v-else class="ext:m-0 ext:list-none ext:p-0" data-testid="chat-new-results">
          <li v-for="user in results" :key="user.id">
            <button
              type="button"
              class="ext:flex ext:w-full ext:cursor-pointer ext:items-center ext:gap-2.5 ext:rounded-lg ext:px-2 ext:py-1.5 ext:text-left ext:hover:bg-role-surface-container-high"
              :aria-pressed="isSelected(user)"
              @click="toggle(user)"
            >
              <user-avatar :user-id="user.id" :user-name="user.name" :width="32" />
              <span class="ext:min-w-0 ext:flex-1 ext:truncate" v-text="user.name" />
              <oc-icon
                v-if="isSelected(user)"
                name="checkbox-circle"
                fill-type="fill"
                size="small"
              />
            </button>
          </li>
        </ul>
      </div>
    </template>
  </oc-modal>
</template>

<script setup lang="ts">
import { useClientService, useMessages, UserAvatar, useUserStore } from '@opencloud-eu/web-pkg'
import { ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { callBridge, ChatUser } from '../chat/bridge'
import { startDirectChat, startGroupChat } from '../chat/store'
import { useChatAccess } from '../composables/useChatAccess'

interface Person {
  id: string
  name: string
}

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'started', conversationId: string): void
}>()

const { $gettext } = useGettext()
const clientService = useClientService()
const userStore = useUserStore()
const access = useChatAccess()
const { showErrorMessage } = useMessages()

// OpenCloud searches people from three letters on
const minLength = 3
const term = ref('')
const groupName = ref('')
const results = ref<Person[]>([])
const selected = ref<Person[]>([])
const isSearching = ref(false)
const isStarting = ref(false)
let search = 0

watch(term, async (value) => {
  const current = ++search
  if (value.trim().length < minLength) {
    results.value = []
    isSearching.value = false
    return
  }
  isSearching.value = true
  try {
    const users = await clientService.graphAuthenticated.users.listUsers({
      search: `"${value.trim().replace(/"/g, '')}"`,
      orderBy: ['displayName']
    })
    if (current === search) {
      results.value = users
        .filter((user) => user.id && user.id !== userStore.user?.id)
        .map((user) => ({ id: user.id, name: user.displayName || user.onPremisesSamAccountName }))
    }
  } catch (error) {
    console.error(error)
    if (current === search) {
      results.value = []
    }
  } finally {
    if (current === search) {
      isSearching.value = false
    }
  }
})

function isSelected(user: Person) {
  return unref(selected).some(({ id }) => id === user.id)
}

function toggle(user: Person) {
  selected.value = isSelected(user)
    ? unref(selected).filter(({ id }) => id !== user.id)
    : [...unref(selected), user]
}

async function start() {
  isStarting.value = true
  try {
    // gives the chosen people their chat accounts, also those who have not opened the chat yet
    const { users } = await callBridge<{ users: ChatUser[] }>(access, 'users', {
      ids: unref(selected).map(({ id }) => id)
    })
    if (!users.length) {
      throw new Error('no chat accounts')
    }
    const id =
      users.length === 1
        ? await startDirectChat(users[0])
        : await startGroupChat(users, unref(groupName))
    emit('started', id)
  } catch (error) {
    console.error(error)
    showErrorMessage({ title: $gettext('Failed to start the chat'), errors: [error as Error] })
  } finally {
    isStarting.value = false
  }
}
</script>
