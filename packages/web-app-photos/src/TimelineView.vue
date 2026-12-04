<template>
  <div class="ext:flex ext:h-full ext:flex-col ext:bg-role-surface">
    <header
      class="ext:flex ext:flex-wrap ext:items-baseline ext:gap-x-3 ext:px-4 ext:pt-4 ext:pb-2"
    >
      <photos-breadcrumb :items="[{ text: $gettext('Timeline') }]" />
      <span v-if="total !== null" class="ext:text-sm ext:text-role-on-surface-variant">
        {{ countLabel }}
      </span>
      <button
        v-if="filter"
        type="button"
        class="ext:flex ext:cursor-pointer ext:items-center ext:gap-1.5 ext:rounded-full ext:border-0 ext:bg-role-secondary-container ext:px-3 ext:py-1 ext:text-xs ext:text-role-on-secondary-container ext:hover:opacity-80"
        :class="{ 'ext:font-mono': !filterLabel }"
        :aria-label="$gettext('Remove filter')"
        :title="$gettext('Remove filter')"
        @click="clearFilter"
      >
        {{ filterLabel || filter }}
        <oc-icon name="close" size="small" fill-type="line" />
      </button>
    </header>
    <div class="ext:min-h-0 ext:flex-1 ext:px-4 ext:pb-2">
      <photo-timeline
        ref="timeline"
        query="mediatype:image"
        :aggregation-filters="aggregationFilters"
        class="ext:h-full"
        @loaded="total = $event"
      >
        <template #leading>
          <memory-strip
            v-if="memoryGroups.length && !filter"
            :groups="memoryGroups"
            :mode="memoryMode"
            class="ext:mb-6"
            @select="showInTimeline"
          />
        </template>
      </photo-timeline>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { queryItemAsString, useRouteQuery, useRouter } from '@opencloud-eu/web-pkg'
import { formatCount } from './helpers'
import { Photo } from './types'
import { useMemories } from './composables/useMemories'
import MemoryStrip from './components/MemoryStrip.vue'
import PhotosBreadcrumb from './components/PhotosBreadcrumb.vue'
import PhotoTimeline from './components/PhotoTimeline.vue'

const { $ngettext, current: currentLanguage } = useGettext()
const router = useRouter()

// a drilldown from the statistics page: the aggregation filter of the picked
// bucket (`{field}:{aggregationFilterToken}`) and what to call it. The token
// is opaque, so a link without the label shows the raw filter (in mono).
const filterQuery = useRouteQuery('filter')
const filterLabelQuery = useRouteQuery('filterLabel')
const filter = computed(() => queryItemAsString(unref(filterQuery)) ?? '')
const filterLabel = computed(() => queryItemAsString(unref(filterLabelQuery)) ?? '')
const aggregationFilters = computed(() => (unref(filter) ? [unref(filter)] : []))

function clearFilter() {
  const rest = { ...unref(router.currentRoute).query }
  delete rest.filter
  delete rest.filterLabel
  router.replace({ query: rest })
}

const total = ref<number | null>(null)

const timeline = ref<InstanceType<typeof PhotoTimeline> | null>(null)

const { groups: memoryGroups, mode: memoryMode, load: loadMemories } = useMemories()

function showInTimeline(photo: Photo) {
  timeline.value?.scrollToPhoto(photo)
}
onMounted(() => {
  // fire and forget: the timeline must not wait for the anniversary lookups
  loadMemories().catch(() => {
    memoryGroups.value = []
  })
})

const countLabel = computed(() =>
  $ngettext('%{ n } photo', '%{ n } photos', total.value ?? 0, {
    n: formatCount(total.value ?? 0, currentLanguage)
  })
)
</script>
