import { computed, readonly, ref, unref } from 'vue'
import { ActiveCall } from '../types'

export interface DockRect {
  top: number
  left: number
  width: number
  height: number
}

// One call for the whole OpenCloud Web session: it keeps running while the user moves on to
// other apps, so the state lives outside of any component.
const activeCall = ref<ActiveCall>()
const dockRect = ref<DockRect>()

export function useActiveCall() {
  const isDocked = computed(() => !!unref(activeCall) && !!unref(dockRect))

  function join(call: ActiveCall) {
    activeCall.value = { ...call }
  }

  function leave() {
    activeCall.value = undefined
  }

  /** Shows the call in the given area of the meeting page. */
  function dock(rect: DockRect) {
    dockRect.value = rect
  }

  /** Lets the call float above whatever the user looks at next. */
  function undock() {
    dockRect.value = undefined
  }

  return {
    activeCall: readonly(activeCall),
    dockRect: readonly(dockRect),
    isDocked,
    join,
    leave,
    dock,
    undock
  }
}
