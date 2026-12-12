<template>
  <component :is="button.content" v-for="button in buttons" :key="button.id" kind="image">
    <template #button="{ id, label, session }">
      <button
        :id="id"
        type="button"
        :class="[LIGHTBOX_BUTTON_CLASSES, session ? 'ext:bg-white/40' : '']"
        :aria-label="label"
        :aria-pressed="!!session"
        :title="label"
      >
        <oc-icon name="cast" :fill-type="session ? 'fill' : 'line'" />
      </button>
    </template>
  </component>
</template>

<script setup lang="ts">
import { castButtonExtensionPoint } from '@opencloud-eu/cast-pkg'
import { useExtensionRegistry } from '@opencloud-eu/web-pkg'
import { computed } from 'vue'
import { LIGHTBOX_BUTTON_CLASSES } from './buttonClasses'

// The menu, its devices and the state come from the cast app, the button is ours.
// CustomComponentTarget of OpenCloud Web 9.3 hands neither props nor slots on, so the component
// is rendered here.
const extensionRegistry = useExtensionRegistry()
const buttons = computed(() => extensionRegistry.requestExtensions(castButtonExtensionPoint))
</script>
