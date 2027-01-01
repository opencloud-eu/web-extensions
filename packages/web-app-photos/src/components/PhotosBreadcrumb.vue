<template>
  <oc-breadcrumb :items="items" :max-width="-1" />
</template>

<script setup lang="ts">
import { computed } from 'vue'

const { page } = defineProps<{ page: string }>()

const items = computed(() => [{ text: page, isStaticNav: true }])
</script>
