<template>
  <div ref="rootEl" class="ext:relative ext:min-h-0 ext:flex-1">
    <div
      ref="scroller"
      class="photos-timeline-scroller ext:h-full ext:overflow-y-auto ext:pr-12"
      @scroll.passive="onScroll"
    >
      <div ref="leadingEl"><slot name="leading" /></div>

      <div v-if="loading" class="ext:flex ext:justify-center ext:py-24">
        <oc-spinner size="medium" :aria-label="$gettext('Loading timeline')" />
      </div>

      <div
        v-else-if="error"
        class="ext:flex ext:flex-col ext:items-center ext:gap-3 ext:py-16 ext:text-sm ext:text-role-on-surface-variant"
      >
        <span>{{ $gettext('The timeline could not be loaded.') }}</span>
        <oc-button @click="loadTimeline">{{ $gettext('Try again') }}</oc-button>
      </div>

      <no-content-message v-else-if="!sections.length" icon="image" class="ext:py-16">
        <template #message>
          <span>{{
            aggregationFilters.length
              ? $gettext('No photos match the current filter.')
              : $gettext('No photos with a taken date found.')
          }}</span>
        </template>
      </no-content-message>

      <template v-else>
        <section
          v-for="section in sections"
          :key="section.key"
          :ref="(el) => setSectionEl(section.key, el as HTMLElement | null)"
          class="ext:mb-6"
          :style="sectionStyle(section)"
        >
          <timeline-month
            :section="section"
            :attach="attachThumbnail"
            :estimated-height="estimateHeight(section)"
            @open="openPhoto"
            @retry="fillSection(section)"
          />
        </section>
      </template>
    </div>

    <!-- z above the sticky day headers, the bubble reaches into the content area -->
    <div
      v-if="sections.length > 1"
      class="ext:absolute ext:top-0 ext:right-0 ext:bottom-0 ext:z-20"
    >
      <timeline-scrubber
        :sections="sections"
        :active-key="activeKey"
        :position="scrollPosition"
        @scrub="onScrub"
        @scrub-start="startScrub"
        @scrub-end="endScrub"
      />
    </div>

    <div
      v-if="activeKey"
      class="ext:pointer-events-none ext:absolute ext:top-2 ext:right-14 ext:z-20 ext:rounded-full ext:bg-role-inverse-surface ext:px-3 ext:py-1 ext:text-xs ext:font-medium ext:text-role-inverse-on-surface ext:transition-opacity ext:duration-300"
      :class="scrolling && !scrubbing ? 'ext:opacity-100' : 'ext:opacity-0'"
    >
      {{ monthYearLabel(activeKey, currentLanguage) }}
    </div>

    <back-to-top-button :visible="showBackToTop" @click="backToTop" />

    <photo-lightbox
      v-if="lightboxPhoto"
      :photo="lightboxPhoto"
      :has-prev="lightboxHasPrev"
      :has-next="lightboxHasNext"
      :preload="lightboxPreload"
      :previous="lightboxPrevious"
      :thumbnail-box="thumbnailBox"
      @close="onLightboxClose"
      @prev="stepLightbox(-1)"
      @next="stepLightbox(1)"
      @rewind="rewindLightbox"
    />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, unref, watch, type CSSProperties } from 'vue'
import { useGettext } from 'vue3-gettext'
import { NoContentMessage } from '@opencloud-eu/web-pkg'
import { Photo } from '../../types'
import { ThumbnailBox } from '../../lightbox/heroGeometry'
import { monthYearLabel } from '../../helpers'
import { usePhotoImages } from '../../composables/usePhotoImages'
import { useLightboxNavigation } from '../../lightbox/composables/useLightboxNavigation'
import PhotoLightbox from '../../lightbox/PhotoLightbox.vue'
import { useActiveSection } from '../composables/useActiveSection'
import { useDayAnchor } from '../composables/useDayAnchor'
import { useLeadingArea } from '../composables/useLeadingArea'
import { TimelineSection, usePhotoTimeline } from '../composables/usePhotoTimeline'
import { useScrollPursuit } from '../composables/useScrollPursuit'
import { useViewportFills } from '../composables/useViewportFills'
import BackToTopButton from './BackToTopButton.vue'
import TimelineMonth from './TimelineMonth.vue'
import TimelineScrubber from './TimelineScrubber.vue'

const ROW_ESTIMATE_HEIGHT = 180
/** average justified tile incl. gap at ~4:3 and 176px row height */
const TILE_ESTIMATE_WIDTH = 240
const SCROLL_IDLE_MS = 800
const STICKY_HEADER_HEIGHT = 48

const { aggregationFilters = [] } = defineProps<{
  /** `{field}:{aggregationFilterToken}` entries of a drilldown */
  aggregationFilters?: string[]
}>()
const emit = defineEmits<{ loaded: [total: number] }>()

const { $gettext, current: currentLanguage } = useGettext()
const { attachThumbnail } = usePhotoImages()

const { sections, loading, error, total, load, fillSection } = usePhotoTimeline(
  () => aggregationFilters
)

const rootEl = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const leadingEl = ref<HTMLElement | null>(null)
const scrolling = ref(false)
const showBackToTop = ref(false)

useLeadingArea(leadingEl, scroller)

const sectionEls = new Map<string, HTMLElement>()
// fills change the content height without a scroll event
let sectionResizeObserver: ResizeObserver | undefined
let scrollIdleTimer: ReturnType<typeof setTimeout> | undefined

function updateBackToTop() {
  const container = unref(scroller)
  showBackToTop.value = !!container && container.scrollTop > container.clientHeight * 1.5
}

const {
  activeKey,
  scrollPosition,
  measure: measureSections,
  offsetOf: sectionOffset,
  update: updateActiveSection,
  scheduleUpdate: scheduleActiveSectionUpdate,
  dispose: disposeActiveSection
} = useActiveSection({ scroller, sectionEls, sections })

const {
  scrubbing,
  start: startFills,
  observe: observeFill,
  unobserve: unobserveFill,
  startScrub,
  endScrub,
  dispose: disposeFills
} = useViewportFills({ scroller, sectionEls, sections, fillSection })

const {
  writeTopmostDay,
  hold: holdAnchor,
  release: releaseAnchor,
  restore: restoreAnchor,
  listen: listenForAnchorRelease,
  dispose: disposeAnchor
} = useDayAnchor({
  scroller,
  sectionEls,
  sections,
  activeKey,
  fillSection,
  onScrolled: updateBackToTop
})

const { scrollToPhoto: pursuePhoto, cancelPursuit } = useScrollPursuit({
  scroller,
  host: rootEl,
  sectionEls,
  sections,
  fillSection,
  onScrolled: updateBackToTop
})

const {
  lightboxPhoto,
  hasPrev: lightboxHasPrev,
  hasNext: lightboxHasNext,
  preload: lightboxPreload,
  previous: lightboxPrevious,
  open: openPhoto,
  step: stepLightbox,
  close: closeLightbox,
  restore: restoreLightbox,
  rewind: rewindLightbox
} = useLightboxNavigation(sections, fillSection)

function setSectionEl(key: string, el: HTMLElement | null) {
  const existing = sectionEls.get(key)
  if (existing && existing !== el) {
    unobserveFill(existing)
    sectionResizeObserver?.unobserve(existing)
    sectionEls.delete(key)
  }
  if (el) {
    sectionEls.set(key, el)
    el.dataset.sectionKey = key
    observeFill(el)
    sectionResizeObserver?.observe(el)
  }
}

function estimateHeight(section: TimelineSection): number {
  // full month: a capped estimate would make big months jump when they fill
  const width = unref(scroller)?.clientWidth ?? 1200
  const perRow = Math.max(2, Math.floor(width / TILE_ESTIMATE_WIDTH))
  return Math.max(1, Math.ceil(section.count / perRow)) * ROW_ESTIMATE_HEIGHT
}

function sectionStyle(section: TimelineSection): CSSProperties {
  // native virtualization; HEIGHT only, the shorthand would also set an
  // intrinsic WIDTH and push the scrubber rail off the screen
  return {
    contentVisibility: 'auto',
    containIntrinsicHeight: `auto ${estimateHeight(section)}px`
  }
}

function scrollToPhoto(photo: Photo) {
  // the pursuit and a still-armed ?date anchor would fight over scrollTop
  releaseAnchor()
  return pursuePhoto(photo)
}

defineExpose({ scrollToPhoto })

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

/** where the tile of a photo is; reveal scrolls it into view first */
async function thumbnailBox(photo: Photo, reveal: boolean): Promise<ThumbnailBox | null> {
  const container = unref(scroller)
  const tile = container?.querySelector<HTMLElement>(`[data-photo-id="${CSS.escape(photo.id)}"]`)
  if (!container || !tile) {
    return null
  }
  const bounds = container.getBoundingClientRect()
  let rect = tile.getBoundingClientRect()
  const inside = rect.top >= bounds.top + STICKY_HEADER_HEIGHT && rect.bottom <= bounds.bottom
  if (reveal && !inside) {
    cancelPursuit()
    releaseAnchor()
    tile.scrollIntoView({ block: 'center' })
    await nextFrame()
    await nextFrame()
    rect = tile.getBoundingClientRect()
  }
  if (rect.height <= 0 || rect.bottom <= bounds.top || rect.top >= bounds.bottom) {
    return null
  }
  const { left, top, width, height } = rect
  const radius = parseFloat(getComputedStyle(tile).borderTopLeftRadius) || 0
  return { left, top, width, height, radius }
}

function onLightboxClose() {
  const photo = unref(lightboxPhoto)
  closeLightbox()
  if (photo) {
    // reveal where the lightbox journey ended, glow included
    scrollToPhoto(photo)
  }
}

function backToTop() {
  cancelPursuit()
  // a still-armed ?date anchor would re-scroll to its month on the next fill
  releaseAnchor()
  const container = unref(scroller)
  if (container) {
    container.scrollTop = 0
    showBackToTop.value = false
  }
}

function onScrub(key: string, within: number) {
  cancelPursuit()
  releaseAnchor()
  const container = unref(scroller)
  const el = sectionEls.get(key)
  if (!container || !el) {
    return
  }
  container.scrollTop = sectionOffset(key, within) ?? el.offsetTop + within * el.offsetHeight
  updateBackToTop()
}

function onScrollIdle() {
  scrolling.value = false
  // the open photo owns ?date, it names the month to restore the photo from
  if (!unref(lightboxPhoto)) {
    writeTopmostDay()
  }
}

function onScroll() {
  scrolling.value = true
  updateBackToTop()
  clearTimeout(scrollIdleTimer)
  scrollIdleTimer = setTimeout(onScrollIdle, SCROLL_IDLE_MS)
  scheduleActiveSectionUpdate()
}

async function loadTimeline() {
  await load()
  emit('loaded', unref(total))
  await nextTick()
  await restoreAnchor()
}

onMounted(async () => {
  startFills()
  sectionResizeObserver = new ResizeObserver(() => {
    measureSections()
    holdAnchor()
    scheduleActiveSectionUpdate()
  })
  listenForAnchorRelease()
  await loadTimeline()
  restoreLightbox()
  updateActiveSection()
})

watch(() => [...aggregationFilters], loadTimeline)

onBeforeUnmount(() => {
  cancelPursuit()
  disposeFills()
  disposeAnchor()
  disposeActiveSection()
  sectionResizeObserver?.disconnect()
  clearTimeout(scrollIdleTimer)
})
</script>
