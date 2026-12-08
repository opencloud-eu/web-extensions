<template>
  <figure
    class="ext:m-0 ext:shrink-0 ext:rotate-(--polaroid-rotation) ext:rounded-[3px] ext:bg-white ext:p-2 ext:pb-1.5 ext:shadow-md ext:transition ext:duration-250 ext:select-none ext:hover:relative ext:hover:z-1 ext:hover:-translate-y-1 ext:hover:rotate-0 ext:hover:shadow-xl ext:motion-reduce:rotate-0 ext:motion-reduce:transition-none ext:motion-reduce:hover:translate-y-0"
    :style="{ '--polaroid-rotation': `${rotation}deg` }"
  >
    <div
      class="ext:h-30 ext:w-40 ext:rounded-[2px] ext:bg-cover"
      :style="artStyle"
      role="img"
      :aria-label="photo.name"
    />
    <figcaption
      class="ext:mt-1.5 ext:flex ext:justify-between ext:gap-2 ext:font-mono ext:text-[9px] ext:leading-3 ext:text-neutral-500"
    >
      <span>{{ formatTileTime(photo.takenDateTime, currentLanguage) }}</span>
      <span v-if="exifCaption">{{ exifCaption }}</span>
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useGettext } from 'vue3-gettext'
import { Photo } from '../../types'
import { formatTileTime, hashString, placeholderArtFor } from '../../helpers'

const { photo } = defineProps<{ photo: Photo }>()

const { current: currentLanguage } = useGettext()

const artStyle = computed(() => {
  if (photo.thumbnailUrl) {
    return { backgroundImage: `url(${photo.thumbnailUrl})`, backgroundPosition: 'center' }
  }
  return { background: placeholderArtFor(photo.id) }
})

/** a slight tilt, stable per photo */
const rotation = computed(() => (hashString(photo.id) % 5) - 2)

const exifCaption = computed(() => {
  const parts: string[] = []
  if (photo.fNumber) {
    parts.push(`f/${photo.fNumber.toFixed(1)}`)
  }
  if (photo.iso) {
    parts.push(`ISO ${photo.iso}`)
  }
  return parts.join(' · ')
})
</script>
