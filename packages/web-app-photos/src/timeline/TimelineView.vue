<template>
  <div class="ext:flex ext:h-full ext:min-w-0 ext:flex-col ext:bg-role-surface">
    <header
      class="ext:flex ext:flex-wrap ext:items-baseline ext:gap-x-3 ext:px-4 ext:pt-4 ext:pb-2"
    >
      <photos-breadcrumb :page="$gettext('Timeline')" />
      <span v-if="total !== null" class="ext:text-sm ext:text-role-on-surface-variant">
        {{ countLabel }}
      </span>
      <button
        v-if="filter"
        type="button"
        class="ext:flex ext:cursor-pointer ext:items-center ext:gap-1.5 ext:rounded-full ext:border-0 ext:bg-role-secondary-container ext:px-3 ext:py-1 ext:text-xs ext:text-role-on-secondary-container ext:hover:opacity-80"
        :aria-label="$gettext('Remove filter')"
        :title="$gettext('Remove filter')"
        @click="clearFilter"
      >
        {{ filterLabel }}
        <oc-icon name="close" size="small" fill-type="line" />
      </button>
      <cast-indicator class="ext:ml-auto" />
    </header>
    <div class="ext:min-h-0 ext:flex-1 ext:px-4 ext:pb-2">
      <photo-timeline
        ref="timeline"
        :aggregation-filters="aggregationFilters"
        class="ext:h-full"
        @loaded="total = $event"
      >
        <template #leading>
          <memory-strip
            v-if="memoryGroups.length && !filter"
            :groups="memoryGroups"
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
import { formatCount } from '../helpers'
import { Photo } from '../types'
import { parseBucketFilter } from '../composables/usePhotoQueries'
import CastIndicator from '../components/CastIndicator.vue'
import PhotosBreadcrumb from '../components/PhotosBreadcrumb.vue'
import { useMemories } from './composables/useMemories'
import MemoryStrip from './components/MemoryStrip.vue'
import PhotoTimeline from './components/PhotoTimeline.vue'

const { $gettext, $ngettext, current: currentLanguage } = useGettext()
const router = useRouter()

// a drilldown from the statistics page: the aggregation filter of the picked
// bucket (`{field}:{aggregationFilterToken}`). Its name is not part of the
// link: it is read from the token, which stands for exactly the key the
// filter matches, so the name cannot differ from what the photos are.
const filterQuery = useRouteQuery('filter')
const filter = computed(() => queryItemAsString(unref(filterQuery)) ?? '')
const aggregationFilters = computed(() => (unref(filter) ? [unref(filter)] : []))

const filterLabel = computed(() => {
  const { field, key: name } = parseBucketFilter(unref(filter))
  if (name === undefined) {
    return $gettext('Filtered')
  }
  switch (field) {
    case 'photo.cameraModel':
      return $gettext('Camera: %{ name }', { name })
    case '@libre.graph.tags':
      return $gettext('Tag: %{ name }', { name })
    default:
      return $gettext('Filtered')
  }
})

function clearFilter() {
  // from the location: it also carries the day the timeline wrote on its own
  const query = Object.fromEntries(new URL(window.location.href).searchParams)
  delete query.filter
  router.replace({ query })
}

const total = ref<number | null>(null)

const timeline = ref<InstanceType<typeof PhotoTimeline> | null>(null)

const { groups: memoryGroups, load: loadMemories } = useMemories()

function showInTimeline(photo: Photo) {
  unref(timeline)?.scrollToPhoto(photo)
}
onMounted(() => {
  // fire and forget: the timeline must not wait for the anniversary lookups
  loadMemories().catch(() => {
    memoryGroups.value = []
  })
})

const countLabel = computed(() =>
  $ngettext('%{ n } photo', '%{ n } photos', unref(total) ?? 0, {
    n: formatCount(unref(total) ?? 0, currentLanguage)
  })
)
</script>
