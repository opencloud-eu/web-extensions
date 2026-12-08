<template>
  <KeepassDatabase v-bind="props" />
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import type { Resource } from '@opencloud-eu/web-client'
import { AppLoadingSpinner, type AppConfigObject } from '@opencloud-eu/web-pkg'

// The app wrapper reads the props this component declares, so it can't be an async component
// itself. Everything that needs kdbxweb is loaded once a database gets opened.
const props = defineProps<{
  applicationConfig: AppConfigObject
  currentContent: ArrayBuffer
  resource: Resource
  isReadOnly?: boolean
}>()

const KeepassDatabase = defineAsyncComponent({
  loader: () => import('./KeepassDatabase.vue'),
  loadingComponent: AppLoadingSpinner
})
</script>
