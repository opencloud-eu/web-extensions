import { useConfigStore } from '@opencloud-eu/web-pkg'
import { computed, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import { OpenTalkConfig, OpenTalkConfigSchema } from '../types'

const config = ref<OpenTalkConfig>(OpenTalkConfigSchema.parse({}))

export function setOpenTalkConfig(applicationConfig: unknown) {
  config.value = OpenTalkConfigSchema.parse(applicationConfig ?? {})
}

/**
 * A host next to the given server: the first host label is replaced by `label`, the port is kept.
 * With `talk`, https://cloud.example.com:8443 becomes https://talk.example.com:8443.
 */
function deriveUrl(serverUrl: string, label: string) {
  const url = new URL(serverUrl)
  const labels = url.hostname.split('.')
  url.hostname =
    labels.length > 2 ? [label, ...labels.slice(1)].join('.') : `${label}.${url.hostname}`
  return url.origin
}

/** The OpenTalk frontend next to the given server, e.g. https://talk.example.com. */
export function deriveFrontendUrl(serverUrl: string) {
  return deriveUrl(serverUrl, 'talk')
}

/** The OpenTalk controller next to the given server, e.g. https://talk-controller.example.com. */
export function deriveApiUrl(serverUrl: string) {
  return deriveUrl(serverUrl, 'talk-controller')
}

/** The OpenCloud language as the OpenTalk frontend takes it, e.g. pt_BR becomes pt-BR. */
export function frontendLanguage(language: string) {
  return language.replace(/_/g, '-')
}

export function useOpenTalkConfig() {
  const configStore = useConfigStore()
  const gettext = useGettext()

  const frontendUrl = computed(() => {
    const configured = unref(config).frontendUrl
    return (configured ?? deriveFrontendUrl(configStore.serverUrl)).replace(/\/+$/, '')
  })
  const apiUrl = computed(() => {
    const configured = unref(config).apiUrl
    return (configured ?? deriveApiUrl(configStore.serverUrl)).replace(/\/+$/, '')
  })

  /** Link to a meeting that anybody may get, guests included. */
  function roomUrl(roomId: string) {
    return `${unref(frontendUrl)}/room/${encodeURIComponent(roomId)}`
  }

  /**
   * Link to a meeting for the current user. The OpenTalk frontend signs them in with their OpenCloud
   * session at the shared identity provider instead of offering the guest lobby.
   */
  function userRoomUrl(roomId: string) {
    return `${roomUrl(roomId)}?sign_in=auto&${languageParam()}`
  }

  /** The OpenTalk dashboard, in the language of OpenCloud. */
  function dashboardUrl() {
    return `${unref(frontendUrl)}/dashboard?${languageParam()}`
  }

  /** Tells the OpenTalk frontend to use the language of OpenCloud. */
  function languageParam() {
    return new URLSearchParams({ lng: frontendLanguage(gettext.current) }).toString()
  }

  return { config, frontendUrl, apiUrl, roomUrl, userRoomUrl, dashboardUrl }
}
