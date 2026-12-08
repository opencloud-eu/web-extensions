<template>
  <no-content-message v-if="!entries.length" icon="key-2" class="entry-list-empty">
    <template #message>
      <span v-text="$gettext('No entries in this group')" />
    </template>
  </no-content-message>
  <oc-table
    v-else
    class="entry-list"
    :data="sortedEntries"
    :fields="fields"
    :sort-by="sortBy"
    :sort-dir="sortDir"
    padding-x="remove"
    hover
    @sort="handleSort"
  >
    <template #title="{ item }">
      <span class="entry-list-title" v-text="item.title || $gettext('Untitled')" />
    </template>
    <template #username="{ item }">
      <div class="ext:flex ext:items-center ext:gap-1">
        <span class="entry-list-username ext:truncate" v-text="item.username" />
        <oc-button
          v-if="item.username"
          v-oc-tooltip="$gettext('Copy username')"
          class="entry-list-copy-username"
          appearance="raw"
          size="small"
          :aria-label="$gettext('Copy username')"
          @click="copy(item.username, $gettext('Username copied'))"
        >
          <oc-icon name="file-copy" fill-type="line" size="small" />
        </oc-button>
      </div>
    </template>
    <template #password="{ item }">
      <div v-if="item.password" class="ext:flex ext:items-center ext:gap-1">
        <span
          class="entry-list-password ext:truncate ext:font-mono"
          v-text="isRevealed(item) ? fieldToText(item.password) : '••••••••'"
        />
        <oc-button
          v-oc-tooltip="revealLabel(item)"
          class="entry-list-reveal-password"
          appearance="raw"
          size="small"
          :aria-label="revealLabel(item)"
          :aria-pressed="isRevealed(item)"
          @click="toggleRevealed(item)"
        >
          <oc-icon :name="isRevealed(item) ? 'eye-off' : 'eye'" fill-type="line" size="small" />
        </oc-button>
        <oc-button
          v-oc-tooltip="$gettext('Copy password')"
          class="entry-list-copy-password"
          appearance="raw"
          size="small"
          :aria-label="$gettext('Copy password')"
          @click="copy(fieldToText(item.password), $gettext('Password copied'))"
        >
          <oc-icon name="file-copy" fill-type="line" size="small" />
        </oc-button>
      </div>
    </template>
    <template #url="{ item }">
      <a
        v-if="isWebUrl(item.url)"
        class="entry-list-url"
        :href="item.url"
        target="_blank"
        rel="noopener noreferrer"
        v-text="item.url"
      />
      <span v-else class="entry-list-url" v-text="item.url" />
    </template>
  </oc-table>
</template>

<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { NoContentMessage, useMessages, useSort } from '@opencloud-eu/web-pkg'
import { fieldToText, isWebUrl, type KeepassEntry } from '../helpers/kdbx'

const { entries } = defineProps<{
  entries: KeepassEntry[]
}>()

const { $gettext } = useGettext()
const { showMessage, showErrorMessage } = useMessages()

const fields = computed(() => [
  { name: 'title', title: $gettext('Title'), type: 'slot', sortable: true },
  { name: 'username', title: $gettext('Username'), type: 'slot', sortable: true },
  { name: 'password', title: $gettext('Password'), type: 'slot' },
  { name: 'url', title: $gettext('URL'), type: 'slot', sortable: true }
])

const {
  items: sortedEntries,
  sortBy,
  sortDir,
  handleSort
} = useSort({ items: computed(() => entries), fields })

const revealedIds = ref<string[]>([])

function isRevealed(entry: KeepassEntry) {
  return unref(revealedIds).includes(entry.id)
}

function revealLabel(entry: KeepassEntry) {
  return isRevealed(entry) ? $gettext('Hide password') : $gettext('Show password')
}

function toggleRevealed(entry: KeepassEntry) {
  if (isRevealed(entry)) {
    revealedIds.value = unref(revealedIds).filter((id) => id !== entry.id)
    return
  }
  revealedIds.value.push(entry.id)
}

async function copy(text: string, title: string) {
  try {
    await navigator.clipboard.writeText(text)
    showMessage({ title })
  } catch (error) {
    showErrorMessage({ title: $gettext('Copying to the clipboard failed'), errors: [error] })
  }
}
</script>
