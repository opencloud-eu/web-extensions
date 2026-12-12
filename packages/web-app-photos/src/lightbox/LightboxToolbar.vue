<template>
  <div class="ext:flex ext:items-center ext:justify-between ext:px-4 ext:py-3 ext:text-white">
    <div class="ext:min-w-0">
      <div class="ext:truncate ext:text-sm ext:font-medium">{{ photo.name }}</div>
      <div class="ext:text-xs ext:opacity-70">
        {{ formatTileTime(photo.takenDateTime, currentLanguage) }}
      </div>
    </div>
    <div class="ext:flex ext:items-center ext:gap-2">
      <button
        type="button"
        :class="LIGHTBOX_BUTTON_CLASSES"
        :aria-label="playing ? $gettext('Pause slideshow') : $gettext('Start slideshow')"
        @click="emit('toggleSlideshow')"
      >
        <oc-icon :name="playing ? 'pause' : 'play'" fill-type="line" />
      </button>
      <cast-button />
      <button
        v-if="photo.resource.canDownload()"
        type="button"
        :class="LIGHTBOX_BUTTON_CLASSES"
        :aria-label="$gettext('Download')"
        :title="$gettext('Download')"
        @click="download"
      >
        <oc-icon name="download" fill-type="line" />
      </button>
      <button
        type="button"
        :class="LIGHTBOX_BUTTON_CLASSES"
        :aria-label="$gettext('Close')"
        @click="emit('close')"
      >
        <oc-icon name="close" fill-type="line" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useGettext } from 'vue3-gettext'
import { useDownloadFile, useGetMatchingSpace } from '@opencloud-eu/web-pkg'
import { Photo } from '../types'
import { formatTileTime } from '../helpers'
import { LIGHTBOX_BUTTON_CLASSES } from './buttonClasses'
import CastButton from './CastButton.vue'

const { photo, playing } = defineProps<{
  photo: Photo
  /** whether the slideshow runs */
  playing: boolean
}>()

const emit = defineEmits<{ toggleSlideshow: []; close: [] }>()

const { $gettext, current: currentLanguage } = useGettext()

const { downloadFile } = useDownloadFile()
const { getMatchingSpace } = useGetMatchingSpace()

function download() {
  const space = getMatchingSpace(photo.resource)
  if (space) {
    downloadFile(space, photo.resource)
  }
}
</script>
