<template>
  <oc-breadcrumb :items="items" :max-width="-1" class="ext:-ml-2" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { TIMELINE_ROUTE } from '../routes'

/** the app, followed by the page when it is not the timeline */
const { page = undefined } = defineProps<{ page?: string }>()

const { $gettext } = useGettext()

const items = computed(() =>
  [
    { text: $gettext('Photos'), to: { name: TIMELINE_ROUTE } },
    ...(page ? [{ text: page }] : [])
  ].map((item) => ({ ...item, isStaticNav: true }))
)
</script>
