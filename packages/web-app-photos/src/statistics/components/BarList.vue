<template>
  <ul
    class="ext:m-0 ext:flex ext:list-none ext:flex-col ext:gap-3 ext:p-0"
    @mouseleave="hovered = null"
  >
    <li v-for="row in rows" :key="row.id" @mouseenter="hovered = row.id">
      <component
        :is="row.bucket ? 'button' : 'div'"
        :type="row.bucket ? 'button' : undefined"
        class="ext:m-0 ext:flex ext:w-full ext:flex-col ext:gap-1 ext:border-0 ext:bg-transparent ext:p-0 ext:text-left"
        :class="row.bucket ? 'ext:cursor-pointer' : ''"
        @click="row.bucket && emit('select', row.bucket)"
      >
        <div class="ext:flex ext:items-baseline ext:justify-between ext:gap-3">
          <span class="ext:truncate ext:text-sm ext:text-role-on-surface">{{ row.label }}</span>
          <span class="ext:font-mono ext:text-xs ext:tabular-nums ext:text-role-on-surface-variant">
            {{ formatCount(row.count, currentLanguage) }}
          </span>
        </div>
        <div
          class="ext:h-1.5 ext:overflow-hidden ext:rounded-full ext:bg-role-surface-container-high"
        >
          <div
            class="ext:h-full ext:rounded-full ext:transition-opacity"
            :class="[
              row.bucket ? 'ext:bg-role-secondary' : 'ext:bg-role-outline',
              hovered && hovered !== row.id ? 'ext:opacity-55' : 'ext:opacity-90'
            ]"
            :style="{ width: `${(row.count / max) * 100}%` }"
          />
        </div>
      </component>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { SearchBucket } from '../../types'
import { formatCount } from '../../helpers'

interface Row {
  id: string
  label: string
  count: number
  /** the bucket a click drills into, none for the row of the others */
  bucket?: SearchBucket
}

const { buckets, otherCount = 0 } = defineProps<{
  buckets: SearchBucket[]
  /** what all buckets beyond the listed ones count together */
  otherCount?: number
}>()

const emit = defineEmits<{ select: [bucket: SearchBucket] }>()

const { $gettext, current: currentLanguage } = useGettext()

const hovered = ref<string | null>(null)

const rows = computed<Row[]>(() => {
  const listed = buckets.map((bucket) => ({
    id: `bucket:${bucket.key}`,
    label: bucket.key,
    count: bucket.count,
    bucket
  }))
  return otherCount > 0
    ? [...listed, { id: 'other', label: $gettext('Other'), count: otherCount }]
    : listed
})

const max = computed(() => Math.max(...unref(rows).map((row) => row.count), 1))
</script>
