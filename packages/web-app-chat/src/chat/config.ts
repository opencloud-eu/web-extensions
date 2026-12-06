let configuredUrl = ''

/**
 * Takes the settings of the app from the `apps.yaml` of OpenCloud. `url` is the address of the
 * chat; it is only needed when the chat does not have the address that is derived below.
 */
export function setChatConfig(applicationConfig: unknown) {
  const url = (applicationConfig as { url?: unknown } | undefined)?.url
  configuredUrl = typeof url === 'string' ? url.replace(/\/+$/, '') : ''
}

/**
 * The address of the chat (bridge and Matrix server) next to the given OpenCloud: the first part
 * of the host becomes `chat`, the port is kept. https://cloud.example.com:8443 becomes
 * https://chat.example.com:8443.
 */
export function deriveChatUrl(serverUrl: string) {
  const url = new URL(serverUrl)
  const labels = url.hostname.split('.')
  url.hostname = labels.length > 2 ? ['chat', ...labels.slice(1)].join('.') : `chat.${url.hostname}`
  return url.origin
}

export function chatUrl(serverUrl: string) {
  return configuredUrl || deriveChatUrl(serverUrl)
}
