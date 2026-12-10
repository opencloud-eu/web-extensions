<template>
  <div class="ext:relative">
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
      ref="calendar"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      class="ext:block ext:w-full"
      role="group"
      :aria-label="$gettext('Photos taken per day')"
      @mouseleave="hovered = null"
    >
      <text
        v-for="month in months"
        :key="month.label"
        x="0"
        :y="month.y + CELL_HEIGHT - 4"
        font-size="12"
        fill="var(--oc-role-on-surface-variant)"
      >
        {{ month.label }}
      </text>
      <rect
        v-for="cell in cells"
        :key="cell.day"
        :x="cell.x"
        :y="cell.y"
        :width="CELL"
        :height="CELL_HEIGHT"
        rx="2"
        :fill="cell.count ? 'var(--oc-role-primary)' : 'var(--oc-role-surface-container-high)'"
        :opacity="cell.count ? LEVEL_OPACITY[cell.level] : 1"
        class="ext:outline-none"
        :class="cell.count ? 'ext:cursor-pointer' : ''"
        :role="cell.count ? 'button' : undefined"
        :aria-label="cell.count ? `${cell.label}: ${cell.count}` : undefined"
        :tabindex="cell.count ? tabindex(cell.day) : undefined"
        :data-roving-key="cell.day"
        @mouseenter="hovered = cell"
        @focus="onCellFocus(cell)"
        @blur="hovered = null"
        @keydown="onRovingKeydown($event, cell.day)"
        @keydown.enter.space.prevent="select(cell)"
        @click="select(cell)"
      />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { dayLabel, formatCount, heatLevel, monthLabel } from '../../helpers'
import { DayCount } from '../composables/usePhotoCalendar'
import { useRovingFocus } from '../composables/useRovingFocus'

/** the days of one year, in order */
const { days } = defineProps<{ days: DayCount[] }>()

const emit = defineEmits<{ select: [day: string] }>()

const { current: currentLanguage, $gettext } = useGettext()

const CELL = 11
// taller than wide: a row has to hold the name of its month
const CELL_HEIGHT = 16
const GAP = 3
const STEP = CELL + GAP
const ROW_STEP = CELL_HEIGHT + GAP
/** room for the month names in front of the rows */
const LABEL_WIDTH = 34
const WIDTH = LABEL_WIDTH + 31 * STEP - GAP
const HEIGHT = 12 * ROW_STEP - GAP
// a day with photos never fades into the empty ones
const LEVEL_OPACITY = [0, 0.4, 0.6, 0.8, 1]

interface Cell extends DayCount {
  x: number
  y: number
  level: number
  label: string
  centerPct: number
}

/** a row per month, a column per day of the month */
const cells = computed<Cell[]>(() => {
  const max = Math.max(...days.map((d) => d.count), 0)
  return days.map((day) => {
    const [, month, date] = day.day.split('-').map(Number)
    const x = LABEL_WIDTH + (date - 1) * STEP
    return {
      ...day,
      x,
      y: (month - 1) * ROW_STEP,
      level: heatLevel(day.count, max),
      label: dayLabel(day.day, currentLanguage),
      centerPct: ((x + CELL / 2) / WIDTH) * 100
    }
  })
})

const months = computed(() =>
  unref(cells)
    .filter((cell) => cell.day.endsWith('-01'))
    .map((cell) => ({ y: cell.y, label: monthLabel(cell.day.slice(0, 7), currentLanguage) }))
)

/** the day under the pointer or with the focus */
const hovered = ref<Cell | null>(null)

const calendar = ref<SVGSVGElement | null>(null)
const {
  tabindex,
  onKeydown: onRovingKeydown,
  onFocus
} = useRovingFocus(calendar, () =>
  unref(cells)
    .filter((cell) => cell.count > 0)
    .map((cell) => cell.day)
)

function onCellFocus(cell: Cell) {
  hovered.value = cell
  onFocus(cell.day)
}

function select(cell: Cell) {
  if (cell.count > 0) {
    emit('select', cell.day)
  }
}
</script>
