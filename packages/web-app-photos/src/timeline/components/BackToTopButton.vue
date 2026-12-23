<template>
  <transition
    enter-active-class="ext:transition-opacity ext:duration-200"
    leave-active-class="ext:transition-opacity ext:duration-200"
    enter-from-class="ext:opacity-0"
    leave-to-class="ext:opacity-0"
  >
    <button
      v-if="visible"
      type="button"
      class="ext:absolute ext:right-14 ext:bottom-4 ext:z-20 ext:flex ext:size-10 ext:cursor-pointer ext:items-center ext:justify-center ext:rounded-full ext:border-0 ext:bg-role-inverse-surface ext:text-role-inverse-on-surface ext:shadow-md ext:hover:opacity-90"
      :aria-label="$gettext('Back to top')"
      :title="$gettext('Back to top')"
      @click="emit('click')"
    >
      <oc-icon name="arrow-up" fill-type="line" />
    </button>
  </transition>
</template>

<script setup lang="ts">
import { useGettext } from 'vue3-gettext'

const { visible } = defineProps<{ visible: boolean }>()

const emit = defineEmits<{ click: [] }>()

const { $gettext } = useGettext()
</script>
