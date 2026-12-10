<template>
  <div
    ref="rail"
    class="ext:relative ext:flex ext:h-full ext:w-12 ext:cursor-pointer ext:touch-none ext:flex-col ext:py-2 ext:select-none ext:focus-visible:outline-2 ext:focus-visible:-outline-offset-2 ext:focus-visible:outline-role-primary"
    role="slider"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="$gettext('Jump to month')"
    aria-valuemin="0"
    :aria-valuemax="sections.length - 1"
    :aria-valuenow="activeIndex"
    :aria-valuetext="activeKey ? monthYearLabel(activeKey, currentLanguage) : undefined"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="endDrag"
    @pointercancel="endDrag"
    @pointerleave="hovering = false"
    @keydown="onKeydown"
  >
    <div
      v-for="segment in segments"
      :key="segment.key"
      class="ext:relative ext:min-h-0 ext:w-full"
      :style="{ flexGrow: segment.weight }"
    >
      <span
        v-if="segment.yearLabel"
        class="ext:absolute ext:top-0 ext:right-4 ext:text-[10px] ext:leading-3 ext:font-medium ext:text-role-on-surface-variant"
      >
        {{ segment.yearLabel }}
      </span>
      <span
        class="ext:absolute ext:top-1/2 ext:right-1.5 ext:h-1 ext:w-1 ext:-translate-y-1/2 ext:rounded-full ext:transition-transform"
        :class="
          segment.key === activeKey
            ? 'ext:bg-role-primary ext:scale-150'
            : 'ext:bg-role-outline-variant'
        "
      />
    </div>

    <!-- current scroll position, draggable like a scrollbar thumb -->
    <span
      class="ext:pointer-events-none ext:absolute ext:right-0.5 ext:h-6 ext:w-1.5 ext:-translate-y-1/2 ext:rounded-full ext:bg-role-primary"
      :style="{ top: thumbTop }"
    />

    <!-- month under the pointer while hovering or dragging -->
    <span
      v-if="pointerLabel"
      class="ext:pointer-events-none ext:absolute ext:right-full ext:mr-2 ext:-translate-y-1/2 ext:rounded-full ext:bg-role-inverse-surface ext:px-3 ext:py-1 ext:text-xs ext:font-medium ext:whitespace-nowrap ext:text-role-inverse-on-surface"
      :style="{ top: `${pointerY}px` }"
    >
      {{ pointerLabel }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { distributeWithMinimums, monthYearLabel, spacedOut } from '../../helpers'
import { TimelineSection } from '../composables/usePhotoTimeline'

const RAIL_PADDING = 16
/** a month with fewer photos is as tall as one with this many, so it stays hittable */
const MIN_SEGMENT_COUNT = 8
/** how many months Page Up and Page Down move */
const PAGE_MONTHS = 12
const YEAR_LABEL_GAP = 14

const { sections, activeKey, position } = defineProps<{
  sections: TimelineSection[]
  activeKey: string | null
  /** current scroll position: month key plus 0..1 progress within that month */
  position: { key: string; within: number } | null
}>()

const emit = defineEmits<{
  scrub: [key: string, within: number]
  scrubStart: []
  scrubEnd: []
}>()

const { $gettext, current: currentLanguage } = useGettext()

const rail = ref<HTMLElement | null>(null)
const dragging = ref(false)
const hovering = ref(false)
const pointerY = ref(0)

const railHeight = ref(0)
let railResizeObserver: ResizeObserver | undefined

onMounted(() => {
  railResizeObserver = new ResizeObserver(([entry]) => {
    railHeight.value = entry.contentRect.height + RAIL_PADDING
  })
  if (unref(rail)) {
    railResizeObserver.observe(unref(rail))
  }
})

onBeforeUnmount(() => {
  railResizeObserver?.disconnect()
})

const segments = computed(() => {
  const counts = sections.map((section) => Math.max(section.count, MIN_SEGMENT_COUNT))
  const trackHeight = Math.max(unref(railHeight) - RAIL_PADDING, 0)
  const startsYear = sections.map(
    (section, index) =>
      index === 0 || section.key.slice(0, 4) !== sections[index - 1].key.slice(0, 4)
  )
  // a month that starts a year is at least as tall as its label
  const weights = trackHeight
    ? distributeWithMinimums(
        counts,
        startsYear.map((starts) => (starts ? YEAR_LABEL_GAP : 0)),
        trackHeight
      )
    : counts
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0)

  const yearStarts: { index: number; top: number }[] = []
  let cumulated = 0
  weights.forEach((weight, index) => {
    if (startsYear[index]) {
      yearStarts.push({ index, top: (cumulated / totalWeight) * trackHeight })
    }
    cumulated += weight
  })
  // when the rail is too short for every year, the labels that would overlap are left out
  const labeled = new Set(
    spacedOut(
      yearStarts.map(({ top }) => Math.round(top)),
      YEAR_LABEL_GAP
    ).map((position) => yearStarts[position].index)
  )

  return sections.map((section, index) => ({
    key: section.key,
    weight: weights[index],
    yearLabel: labeled.has(index) ? section.key.slice(0, 4) : undefined
  }))
})

// the rail lives in month space, never in content pixels, so rail, thumb and
// content agree even while fills change section heights
const thumbTop = computed(() => {
  // a dragged thumb stays under the pointer, the scroll position it causes
  // is measured in content and would pull it away
  if (unref(dragging)) {
    return `${(fractionAtY(unref(pointerY)) * 100).toFixed(3)}%`
  }
  if (!position || !unref(segments).length) {
    return '0%'
  }
  const totalWeight = unref(segments).reduce((sum, s) => sum + s.weight, 0)
  let cumulated = 0
  for (const segment of unref(segments)) {
    if (segment.key === position.key) {
      const within = Math.min(Math.max(position.within, 0), 1)
      return `${(((cumulated + segment.weight * within) / totalWeight) * 100).toFixed(3)}%`
    }
    cumulated += segment.weight
  }
  return '0%'
})

const pointerLabel = computed(() => {
  if (!unref(dragging) && !unref(hovering)) {
    return undefined
  }
  const target = segmentAtFraction(fractionAtY(unref(pointerY)))
  return target ? monthYearLabel(target.key, currentLanguage) : undefined
})

/** rail-relative y in px to a 0..1 fraction */
function fractionAtY(y: number): number {
  const el = unref(rail)
  if (!el) {
    return 0
  }
  return Math.min(Math.max(y / el.getBoundingClientRect().height, 0), 1)
}

/** maps a rail fraction onto a month and the progress within it */
function segmentAtFraction(fraction: number): { key: string; within: number } | undefined {
  if (!unref(segments).length) {
    return undefined
  }
  const totalWeight = unref(segments).reduce((sum, s) => sum + s.weight, 0)
  let cumulated = 0
  for (const segment of unref(segments)) {
    if (fraction * totalWeight <= cumulated + segment.weight) {
      return {
        key: segment.key,
        within: Math.min(Math.max((fraction * totalWeight - cumulated) / segment.weight, 0), 1)
      }
    }
    cumulated += segment.weight
  }
  return { key: unref(segments)[unref(segments).length - 1].key, within: 1 }
}

function railY(event: PointerEvent): number {
  const rect = unref(rail)?.getBoundingClientRect()
  if (!rect) {
    return 0
  }
  return Math.min(Math.max(event.clientY - rect.top, 0), rect.height)
}

function emitScrub() {
  const target = segmentAtFraction(fractionAtY(unref(pointerY)))
  if (target) {
    emit('scrub', target.key, target.within)
  }
}

function onPointerDown(event: PointerEvent) {
  dragging.value = true
  unref(rail)?.setPointerCapture(event.pointerId)
  pointerY.value = railY(event)
  emit('scrubStart')
  emitScrub()
}

function onPointerMove(event: PointerEvent) {
  pointerY.value = railY(event)
  if (event.pointerType === 'mouse') {
    hovering.value = true
  }
  if (unref(dragging)) {
    emitScrub()
  }
}

function endDrag() {
  if (!unref(dragging)) {
    return
  }
  dragging.value = false
  emit('scrubEnd')
}

const activeIndex = computed(() => sections.findIndex((section) => section.key === activeKey))

/** the month the key moves to, undefined for a key the rail does not handle */
function keyTarget(key: string): number | undefined {
  switch (key) {
    case 'ArrowUp':
      return unref(activeIndex) - 1
    case 'ArrowDown':
      return unref(activeIndex) + 1
    case 'PageUp':
      return unref(activeIndex) - PAGE_MONTHS
    case 'PageDown':
      return unref(activeIndex) + PAGE_MONTHS
    case 'Home':
      return 0
    case 'End':
      return sections.length - 1
  }
  return undefined
}

function onKeydown(event: KeyboardEvent) {
  const target = keyTarget(event.key)
  if (target === undefined) {
    return
  }
  event.preventDefault()
  const section = sections[Math.min(Math.max(target, 0), sections.length - 1)]
  if (section) {
    emit('scrub', section.key, 0)
  }
}
</script>
