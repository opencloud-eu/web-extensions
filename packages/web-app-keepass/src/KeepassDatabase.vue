<template>
  <div class="keepass-app ext:size-full">
    <DatabaseView v-if="database" :key="databaseKey" :groups="groups" :name="database.meta.name" />
    <UnlockForm
      v-else
      :file-name="resource.name"
      :is-unlocking="isUnlocking"
      :error-message="unlockError"
      @unlock="unlock"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import * as kdbxweb from 'kdbxweb'
import type { Resource } from '@opencloud-eu/web-client'
import type { AppConfigObject } from '@opencloud-eu/web-pkg'
import DatabaseView from './components/DatabaseView.vue'
import UnlockForm from './components/UnlockForm.vue'
import { getGroups, isInvalidKeyError, setupArgon2, UnsupportedBrowserError } from './helpers/kdbx'

const props = defineProps<{
  applicationConfig: AppConfigObject
  currentContent: ArrayBuffer
  resource: Resource
  isReadOnly?: boolean
}>()

const { $gettext } = useGettext()

setupArgon2()

const database = shallowRef<kdbxweb.Kdbx | null>(null)
const databaseKey = ref(0)
const isUnlocking = ref(false)
const unlockError = ref('')
// the key stays in memory only, to open the file again when its content changes
let credentials: kdbxweb.Credentials | null = null

const groups = computed(() => {
  const db = unref(database)
  return db ? getGroups(db) : []
})

async function load(withCredentials: kdbxweb.Credentials) {
  database.value = await kdbxweb.Kdbx.load(props.currentContent.slice(0), withCredentials)
  databaseKey.value++
  credentials = withCredentials
}

function getUnlockError(error: unknown) {
  if (isInvalidKeyError(error)) {
    return $gettext('Wrong password')
  }
  if (error instanceof UnsupportedBrowserError) {
    return $gettext('This browser is too old to open the database')
  }
  return $gettext('The database could not be opened')
}

async function unlock(password: string) {
  isUnlocking.value = true
  unlockError.value = ''
  try {
    await load(new kdbxweb.Credentials(kdbxweb.ProtectedValue.fromString(password)))
  } catch (error) {
    console.error(error)
    unlockError.value = getUnlockError(error)
  } finally {
    isUnlocking.value = false
  }
}

watch(
  () => props.currentContent,
  async () => {
    if (!credentials) {
      return
    }
    try {
      await load(credentials)
    } catch (error) {
      console.error(error)
      database.value = null
      credentials = null
    }
  }
)
</script>
