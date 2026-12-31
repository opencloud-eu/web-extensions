<template>
  <div class="ext:w-full">
    <oc-text-input
      v-model="query"
      :label="$gettext('Name or email')"
      :placeholder="$gettext('Search people of your organization')"
      autocomplete="off"
    />
    <oc-spinner v-if="isSearching" class="ext:mt-2" :aria-label="$gettext('Searching')" />
    <p
      v-else-if="query.length >= 3 && !results.length"
      class="ext:text-sm ext:text-role-on-surface-variant ext:mt-2"
      v-text="$gettext('Nobody found')"
    />
    <!-- no ul/li: oc-drop styles the buttons of list items as full width menu entries -->
    <div role="list" class="ext:mt-2">
      <div
        v-for="user in results"
        :key="keyOf(user)"
        role="listitem"
        class="ext:flex ext:items-center ext:gap-2 ext:py-1"
      >
        <oc-avatar :user-name="nameOf(user)" :width="32" />
        <div class="ext:flex-1 ext:min-w-0">
          <div class="ext:truncate ext:text-sm" v-text="nameOf(user)" />
          <div
            v-if="user.email"
            class="ext:truncate ext:text-xs ext:text-role-on-surface-variant"
            v-text="user.email"
          />
        </div>
        <oc-icon v-if="invited.has(keyOf(user))" name="check" fill-type="line" />
        <oc-button v-else appearance="outline" size="small" @click="inviteUser(user)">
          <span v-text="$gettext('Invite')" />
        </oc-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useClientService, useMessages, useUserStore } from '@opencloud-eu/web-pkg'
import { ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useOpenTalkApi } from '../composables/useOpenTalkApi'
import { OpenTalkUserSearchResult } from '../types'

const { eventId } = defineProps<{ eventId: string }>()

const { $gettext } = useGettext()
const { showMessage, showErrorMessage } = useMessages()
const api = useOpenTalkApi()
const clientService = useClientService()
const userStore = useUserStore()

const query = ref('')
const results = ref<OpenTalkUserSearchResult[]>([])
const isSearching = ref(false)
const invited = ref(new Set<string>())
let searchTimer: ReturnType<typeof setTimeout> | undefined

function keyOf(user: OpenTalkUserSearchResult) {
  return user.kind === 'registered' ? user.id : user.email
}

function nameOf(user: OpenTalkUserSearchResult) {
  if (user.kind === 'registered') {
    return user.display_name
  }
  return [user.firstname, user.lastname].filter(Boolean).join(' ') || user.email
}

/**
 * The OpenCloud users that match: OpenTalk itself may only know the people who have used it before
 * (built-in identity provider of OpenCloud). Users without an email address, like the technical
 * user of OpenTalk, cannot be invited.
 */
async function findCloudUsers(term: string): Promise<OpenTalkUserSearchResult[]> {
  const ownMail = userStore.user?.mail?.toLowerCase()
  try {
    const users = await clientService.graphAuthenticated.users.listUsers({
      search: `"${term.replace(/"/g, '')}"`,
      select: ['displayName', 'mail']
    })
    return users
      .filter((user) => user.mail && user.mail.toLowerCase() !== ownMail)
      .map((user) => ({
        kind: 'unregistered' as const,
        email: user.mail!,
        firstname: user.displayName || '',
        lastname: ''
      }))
  } catch (e) {
    console.warn('OpenTalk: OpenCloud user search failed', e)
    return []
  }
}

/** The users OpenTalk found, then the OpenCloud users it did not find. */
async function findUsers(term: string) {
  const [found, cloudUsers] = await Promise.all([api.findUsers(term), findCloudUsers(term)])
  const known = new Set(found.map((user) => user.email?.toLowerCase()).filter(Boolean))
  return [...found, ...cloudUsers.filter((user) => !known.has(user.email!.toLowerCase()))]
}

async function search(term: string) {
  isSearching.value = true
  try {
    const found = await findUsers(term)
    // the answer to an older search may come late
    if (term === unref(query).trim()) {
      results.value = found
    }
  } catch (e) {
    console.error(e)
    results.value = []
  } finally {
    isSearching.value = false
  }
}

watch(query, (value) => {
  clearTimeout(searchTimer)
  const term = value.trim()
  if (term.length < 3) {
    results.value = []
    return
  }
  searchTimer = setTimeout(() => search(term), 300)
})

async function inviteUser(user: OpenTalkUserSearchResult) {
  try {
    await api.invite(eventId, user)
    invited.value = new Set([...unref(invited), keyOf(user)])
    showMessage({ title: $gettext('%{name} was invited', { name: nameOf(user) }) })
  } catch (e) {
    showErrorMessage({
      title: $gettext('Failed to invite %{name}', { name: nameOf(user) }),
      errors: [e as Error]
    })
  }
}
</script>
