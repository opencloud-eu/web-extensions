<template>
  <oc-spinner
    v-if="loading"
    size="small"
    class="ext:absolute ext:right-4 ext:bottom-4 ext:text-white"
    :aria-label="$gettext('Loading')"
  />
  <button
    v-if="originalOffered"
    type="button"
    :class="LIGHTBOX_BUTTON_CLASSES"
    class="ext:absolute ext:bottom-4 ext:left-1/2 ext:-translate-x-1/2 ext:px-3 ext:text-sm"
    @click.stop="emit('loadOriginal')"
  >
    {{ loadOriginalLabel }}
  </button>

  <motion-photo-badge
    v-if="photo.motionPhoto"
    class="ext:absolute ext:bottom-4 ext:left-4"
    size="large"
    interactive
    :loading="motionLoading"
    :icon="motionPlaying ? 'pause-circle' : 'play-circle'"
    :label="motionPlaying ? $gettext('Pause motion photo') : $gettext('Loop motion photo')"
    @click.stop.prevent="emit('toggleMotion')"
  />
  <button
    v-if="hasPrev"
    type="button"
    :class="LIGHTBOX_BUTTON_CLASSES"
    class="ext:absolute ext:top-1/2 ext:left-4 ext:-translate-y-1/2"
    :aria-label="$gettext('Previous photo')"
    @click="emit('prev')"
  >
    <oc-icon name="arrow-left-s" size="large" fill-type="line" />
  </button>
  <button
    v-if="hasNext"
    type="button"
    :class="LIGHTBOX_BUTTON_CLASSES"
    class="ext:absolute ext:top-1/2 ext:right-4 ext:-translate-y-1/2"
    :aria-label="$gettext('Next photo')"
    @click="emit('next')"
  >
    <oc-icon name="arrow-right-s" size="large" fill-type="line" />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { MotionPhotoBadge } from '@opencloud-eu/web-pkg'
import { Photo } from '../types'
import { formatBytes } from '../helpers'
import { LIGHTBOX_BUTTON_CLASSES } from './buttonClasses'

const {
  photo,
  hasPrev,
  hasNext,
  loading = false,
  originalOffered = false,
  motionPlaying = false,
  motionLoading = false
} = defineProps<{
  photo: Photo
  hasPrev: boolean
  hasNext: boolean
  /** an image takes long enough to show the spinner */
  loading?: boolean
  /** the photo is zoomed and its original file is not loaded yet */
  originalOffered?: boolean
  motionPlaying?: boolean
  motionLoading?: boolean
}>()

const emit = defineEmits<{ prev: []; next: []; loadOriginal: []; toggleMotion: [] }>()

const { $gettext, interpolate, current: currentLanguage } = useGettext()

const loadOriginalLabel = computed(() =>
  photo.size
    ? interpolate($gettext('Load original · %{ size }'), {
        size: formatBytes(photo.size, currentLanguage)
      })
    : $gettext('Load original')
)
</script>
