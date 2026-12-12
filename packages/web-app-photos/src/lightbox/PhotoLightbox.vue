<template>
  <teleport to="body">
    <div
      ref="rootEl"
      role="dialog"
      aria-modal="true"
      :aria-label="photo.name"
      tabindex="-1"
      class="ext:fixed ext:inset-0 ext:z-50 ext:flex ext:flex-col ext:bg-black/95"
      @click.self="close"
    >
      <lightbox-toolbar
        :photo="photo"
        :playing="playing"
        @toggle-slideshow="toggleSlideshow"
        @close="close"
      />

      <div
        class="ext:pointer-events-none ext:relative ext:z-10 ext:shrink-0"
        :class="{ 'ext:invisible': !playing }"
      >
        <custom-component-target
          :key="photo.id"
          :extension-point="progressBarExtensionPoint"
          :component-props="{
            progress: slideProgress,
            active: true,
            updateInterval: SLIDE_PROGRESS_INTERVAL_MS
          }"
        />
      </div>

      <div
        ref="stageEl"
        class="ext:relative ext:min-h-0 ext:flex-1 ext:touch-none ext:overflow-hidden"
        :class="stageCursor"
        @click.self="onStageClick"
        @pointerdown="onStagePointerDown"
        @touchstart.passive="onStageTouchStart"
        @touchmove="onStageTouchMove"
        @touchend.passive="onStageTouchEnd"
        @touchcancel.passive="onStageTouchCancel"
        @wheel="zoomWheel"
      >
        <lightbox-slides
          ref="slides"
          :name="photo.name"
          :track-style="trackStyle"
          :zoom-style="transformStyle"
          :front-visible="frontVisible"
          :front-url="frontUrl"
          :back-url="backUrl"
          :prev-url="prevUrl"
          :next-url="nextUrl"
          :motion-url="motionPlaying ? motionVideoUrl : undefined"
          :motion-loop="motionLoop"
          :fade="!swapping"
          :hidden="flying"
          @motion-ended="onMotionEnded"
        />
        <lightbox-controls
          :photo="photo"
          :has-prev="hasPrev"
          :has-next="hasNext"
          :loading="showLoading"
          :original-offered="zoomed && originalState === 'idle'"
          :motion-playing="motionPlaying"
          :motion-loading="motionLoading"
          @prev="prev"
          @next="next"
          @load-original="upgradeToOriginal"
          @toggle-motion="toggleMotion"
        />
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { CustomComponentTarget } from '@opencloud-eu/web-pkg'
import { computed, onBeforeUnmount, ref, unref, watch } from 'vue'
import { Photo } from '../types'
import LightboxControls from './LightboxControls.vue'
import LightboxSlides from './LightboxSlides.vue'
import LightboxToolbar from './LightboxToolbar.vue'
import { useLightboxCast } from './composables/useLightboxCast'
import { ThumbnailBoxLookup, useLightboxHero } from './composables/useLightboxHero'
import { useLightboxHistory } from './composables/useLightboxHistory'
import { useLightboxImage } from './composables/useLightboxImage'
import { useLightboxKeyboard } from './composables/useLightboxKeyboard'
import { useLightboxMotion } from './composables/useLightboxMotion'
import {
  SLIDE_PROGRESS_INTERVAL_MS,
  useLightboxSlideshow
} from './composables/useLightboxSlideshow'
import { progressBarExtensionPoint } from './progressBar'
import { useLightboxSwipe } from './composables/useLightboxSwipe'
import { useLightboxZoom } from './composables/useLightboxZoom'

const {
  photo,
  hasPrev,
  hasNext,
  preload = null,
  previous = null,
  thumbnailBox = undefined
} = defineProps<{
  photo: Photo
  hasPrev: boolean
  hasNext: boolean
  /** upcoming photo, its large rendition is fetched ahead of time */
  preload?: Photo | null
  /** the photo before this one, when it is loaded already */
  previous?: Photo | null
  /** where the tile of a photo is, the photo flies out of it and back into it */
  thumbnailBox?: ThumbnailBoxLookup
}>()

const emit = defineEmits<{ close: []; prev: []; next: []; rewind: [] }>()

const { casting, confirmEndSlideshow, isDialogOpen } = useLightboxCast(() => photo)

const rootEl = ref<HTMLElement | null>(null)
const stageEl = ref<HTMLElement | null>(null)
const slides = ref<InstanceType<typeof LightboxSlides> | null>(null)

let closing = false

function close() {
  if (closing || isDialogOpen()) {
    return
  }
  if (unref(casting) && unref(playing)) {
    confirmEndSlideshow(closeNow)
    return
  }
  return closeNow()
}

async function closeNow() {
  if (closing) {
    return
  }
  closing = true
  stopSlideshow()
  stopMotion()
  resetZoom()
  await leave()
  emit('close')
}

function next() {
  if (hasNext && !closing) {
    emit('next')
  }
}

function prev() {
  if (hasPrev && !closing) {
    emit('prev')
  }
}

const {
  zoomed,
  dragging,
  transformStyle,
  reset: resetZoom,
  onTouchStart: zoomTouchStart,
  onTouchMove: zoomTouchMove,
  onTouchEnd: zoomTouchEnd,
  onWheel: zoomWheel,
  onPointerDown: zoomPointerDown,
  zoomBy,
  consumeDragClick,
  dispose: disposeZoom
} = useLightboxZoom(stageEl)

const {
  frontUrl,
  backUrl,
  frontVisible,
  showLoading,
  shownPhotoId,
  shownUrl,
  prevUrl,
  nextUrl,
  originalState,
  upgradeToOriginal,
  dispose: disposeImage
} = useLightboxImage(
  () => photo,
  () => preload,
  () => previous,
  {
    front: computed(() => unref(slides)?.frontEl ?? null),
    back: computed(() => unref(slides)?.backEl ?? null)
  }
)

const {
  trackStyle,
  swapping,
  mouseSwipeActive,
  onPointerDown: swipePointerDown,
  onTouchStart: swipeTouchStart,
  onTouchMove: swipeTouchMove,
  onTouchEnd: swipeTouchEnd,
  onTouchCancel: swipeTouchCancel,
  consumeSwipeClick
} = useLightboxSwipe({
  stage: stageEl,
  zoomed,
  photoId: () => photo.id,
  shownPhotoId,
  hasNext: () => hasNext,
  hasPrev: () => hasPrev,
  onNext: next,
  onPrev: prev,
  onClose: close
})

const { flying, leave } = useLightboxHero({
  root: rootEl,
  stage: stageEl,
  photo: () => photo,
  shownPhotoId,
  shownUrl: () => unref(shownUrl),
  thumbnailBox
})

const {
  playing: motionPlaying,
  loading: motionLoading,
  loop: motionLoop,
  videoUrl: motionVideoUrl,
  stop: stopMotion,
  toggle: toggleMotionPlayback,
  onEnded: onMotionEnded
} = useLightboxMotion(() => photo)

const {
  playing,
  progress: slideProgress,
  toggle: toggleSlideshowPlayback,
  stop: stopSlideshow
} = useLightboxSlideshow({
  photo: () => photo,
  hasNext: () => hasNext,
  hasPrev: () => hasPrev,
  shownPhotoId,
  motionPlaying,
  onNext: () => emit('next'),
  onRewind: () => emit('rewind')
})

function toggleSlideshow() {
  // a looping clip would hold the first slide forever
  if (!unref(playing) && unref(motionLoop)) {
    stopMotion()
  }
  toggleSlideshowPlayback()
}

function toggleMotion() {
  // a looping clip and a running slideshow exclude each other
  if (!unref(motionPlaying) && !unref(motionLoading) && unref(playing)) {
    stopSlideshow()
  }
  toggleMotionPlayback()
}

const { ctrlHeld } = useLightboxKeyboard({
  root: rootEl,
  isBlocked: isDialogOpen,
  onClose: close,
  onPrev: prev,
  onNext: next,
  onToggleSlideshow: toggleSlideshow,
  onZoom: zoomBy,
  onResetZoom: resetZoom
})

useLightboxHistory(close)

const stageCursor = computed(() => {
  if (unref(dragging) || unref(mouseSwipeActive)) {
    return 'ext:cursor-grabbing'
  }
  return unref(zoomed) || unref(ctrlHeld) ? 'ext:cursor-grab' : ''
})

function onStageClick() {
  if (consumeDragClick() || consumeSwipeClick()) {
    return
  }
  close()
}

function onStagePointerDown(event: PointerEvent) {
  zoomPointerDown(event)
  swipePointerDown(event)
}

function onStageTouchStart(event: TouchEvent) {
  zoomTouchStart(event)
  swipeTouchStart(event)
}

function onStageTouchMove(event: TouchEvent) {
  zoomTouchMove(event)
  swipeTouchMove(event)
}

function onStageTouchEnd(event: TouchEvent) {
  zoomTouchEnd(event)
  swipeTouchEnd(event)
}

function onStageTouchCancel(event: TouchEvent) {
  zoomTouchEnd(event)
  swipeTouchCancel()
}

watch(
  () => photo.id,
  () => resetZoom()
)

onBeforeUnmount(() => {
  disposeZoom()
  disposeImage()
  stopSlideshow()
})
</script>
