<template>
  <button
    v-if="casting"
    type="button"
    class="ext:flex ext:cursor-pointer ext:items-center ext:gap-1.5 ext:rounded-full ext:border-0 ext:bg-role-secondary-container ext:px-3 ext:py-1 ext:text-xs ext:text-role-on-secondary-container ext:hover:opacity-80"
    :aria-label="stopLabel"
    :title="stopLabel"
    @click="disconnect"
  >
    <oc-icon name="cast" size="small" fill-type="fill" />
    {{ receiverName }}
    <oc-icon name="close" size="small" fill-type="line" />
  </button>
</template>

<script setup lang="ts">
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { usePhotoCast } from '../composables/usePhotoCast'

const { $gettext } = useGettext()
const { casting, receiverName, disconnect } = usePhotoCast()

const stopLabel = computed(() =>
  $gettext('Stop showing on »%{ device }«', { device: unref(receiverName) ?? '' })
)
</script>
