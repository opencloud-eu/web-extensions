<template>
  <div class="ext:h-full ext:overflow-y-auto ext:bg-role-surface">
    <div class="ext:flex ext:flex-col ext:gap-8 ext:px-4 ext:py-4">
      <header>
        <photos-breadcrumb :page="$gettext('Statistics')" />
        <p
          v-if="libraryFacts.length"
          class="ext:m-0 ext:mt-3 ext:flex ext:flex-wrap ext:items-baseline ext:gap-x-2 ext:gap-y-1 ext:text-sm ext:text-role-on-surface-variant"
        >
          <template v-for="(item, index) in libraryFacts" :key="item.label">
            <span class="ext:whitespace-nowrap">
              <span class="ext:font-semibold ext:tabular-nums ext:text-role-on-surface">{{
                item.value
              }}</span>
              {{ item.label }}
            </span>
            <span v-if="index < libraryFacts.length - 1" aria-hidden="true">·</span>
          </template>
        </p>
      </header>

      <div v-if="loading" class="ext:flex ext:justify-center ext:py-24">
        <oc-spinner size="large" :aria-label="$gettext('Loading your photo library')" />
      </div>

      <div
        v-else-if="error"
        class="ext:rounded-xl ext:border ext:border-role-outline-variant ext:p-6 ext:text-sm ext:text-role-on-surface-variant"
      >
        {{ $gettext('The photo library could not be loaded.') }}
        <span class="ext:font-mono ext:text-xs">{{ error }}</span>
      </div>

      <template v-else>
        <div class="ext:grid ext:grid-cols-1 ext:gap-5 ext:lg:grid-cols-3">
          <section-card :title="$gettext('Photos over time')" class="ext:lg:col-span-2">
            <activity-chart v-if="monthly" :aggregation="monthly" @select="openDate" />
          </section-card>

          <section-card :title="$gettext('Your cameras')">
            <bar-list
              v-if="cameras.length"
              :buckets="cameras"
              :other-count="otherCamerasCount"
              @select="openCamera"
            />
            <p v-else class="ext:m-0 ext:text-sm ext:text-role-on-surface-variant">
              {{ $gettext('No camera information yet.') }}
            </p>
          </section-card>

          <section-card :title="$gettext('Through the year')">
            <div class="ext:mb-3 ext:flex ext:items-center ext:gap-2">
              <oc-button
                appearance="raw"
                :aria-label="$gettext('Previous year')"
                :disabled="!hasPreviousYear"
                @click="showYear(calendarYear - 1)"
              >
                <oc-icon name="arrow-left-s" fill-type="line" />
              </oc-button>
              <span class="ext:font-semibold ext:tabular-nums" data-testid="calendar-year">{{
                calendarYear
              }}</span>
              <oc-button
                appearance="raw"
                :aria-label="$gettext('Next year')"
                :disabled="!hasNextYear"
                @click="showYear(calendarYear + 1)"
              >
                <oc-icon name="arrow-right-s" fill-type="line" />
              </oc-button>
              <span class="ext:text-sm ext:text-role-on-surface-variant">{{
                calendarTotalLabel
              }}</span>
            </div>
            <calendar-heatmap :days="calendarDays" @select="openDate" />
          </section-card>

          <section-card :title="$gettext('Tags')">
            <tag-chips v-if="tags?.buckets?.length" :aggregation="tags" @select="openTag" />
            <p v-else class="ext:m-0 ext:text-sm ext:text-role-on-surface-variant">
              {{ $gettext('No tagged photos yet.') }}
            </p>
          </section-card>

          <section-card :title="$gettext('How you shoot')">
            <ExifFacts v-if="exifFacts.length" :facts="exifFacts" />
            <p v-else class="ext:m-0 ext:text-sm ext:text-role-on-surface-variant">
              {{ $gettext('No camera metadata yet.') }}
            </p>
          </section-card>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useRouter } from '@opencloud-eu/web-pkg'
import { formatBytes, formatCount } from '../helpers'
import { TIMELINE_ROUTE } from '../routes'
import { SearchBucket } from '../types'
import { bucketFilter } from '../composables/usePhotoQueries'
import PhotosBreadcrumb from '../components/PhotosBreadcrumb.vue'
import { usePhotoCalendar } from './composables/usePhotoCalendar'
import { usePhotoLibrary } from './composables/usePhotoLibrary'
import ActivityChart from './components/ActivityChart.vue'
import BarList from './components/BarList.vue'
import CalendarHeatmap from './components/CalendarHeatmap.vue'
import ExifFacts from './components/ExifFacts.vue'
import SectionCard from './components/SectionCard.vue'
import TagChips from './components/TagChips.vue'

const { $gettext, $ngettext, current: currentLanguage } = useGettext()
const router = useRouter()

/** opens the timeline at a day "YYYY-MM-DD" or a month "YYYY-MM" */
function openDate(date: string) {
  router.push({ name: TIMELINE_ROUTE, query: { date } })
}

/** opens the timeline narrowed to the photos the bucket counted */
function openBucket(field: string, bucket: SearchBucket) {
  router.push({ name: TIMELINE_ROUTE, query: { filter: bucketFilter(field, bucket) } })
}

function openCamera(bucket: SearchBucket) {
  openBucket('photo.cameraModel', bucket)
}

function openTag(bucket: SearchBucket) {
  openBucket('@libre.graph.tags', bucket)
}

const { load, loading, error, stats, cameras, otherCamerasCount, monthly, years, tags, exifFacts } =
  usePhotoLibrary()

const { year: calendarYear, days: calendarDays, show: showYear } = usePhotoCalendar()

const hasPreviousYear = computed(() => unref(years).some((y) => y < unref(calendarYear)))
const hasNextYear = computed(() => unref(years).some((y) => y > unref(calendarYear)))

const calendarTotalLabel = computed(() => {
  const total = unref(calendarDays).reduce((sum, day) => sum + day.count, 0)
  return $ngettext('%{ n } photo', '%{ n } photos', total, {
    n: formatCount(total, currentLanguage)
  })
})

onMounted(async () => {
  await load()
  // the calendar opens on the year of the newest photo
  const newest = unref(years).at(-1)
  if (newest !== undefined) {
    showYear(newest)
  }
})

const libraryFacts = computed(() => {
  const s = unref(stats)
  if (!s) {
    return []
  }
  const language = currentLanguage
  const items: { value: string; label: string }[] = [
    { value: formatCount(s.totalPhotos, language), label: $gettext('photos') }
  ]
  if (s.totalBytes) {
    items.push({ value: formatBytes(s.totalBytes, language), label: '' })
  }
  if (s.cameraCount) {
    items.push({ value: formatCount(s.cameraCount, language), label: $gettext('cameras') })
  }
  if (s.videoCount) {
    items.push({ value: formatCount(s.videoCount, language), label: $gettext('videos') })
  }
  return items
})
</script>
