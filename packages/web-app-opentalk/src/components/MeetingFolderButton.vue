<template>
  <oc-button
    v-if="folder || canCreate"
    appearance="outline"
    size="small"
    :show-spinner="isBusy"
    :disabled="isBusy"
    @click="openFolder"
  >
    <oc-icon name="folder-video" fill-type="line" size="small" />
    <span v-text="folder ? $gettext('Meeting folder') : $gettext('Create meeting folder')" />
  </oc-button>
</template>

<script setup lang="ts">
import { useMessages } from '@opencloud-eu/web-pkg'
import { onMounted, ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useOpenTalkApi } from '../composables/useOpenTalkApi'
import { OpenTalkSharedFolder } from '../types'

const { eventId } = defineProps<{ eventId: string }>()

const { $gettext } = useGettext()
const { showMessage, showErrorMessage } = useMessages()
const api = useOpenTalkApi()

const folder = ref<OpenTalkSharedFolder>()
const canCreate = ref(false)
const isBusy = ref(false)

async function load() {
  folder.value = undefined
  canCreate.value = false
  try {
    // the event carries its shared folder, if it has one
    const event = await api.getEvent(eventId)
    folder.value = event.shared_folder
    canCreate.value = event.can_edit
  } catch (e) {
    console.warn('OpenTalk: could not load the meeting folder', e)
  }
}

async function openFolder() {
  isBusy.value = true
  // opened right away, the browser would block the window after the request
  const target = window.open('', '_blank')
  try {
    const sharedFolder = unref(folder) ?? (await api.createSharedFolder(eventId))
    folder.value = sharedFolder
    const access = sharedFolder.read_write ?? sharedFolder.read
    if (target) {
      target.opener = null
      target.location.href = access.url
    }
    // not shown on screen: the meeting may be sharing it
    const copied = await navigator.clipboard
      .writeText(access.password)
      .then(() => true)
      .catch(() => false)
    showMessage({
      title: $gettext('Meeting folder opened'),
      desc: copied
        ? $gettext('Its password is in your clipboard.')
        : $gettext('Its password: %{password}', { password: access.password })
    })
  } catch (e) {
    target?.close()
    showErrorMessage({ title: $gettext('Failed to open the meeting folder'), errors: [e as Error] })
  } finally {
    isBusy.value = false
  }
}

watch(() => eventId, load)
onMounted(load)
</script>
