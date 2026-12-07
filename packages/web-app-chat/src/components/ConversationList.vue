<template>
  <!-- whether it is shown is up to the view: it gives ext:flex or the classes that hide it -->
  <aside
    class="ext:min-h-0 ext:flex-none ext:flex-col ext:max-md:w-full ext:md:w-76"
    :aria-label="$gettext('Conversations')"
  >
    <div class="ext:px-3 ext:pt-3.5 ext:pb-1.5">
      <h1
        class="ext:mx-1 ext:mt-0 ext:mb-2.5 ext:text-lg ext:font-bold"
        v-text="$gettext('Chat')"
      />
      <oc-button
        class="ext:w-full"
        appearance="filled"
        color-role="primary"
        data-testid="chat-new"
        @click="emit('newChat')"
      >
        <oc-icon name="edit-box" fill-type="line" size="small" />
        <span v-text="$gettext('New chat')" />
      </oc-button>
      <div
        class="ext:mt-3 ext:flex ext:gap-1.5"
        role="group"
        :aria-label="$gettext('Filter conversations')"
      >
        <button
          v-for="option in filters"
          :key="option.id"
          type="button"
          class="ext:h-7 ext:cursor-pointer ext:rounded-full ext:border ext:px-3 ext:text-sm"
          :class="
            filter === option.id
              ? 'ext:border-transparent ext:bg-role-secondary-container ext:font-semibold ext:text-role-on-secondary-container'
              : 'ext:border-role-outline-variant ext:text-role-on-surface-variant ext:hover:bg-role-surface-container-highest'
          "
          :aria-pressed="filter === option.id"
          @click="filter = option.id"
          v-text="option.label"
        />
      </div>
    </div>

    <nav
      class="ext:min-h-0 ext:flex-1 ext:overflow-y-auto ext:px-2 ext:pb-3"
      :aria-label="$gettext('Chats and teams')"
    >
      <h2 :class="sectionClass" v-text="$gettext('Chats')" />
      <ul class="ext:m-0 ext:list-none ext:p-0">
        <li v-for="chat in shownChats" :key="chat.id">
          <conversation-row :conversation="chat" :active="chat.id === activeId" @select="select" />
        </li>
      </ul>
      <p
        v-if="!shownChats.length && (filter !== 'all' || !closed.length)"
        class="ext:px-2 ext:py-3 ext:text-sm ext:text-role-on-surface-variant"
        v-text="
          filter === 'all'
            ? $gettext('No chats yet. Start one with “New chat”.')
            : $gettext('Nothing here.')
        "
      />
      <template v-if="closed.length && filter === 'all'">
        <button
          type="button"
          class="ext:mt-1 ext:flex ext:min-h-8 ext:w-full ext:cursor-pointer ext:items-center ext:gap-2 ext:rounded-xl ext:px-2 ext:text-left ext:text-sm ext:text-role-on-surface-variant ext:hover:bg-role-surface-container-highest"
          :aria-expanded="showClosed"
          data-testid="chat-closed-toggle"
          @click="showClosed = !showClosed"
        >
          <oc-icon
            name="arrow-down-s"
            fill-type="line"
            size="small"
            class="ext:transition-transform"
            :class="{ 'ext:-rotate-90': !showClosed }"
          />
          <span v-text="$gettext('Closed chats (%{n})', { n: String(closed.length) })" />
        </button>
        <ul
          v-show="showClosed"
          class="ext:m-0 ext:list-none ext:p-0 ext:opacity-75"
          data-testid="chat-closed"
        >
          <li v-for="chat in closed" :key="chat.id">
            <conversation-row
              v-oc-tooltip="$gettext('Put back into your chats')"
              :conversation="chat"
              @select="emit('reopen', $event)"
            />
          </li>
        </ul>
      </template>

      <template v-if="shownTeams.length || filter === 'all'">
        <h2 :class="sectionClass" v-text="$gettext('Teams')" />
        <p
          v-if="!teams.length"
          class="ext:px-2 ext:py-3 ext:text-sm ext:text-role-on-surface-variant"
          data-testid="chat-no-teams"
          v-text="$gettext('Every Space you are a member of shows up here as a team.')"
        />
        <div v-for="team in shownTeams" :key="team.id" :data-testid="`chat-team-${team.name}`">
          <div
            class="ext:mt-0.5 ext:flex ext:items-center ext:rounded-xl ext:pr-1 ext:hover:bg-role-surface-container-highest"
          >
            <button
              type="button"
              class="ext:flex ext:min-h-10 ext:min-w-0 ext:flex-1 ext:cursor-pointer ext:items-center ext:gap-2 ext:py-1.5 ext:pl-0.5 ext:text-left ext:font-semibold"
              :aria-expanded="!collapsed.has(team.id)"
              @click="toggle(team.id)"
            >
              <oc-icon
                name="arrow-down-s"
                fill-type="line"
                size="small"
                class="ext:text-role-on-surface-variant ext:transition-transform"
                :class="{ 'ext:-rotate-90': collapsed.has(team.id) }"
              />
              <span
                class="ext:grid ext:size-7 ext:flex-none ext:place-items-center ext:rounded-lg ext:bg-role-secondary-container ext:text-xs ext:font-bold ext:text-role-on-secondary-container"
                aria-hidden="true"
                v-text="initials(team.name)"
              />
              <span class="ext:truncate" v-text="team.name" />
            </button>
            <oc-button
              v-oc-tooltip="$gettext('Open the folder of the team')"
              type="router-link"
              :to="folderOf(team.spaceId)"
              appearance="raw"
              class="ext:p-1.5 ext:text-role-on-surface-variant"
              :aria-label="$gettext('Open the folder of %{team}', { team: team.name })"
              data-testid="chat-team-folder"
            >
              <oc-icon name="folder-open" fill-type="line" size="small" />
            </oc-button>
            <oc-button
              v-if="team.canAddChannels"
              v-oc-tooltip="$gettext('Add a channel')"
              appearance="raw"
              class="ext:p-1.5 ext:text-role-on-surface-variant"
              :aria-label="$gettext('Add a channel to %{team}', { team: team.name })"
              data-testid="chat-team-add-channel"
              @click="emit('addChannel', team)"
            >
              <oc-icon name="add" fill-type="line" size="small" />
            </oc-button>
          </div>
          <ul
            v-show="!collapsed.has(team.id)"
            class="ext:m-0 ext:mb-1 ext:ml-4 ext:list-none ext:border-l ext:border-role-outline-variant ext:p-0 ext:pl-2.5"
          >
            <li v-for="channel in team.channels" :key="channel.id">
              <conversation-row
                :conversation="channel"
                :active="channel.id === activeId"
                @select="select"
              />
            </li>
          </ul>
        </div>
      </template>
    </nav>
  </aside>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { folderOf } from '../chat/teams'
import { Conversation, Team } from '../chat/types'
import ConversationRow from './ConversationRow.vue'

type Filter = 'all' | 'unread' | 'mentions'

const {
  chats,
  teams,
  closed = [],
  activeId = ''
} = defineProps<{
  chats: Conversation[]
  teams: Team[]
  /** the chats the user has closed, which come back when somebody writes in them */
  closed?: Conversation[]
  activeId?: string
}>()
const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'reopen', id: string): void
  (e: 'newChat'): void
  (e: 'addChannel', team: Team): void
}>()

const { $gettext } = useGettext()
const filter = ref<Filter>('all')
const collapsed = reactive(new Set<string>())
const showClosed = ref(false)
const sectionClass =
  'ext:m-0 ext:px-2 ext:pt-3.5 ext:pb-1 ext:text-xs ext:font-bold ext:uppercase ext:tracking-wide ext:text-role-on-surface-variant'

const filters = computed<{ id: Filter; label: string }[]>(() => [
  { id: 'all', label: $gettext('All') },
  { id: 'unread', label: $gettext('Unread') },
  { id: 'mentions', label: $gettext('Mentions') }
])

function matches(conversation: Conversation) {
  if (filter.value === 'unread') {
    return conversation.unread > 0 || conversation.id === activeId
  }
  return filter.value === 'all' || conversation.mentions > 0
}

const shownChats = computed(() => chats.filter(matches))
const shownTeams = computed(() =>
  teams
    .map((team) => ({ ...team, channels: team.channels.filter(matches) }))
    .filter((team) => filter.value === 'all' || team.channels.length)
)

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}

function toggle(teamId: string) {
  if (!collapsed.delete(teamId)) {
    collapsed.add(teamId)
  }
}

function select(id: string) {
  emit('select', id)
}
</script>
