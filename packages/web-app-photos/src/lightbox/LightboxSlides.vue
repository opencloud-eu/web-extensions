<template>
  <div class="ext:pointer-events-none ext:absolute ext:inset-0" :style="trackStyle">
    <img
      v-if="prevUrl"
      :src="prevUrl"
      alt=""
      :class="LAYER_CLASSES"
      :style="{ transform: `translateX(calc(-100% - ${SLIDE_GAP_PX}px))` }"
    />
    <img
      v-if="nextUrl"
      :src="nextUrl"
      alt=""
      :class="LAYER_CLASSES"
      :style="{ transform: `translateX(calc(100% + ${SLIDE_GAP_PX}px))` }"
    />
    <!-- the layers crossfade once the next image finished decoding -->
    <div class="ext:absolute ext:inset-0" :class="hidden ? 'ext:invisible' : ''" :style="zoomStyle">
      <img
        v-if="frontUrl"
        ref="frontEl"
        :src="frontUrl"
        :alt="frontVisible ? name : ''"
        :class="[LAYER_CLASSES, fadeClasses, frontVisible ? 'ext:opacity-100' : 'ext:opacity-0']"
      />
      <img
        v-if="backUrl"
        ref="backEl"
        :src="backUrl"
        :alt="frontVisible ? '' : name"
        :class="[LAYER_CLASSES, fadeClasses, frontVisible ? 'ext:opacity-0' : 'ext:opacity-100']"
      />
      <video
        v-if="motionUrl"
        :src="motionUrl"
        :class="LAYER_CLASSES"
        :loop="motionLoop"
        autoplay
        muted
        playsinline
        @ended="emit('motionEnded')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, type CSSProperties } from 'vue'
import { SLIDE_GAP_PX } from './composables/useLightboxSwipe'

const LAYER_CLASSES = 'ext:absolute ext:inset-0 ext:h-full ext:w-full ext:object-contain'

const {
  name,
  trackStyle,
  zoomStyle,
  frontVisible,
  frontUrl = undefined,
  backUrl = undefined,
  prevUrl = undefined,
  nextUrl = undefined,
  motionUrl = undefined,
  motionLoop = false,
  fade = true,
  hidden = false
} = defineProps<{
  /** the name of the photo, the alternative text of its image */
  name: string
  /** moves the photo and its neighbors while they slide */
  trackStyle: CSSProperties
  /** zooms and pans the photo */
  zoomStyle: CSSProperties
  /** which of the two layers shows the photo */
  frontVisible: boolean
  frontUrl?: string
  backUrl?: string
  /** the images of the neighbors, they wait beside the photo */
  prevUrl?: string
  nextUrl?: string
  /** the clip of a motion photo while it plays */
  motionUrl?: string
  motionLoop?: boolean
  /** whether the layers fade into each other or swap at once */
  fade?: boolean
  /** hides the photo while a copy of it flies in or out */
  hidden?: boolean
}>()

const emit = defineEmits<{ motionEnded: [] }>()

const frontEl = ref<HTMLImageElement | null>(null)
const backEl = ref<HTMLImageElement | null>(null)

const fadeClasses = computed(() => (fade ? 'ext:transition-opacity ext:duration-300' : ''))

defineExpose({ frontEl, backEl })
</script>
