import type { ExtensionPoint } from '@opencloud-eu/web-pkg'
import type { MediaCastExtension } from './types'

export type * from './types'

/**
 * Apps that want to show their media on another device request the extensions of this point:
 *
 * ```ts
 * const mediaCasts = useExtensionRegistry()
 *   .requestExtensions(mediaCastExtensionPoint)
 *   .map(({ mediaCast }) => mediaCast)
 * ```
 *
 * There is none while no app offers one, and there may be several.
 */
export const mediaCastExtensionPoint: ExtensionPoint<MediaCastExtension> = {
  id: 'web-extensions.media-cast',
  extensionType: 'mediaCast',
  multiple: true
}
