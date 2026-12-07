import { useAuthStore, useConfigStore } from '@opencloud-eu/web-pkg'
import { BridgeAccess } from '../chat/bridge'
import { chatUrl } from '../chat/config'

/** How the Chat app reaches the chat bridge: with the login of OpenCloud Web. */
export function useChatAccess(): BridgeAccess {
  const authStore = useAuthStore()
  const configStore = useConfigStore()
  return { chatUrl: chatUrl(configStore.serverUrl), accessToken: () => authStore.accessToken }
}
