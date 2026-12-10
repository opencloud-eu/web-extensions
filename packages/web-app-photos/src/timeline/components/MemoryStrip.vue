<template>
  <section class="ext:relative" :aria-label="$gettext('Memories')">
    <div
      ref="scrollerEl"
      class="photos-hidden-scrollbar ext:flex ext:snap-x ext:gap-2 ext:overflow-x-auto ext:rounded-lg"
      @scroll.passive="updateEdges"
    >
      <button
        v-for="card in cards"
        :key="card.photo.id"
        type="button"
        class="ext:relative ext:aspect-video ext:h-44 ext:shrink-0 ext:cursor-pointer ext:snap-start ext:overflow-hidden ext:rounded-lg ext:border-0 ext:bg-cover ext:bg-center ext:p-0 ext:text-left ext:focus-visible:outline-2 ext:focus-visible:-outline-offset-2 ext:focus-visible:outline-role-primary"
        :style="artStyle(card.photo)"
        :aria-label="showInTimelineLabel(card.photo)"
        :title="dayLabel(card.photo.takenDateTime.slice(0, 10), currentLanguage)"
        @click="emit('select', card.photo)"
      >
        <span
          class="ext:absolute ext:inset-x-0 ext:bottom-0 ext:h-1/2 ext:bg-linear-to-t ext:from-black/60 ext:to-transparent"
        />
        <span class="ext:absolute ext:bottom-2.5 ext:left-3 ext:text-base ext:text-white">
          {{ yearsAgoLabel(card.yearsAgo) }}
        </span>
      </button>
    </div>
    <button
      v-if="canScrollBack"
      type="button"
      class="ext:left-3"
      :class="scrollButtonClasses"
      :aria-label="$gettext('Earlier memories')"
      @click="scrollByPage(-1)"
    >
      <oc-icon name="arrow-left-s" fill-type="line" />
    </button>
    <button
      v-if="canScrollOn"
      type="button"
      class="ext:right-3"
      :class="scrollButtonClasses"
      :aria-label="$gettext('More memories')"
      @click="scrollByPage(1)"
    >
      <oc-icon name="arrow-right-s" fill-type="line" />
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, unref, watch } from 'vue'
import { useGettext } from 'vue3-gettext'
import { MemoryGroup, Photo } from '../../types'
import { dayLabel, placeholderArtFor } from '../../helpers'

const { groups } = defineProps<{ groups: MemoryGroup[] }>()

const emit = defineEmits<{ select: [photo: Photo] }>()

const { $ngettext, $gettext, interpolate, current: currentLanguage } = useGettext()

const scrollButtonClasses =
  'ext:absolute ext:top-1/2 ext:flex ext:size-10 ext:-translate-y-1/2 ext:cursor-pointer ext:items-center ext:justify-center ext:rounded-full ext:border-0 ext:bg-role-surface ext:text-role-on-surface ext:shadow-md'

/** one photo of every year first, then the next one of every year, so each year shows early */
const cards = computed(() => {
  const longest = Math.max(0, ...groups.map((group) => group.photos.length))
  const result: { photo: Photo; yearsAgo: number }[] = []
  for (let i = 0; i < longest; i++) {
    for (const group of groups) {
      if (group.photos[i]) {
        result.push({ photo: group.photos[i], yearsAgo: group.yearsAgo })
      }
    }
  }
  return result
})

const scrollerEl = ref<HTMLElement | null>(null)
const canScrollBack = ref(false)
const canScrollOn = ref(false)
let resizeObserver: ResizeObserver | undefined

function updateEdges() {
  const scroller = unref(scrollerEl)
  if (!scroller) {
    return
  }
  canScrollBack.value = scroller.scrollLeft > 1
  canScrollOn.value = scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 1
}

function scrollByPage(direction: 1 | -1) {
  const scroller = unref(scrollerEl)
  scroller?.scrollBy({ left: direction * scroller.clientWidth * 0.8, behavior: 'smooth' })
}

onMounted(() => {
  resizeObserver = new ResizeObserver(updateEdges)
  if (unref(scrollerEl)) {
    resizeObserver.observe(unref(scrollerEl))
  }
})

onBeforeUnmount(() => resizeObserver?.disconnect())

watch(cards, () => nextTick(updateEdges))

function artStyle(photo: Photo) {
  if (photo.thumbnailUrl) {
    return { backgroundImage: `url(${photo.thumbnailUrl})` }
  }
  return { background: placeholderArtFor(photo.id) }
}

function yearsAgoLabel(yearsAgo: number): string {
  return $ngettext('%{ n } year ago', '%{ n } years ago', yearsAgo, { n: String(yearsAgo) })
}

function showInTimelineLabel(photo: Photo): string {
  return interpolate($gettext('Show %{ name } in the timeline'), { name: photo.name })
}
</script>
