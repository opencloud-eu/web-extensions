<template>
  <div class="ext:flex ext:items-center">
    <oc-button
      id="opentalk-topbar-button"
      v-oc-tooltip="label"
      :aria-label="label"
      appearance="raw-inverse"
      color-role="chrome"
      no-hover
      class="ext:my-2 ext:relative"
      @click="onClick"
    >
      <oc-icon name="vidicon" :fill-type="activeCall ? 'fill' : 'line'" />
      <span
        v-if="activeCall"
        class="ext:absolute ext:-top-0.5 ext:-right-0.5 ext:size-2.5 ext:rounded-full ext:bg-red-500 ext:animate-pulse"
      />
    </oc-button>
    <!-- the call window lives here, in the top bar that every page shows, so the call keeps
         running while the user moves through OpenCloud -->
    <teleport to="body">
      <call-window />
    </teleport>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from '@opencloud-eu/web-pkg'
import { computed, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { useActiveCall } from '../composables/useActiveCall'
import { dashboardRouteName, roomRouteName } from '../composables/useStartMeeting'
import CallWindow from './CallWindow.vue'

const router = useRouter()
const { $gettext } = useGettext()
const { activeCall } = useActiveCall()

const label = computed(() =>
  unref(activeCall)
    ? $gettext('Back to the meeting %{title}', { title: unref(activeCall).title })
    : $gettext('Meetings')
)

function onClick() {
  const call = unref(activeCall)
  if (call) {
    router.push({ name: roomRouteName, params: { roomId: call.roomId } })
    return
  }
  router.push({ name: dashboardRouteName })
}
</script>
