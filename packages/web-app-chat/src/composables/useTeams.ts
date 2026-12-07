import { onBeforeUnmount, onMounted, watch } from 'vue'
import { chatState } from '../chat/client'
import { syncTeams } from '../chat/teams'
import { useChatAccess } from './useChatAccess'

const every = 3 * 60_000

/**
 * Keeps the teams of the user in line with their Spaces while the Chat app is open: when it is
 * opened, when the user comes back to its tab, and now and then.
 */
export function useTeams() {
  const access = useChatAccess()
  let timer: ReturnType<typeof setInterval> | undefined

  function sync() {
    void syncTeams(access)
  }

  function syncWhenVisible() {
    if (document.visibilityState === 'visible' && chatState.status === 'ready') {
      sync()
    }
  }

  let stopWatching: (() => void) | undefined

  onMounted(() => {
    // Not before the chats are shown: what the chat bridge does for the teams keeps the chat
    // server busy, and on a slow server that held up the sign-in running at the same time.
    stopWatching = watch(
      () => chatState.status,
      (status) => {
        if (status === 'ready') {
          sync()
        }
      },
      { immediate: true }
    )
    timer = setInterval(syncWhenVisible, every)
    document.addEventListener('visibilitychange', syncWhenVisible)
  })
  onBeforeUnmount(() => {
    stopWatching?.()
    clearInterval(timer)
    document.removeEventListener('visibilitychange', syncWhenVisible)
  })
}
