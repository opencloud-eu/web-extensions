<template>
  <div
    v-if="activeCall"
    id="opentalk-call-window"
    class="ext:fixed ext:flex ext:flex-col ext:overflow-hidden ext:bg-black"
    :class="
      isDocked
        ? 'ext:z-10'
        : 'ext:z-50 ext:rounded-lg ext:shadow-lg ext:border ext:border-role-outline-variant ext:max-w-[calc(100vw-2rem)]'
    "
    :style="windowStyle"
  >
    <div
      v-if="!isDocked"
      class="ext:flex ext:items-center ext:gap-2 ext:px-2 ext:py-1 ext:bg-role-surface-container ext:text-role-on-surface ext:cursor-move ext:select-none ext:touch-none"
      @pointerdown="startDrag"
    >
      <oc-icon name="vidicon" fill-type="line" size="small" />
      <span class="ext:flex-1 ext:truncate ext:text-sm" v-text="activeCall.title" />
      <oc-button
        v-oc-tooltip="isMinimized ? $gettext('Show the meeting') : $gettext('Minimize')"
        :aria-label="isMinimized ? $gettext('Show the meeting') : $gettext('Minimize')"
        :aria-expanded="!isMinimized"
        appearance="raw"
        size="small"
        @pointerdown.stop
        @click="isMinimized = !isMinimized"
      >
        <oc-icon
          :name="isMinimized ? 'arrow-up-s' : 'arrow-down-s'"
          fill-type="line"
          size="small"
        />
      </oc-button>
      <oc-button
        v-oc-tooltip="$gettext('Back to the meeting')"
        :aria-label="$gettext('Back to the meeting')"
        appearance="raw"
        size="small"
        @pointerdown.stop
        @click="openRoom"
      >
        <oc-icon name="fullscreen" fill-type="line" size="small" />
      </oc-button>
      <oc-button
        v-oc-tooltip="$gettext('Leave the meeting')"
        :aria-label="$gettext('Leave the meeting')"
        appearance="raw"
        size="small"
        @pointerdown.stop
        @click="leave"
      >
        <oc-icon name="close" fill-type="line" size="small" />
      </oc-button>
    </div>
    <iframe
      ref="frame"
      key="opentalk-call"
      :src="frameUrl"
      :title="$gettext('Meeting %{title}', { title: activeCall.title })"
      :allow="permissions"
      allowfullscreen
      class="ext:block ext:w-full ext:border-0"
      :class="{
        'ext:pointer-events-none': isDragging,
        'ext:flex-1': !minimized,
        'ext:h-0 ext:flex-none': minimized
      }"
    />
  </div>
</template>

<script setup lang="ts">
import { useRouter } from '@opencloud-eu/web-pkg'
import { computed, onBeforeUnmount, onMounted, ref, unref, useTemplateRef, watch } from 'vue'
import { useActiveCall } from '../composables/useActiveCall'
import { useOpenTalkConfig } from '../composables/useOpenTalkConfig'
import { dashboardRouteName, roomRouteName } from '../composables/useStartMeeting'

const FLOATING_WIDTH = 400
const FLOATING_HEIGHT = 260
const MARGIN = 16

// what the meeting may use inside the frame
const permissions = [
  'camera',
  'microphone',
  'display-capture',
  'fullscreen',
  'autoplay',
  'clipboard-read',
  'clipboard-write',
  'screen-wake-lock',
  'speaker-selection'
].join('; ')

const router = useRouter()
const { activeCall, dockRect, isDocked, leave } = useActiveCall()
const { frontendUrl, userRoomUrl } = useOpenTalkConfig()
const frame = useTemplateRef<HTMLIFrameElement>('frame')

// set once per meeting: a change of the OpenCloud language must not reload the call
const frameUrl = ref<string>()
watch(
  () => unref(activeCall)?.roomId,
  (roomId) => {
    frameUrl.value = roomId ? userRoomUrl(roomId) : undefined
  },
  { immediate: true }
)

// position of the floating window, from the bottom right corner of the viewport
const offset = ref({ right: MARGIN, bottom: MARGIN })
const isDragging = ref(false)
// a minimized window only shows its title bar; the frame stays, so the call goes on
const isMinimized = ref(false)
const minimized = computed(() => unref(isMinimized) && !unref(isDocked))

const windowStyle = computed(() => {
  const rect = unref(dockRect)
  if (unref(isDocked) && rect) {
    return {
      top: `${rect.top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`
    }
  }
  return {
    right: `${unref(offset).right}px`,
    bottom: `${unref(offset).bottom}px`,
    width: `${FLOATING_WIDTH}px`,
    height: unref(minimized) ? 'auto' : `${FLOATING_HEIGHT}px`
  }
})

function openRoom() {
  const call = unref(activeCall)
  if (!call) {
    return
  }
  router.push({ name: roomRouteName, params: { roomId: call.roomId } })
}

// the meeting frame reports when the user left the meeting in it, e.g. by hanging up
function onFrameMessage(event: MessageEvent) {
  const fromFrame = event.source && event.source === unref(frame)?.contentWindow
  if (!fromFrame || event.origin !== new URL(unref(frontendUrl)).origin) {
    return
  }
  if (event.data?.source !== 'opentalk' || event.data?.type !== 'left') {
    return
  }
  leave()
  if (unref(router.currentRoute).name === roomRouteName) {
    router.push({ name: dashboardRouteName })
  }
}
onMounted(() => window.addEventListener('message', onFrameMessage))
onBeforeUnmount(() => window.removeEventListener('message', onFrameMessage))

function startDrag(event: PointerEvent) {
  const start = { x: event.clientX, y: event.clientY, ...unref(offset) }
  isDragging.value = true

  function move(e: PointerEvent) {
    const right = start.right - (e.clientX - start.x)
    const bottom = start.bottom - (e.clientY - start.y)
    offset.value = {
      right: Math.min(Math.max(right, 0), window.innerWidth - FLOATING_WIDTH),
      bottom: Math.min(Math.max(bottom, 0), window.innerHeight - FLOATING_HEIGHT)
    }
  }
  function stop() {
    isDragging.value = false
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
}
</script>
