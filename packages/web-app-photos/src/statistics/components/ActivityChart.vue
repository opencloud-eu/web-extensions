<template>
  <div class="ext:relative ext:flex ext:h-full ext:flex-col ext:justify-center">
    <div
      v-if="hovered"
      class="ext:pointer-events-none ext:absolute ext:-top-1 ext:z-10 ext:-translate-x-1/2 ext:-translate-y-full ext:rounded-md ext:border ext:border-role-outline-variant ext:bg-role-surface-container-highest ext:px-2.5 ext:py-1.5 ext:text-xs ext:whitespace-nowrap ext:shadow-sm"
      :style="{ left: `${hovered.centerPct}%` }"
    >
      <span class="ext:font-medium ext:text-role-on-surface">{{ hovered.label }}</span>
      <span class="ext:ml-2 ext:font-mono ext:text-role-on-surface-variant">{{
        formatCount(hovered.count, currentLanguage)
      }}</span>
    </div>

    <svg
      ref="chart"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      class="ext:block ext:w-full"
      role="group"
      :aria-label="$gettext('Photos taken per month')"
      @mouseleave="hovered = null"
    >
      <line
        :x1="0"
        :y1="BASELINE"
        :x2="WIDTH"
        :y2="BASELINE"
        stroke="var(--oc-role-outline-variant)"
        stroke-width="1"
      />
      <g v-for="bar in bars" :key="bar.key">
        <rect
          :x="bar.x"
          :y="bar.y"
          :width="barWidth"
          :height="BASELINE - bar.y"
          :rx="Math.min(2, barWidth / 2)"
          :fill="'var(--oc-role-primary)'"
          :opacity="hovered && hovered.key !== bar.key ? 0.55 : 0.9"
        />
        <text
          v-if="bar.isMax"
          :x="bar.x + barWidth / 2"
          :y="bar.y - 6"
          text-anchor="middle"
          class="ext:font-mono"
          font-size="11"
          fill="var(--oc-role-on-surface)"
        >
          {{ formatCount(bar.count, currentLanguage) }}
        </text>
        <text
          v-if="bar.axisLabel"
          :x="bar.x + barWidth / 2"
          :y="HEIGHT - 6"
          text-anchor="middle"
          font-size="10"
          fill="var(--oc-role-on-surface-variant)"
        >
          {{ bar.axisLabel }}
        </text>
        <rect
          :x="bar.x - gap / 2"
          y="0"
          :width="barWidth + gap"
          :height="BASELINE"
          fill="transparent"
          class="ext:outline-none"
          :class="bar.count > 0 ? 'ext:cursor-pointer' : ''"
          :role="bar.count > 0 ? 'button' : undefined"
          :aria-label="bar.count > 0 ? `${bar.label}: ${bar.count}` : undefined"
          :tabindex="bar.count > 0 ? tabindex(bar.key) : undefined"
          :data-roving-key="bar.key"
          @mouseenter="hovered = bar"
          @focus="onBarFocus(bar)"
          @blur="hovered = null"
          @keydown="onRovingKeydown($event, bar.key)"
          @keydown.enter.space.prevent="select(bar)"
          @click="select(bar)"
        />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { SearchAggregation } from '../../types'
import { formatCount, monthLabel, sortedMonthBuckets } from '../../helpers'
import { useRovingFocus } from '../composables/useRovingFocus'

const { aggregation } = defineProps<{ aggregation: SearchAggregation }>()

const emit = defineEmits<{ select: [monthKey: string] }>()

const { current: currentLanguage, $gettext } = useGettext()

const WIDTH = 720
const HEIGHT = 200
const BASELINE = 176
const TOP = 26
/** up to this many months the axis names the quarters, beyond it only the years */
const QUARTER_LABEL_MONTHS = 36
/** room an axis label needs, in viewBox units */
const AXIS_LABEL_WIDTH = 48

interface Bar {
  key: string
  label: string
  count: number
  x: number
  y: number
  centerPct: number
  isMax: boolean
  axisLabel?: string
}

const buckets = computed(() => sortedMonthBuckets(aggregation))

// a long library has hundreds of months: the gap shrinks with the bars
const gap = computed(() => Math.min(8, (WIDTH / (unref(buckets).length || 1)) * 0.25))

const barWidth = computed(() => {
  const count = unref(buckets).length || 1
  return (WIDTH - unref(gap) * (count + 1)) / count
})

/** the axis label of a month, if it gets one */
function axisLabel(key: string): string | undefined {
  const [year, month] = key.split('-')
  const count = unref(buckets).length
  if (count <= QUARTER_LABEL_MONTHS) {
    return ['01', '04', '07', '10'].includes(month)
      ? monthLabel(key, currentLanguage, month === '01')
      : undefined
  }
  // every n-th year, so the labels do not run into each other
  const step = Math.ceil((count / 12) * (AXIS_LABEL_WIDTH / WIDTH))
  return month === '01' && Number(year) % step === 0 ? year : undefined
}

const bars = computed<Bar[]>(() => {
  const max = Math.max(...unref(buckets).map((b) => b.count), 1)
  return unref(buckets).map((bucket, index) => {
    const x = unref(gap) + index * (unref(barWidth) + unref(gap))
    return {
      key: bucket.key,
      label: monthLabel(bucket.key, currentLanguage, true),
      count: bucket.count,
      x,
      y: BASELINE - (bucket.count / max) * (BASELINE - TOP),
      centerPct: ((x + unref(barWidth) / 2) / WIDTH) * 100,
      isMax: bucket.count === max,
      axisLabel: axisLabel(bucket.key)
    }
  })
})

/** the bar under the pointer or with the focus */
const hovered = ref<Bar | null>(null)

const chart = ref<SVGSVGElement | null>(null)
const {
  tabindex,
  onKeydown: onRovingKeydown,
  onFocus
} = useRovingFocus(chart, () =>
  unref(bars)
    .filter((bar) => bar.count > 0)
    .map((bar) => bar.key)
)

function onBarFocus(bar: Bar) {
  hovered.value = bar
  onFocus(bar.key)
}

function select(bar: Bar) {
  if (bar.count > 0) {
    emit('select', bar.key)
  }
}
</script>
