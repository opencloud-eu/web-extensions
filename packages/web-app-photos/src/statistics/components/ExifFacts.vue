<template>
  <dl class="ext:m-0 ext:grid ext:grid-cols-2 ext:gap-4">
    <div
      v-for="fact in facts"
      :key="fact.kind"
      class="ext:min-w-0 ext:rounded-lg ext:bg-role-surface-container ext:px-3.5 ext:py-3"
    >
      <dt class="ext:text-xs ext:text-role-on-surface-variant">
        {{ presentation[fact.kind].title }}
      </dt>
      <dd
        class="ext:m-0 ext:mt-1 ext:font-mono ext:text-lg ext:tabular-nums ext:text-role-on-surface"
      >
        {{ presentation[fact.kind].format(fact.value) }}
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { ExifFact, ExifFactKind } from '../composables/usePhotoLibrary'

const { facts } = defineProps<{ facts: ExifFact[] }>()

const { $gettext } = useGettext()

const presentation = computed<
  Record<ExifFactKind, { title: string; format: (value: number) => string }>
>(() => ({
  focalLength: { title: $gettext('Focal length'), format: (value) => `${value.toFixed(1)} mm` },
  fNumber: { title: $gettext('Aperture'), format: (value) => `f/${value.toFixed(1)}` },
  iso: { title: $gettext('ISO'), format: (value) => String(Math.round(value)) },
  imageWidth: { title: $gettext('Image width'), format: (value) => `${Math.round(value)} px` }
}))
</script>
