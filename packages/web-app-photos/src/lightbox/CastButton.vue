<template>
  <button
    ref="button"
    type="button"
    :class="[LIGHTBOX_BUTTON_CLASSES, casting ? 'ext:bg-white/40' : '']"
    :aria-label="label"
    :aria-pressed="casting"
    :title="label"
    @click="onClick"
  >
    <oc-icon name="cast" :fill-type="casting ? 'fill' : 'line'" />
  </button>
  <oc-drop
    ref="drop"
    drop-id="photos-cast-menu"
    mode="manual"
    position="bottom-end"
    padding-size="small"
    close-on-click
    :title="$gettext('Show on another device')"
  >
    <oc-list v-if="casting" class="ext:[&_li]:px-0">
      <li>
        <oc-button
          class="ext:w-full"
          appearance="raw"
          justify-content="space-between"
          :aria-label="stopLabel"
          :title="stopLabel"
          @click="emit('toggle')"
        >
          <span class="ext:flex ext:items-center ext:gap-2 ext:font-semibold">
            <oc-icon name="cast" fill-type="fill" size="medium" />
            <span v-text="device" />
          </span>
          <oc-icon name="close" fill-type="line" size="small" />
        </oc-button>
      </li>
    </oc-list>
    <template v-for="group in groups" :key="group.name ?? ''">
      <div
        v-if="group.name"
        class="ext:px-2 ext:pt-2 ext:pb-1 ext:text-xs ext:text-role-on-surface-variant"
        v-text="group.name"
      />
      <oc-list class="ext:[&_li]:px-0">
        <li v-for="choice in group.choices" :key="choice.key">
          <oc-button
            class="ext:w-full"
            appearance="raw"
            justify-content="left"
            @click="emit('choose', choice)"
          >
            <oc-icon :name="choice.opensDialog ? 'cast' : 'tv-2'" fill-type="line" size="medium" />
            <span v-text="choice.opensDialog ? `${choice.label} …` : choice.label" />
          </oc-button>
        </li>
      </oc-list>
    </template>
  </oc-drop>
</template>

<script setup lang="ts">
import { computed, unref, useTemplateRef } from 'vue'
import { useGettext } from 'vue3-gettext'
import { CastChoice } from '../composables/usePhotoCast'
import { LIGHTBOX_BUTTON_CLASSES } from './buttonClasses'
import { castChoiceGroups, needsCastMenu } from './castMenu'

const { choices, device = null } = defineProps<{
  choices: CastChoice[]
  /** the device the photos are shown on */
  device?: string | null
}>()

const emit = defineEmits<{ toggle: []; choose: [choice: CastChoice] }>()

const { $gettext } = useGettext()
const button = useTemplateRef<HTMLElement>('button')
const drop = useTemplateRef<{ show: (options: { anchorElement: HTMLElement }) => void }>('drop')

const casting = computed(() => device !== null)

const needsMenu = computed(() => needsCastMenu(choices))

const stopLabel = computed(() => $gettext('Stop showing on »%{ device }«', { device }))

const label = computed(() => {
  if (unref(needsMenu)) {
    return unref(casting)
      ? $gettext('Showing on »%{ device }«', { device })
      : $gettext('Show on another device')
  }
  return unref(casting) ? unref(stopLabel) : $gettext('Show on another device')
})

const groups = computed(() => castChoiceGroups(choices))

function onClick() {
  if (!unref(needsMenu)) {
    emit('toggle')
    return
  }
  unref(drop)?.show({ anchorElement: unref(button) })
}
</script>
