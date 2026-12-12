import type { Ref } from 'vue'
import type { Extension } from '@opencloud-eu/web-pkg'

/**
 * - `unavailable`: casting is not supported by the browser, or no device is in reach
 * - `available`: a device is in reach, none is connected
 * - `connecting`: a connection to a device is being set up
 * - `connected`: there is a session to show media with
 */
export type MediaCastState = 'unavailable' | 'available' | 'connecting' | 'connected'

export interface CastMedia {
  /**
   * The device fetches the media itself: the URL must be reachable from its network and must not
   * need more authentication than the URL carries, so e.g. a signed URL.
   */
  url: string
  mimeType: string
  /** a line of text to show with the media, where the device can */
  caption?: string
}

/** a device a way of casting can name */
export interface CastTarget {
  id: string
  /** as the user knows the device */
  name: string
}

export interface CastShowOptions {
  /** what is likely to be shown next, the device may load it ahead */
  next?: CastMedia
}

/** A connection to a device. Who connects holds it, and shows media through it. */
export interface MediaCastSession {
  /** the device the media is shown on */
  target: CastTarget
  /** shows the media on the device, in place of what it showed before */
  show: (media: CastMedia, options?: CastShowOptions) => Promise<void>
  /** ends the connection and what the device shows */
  end: () => void
}

/**
 * One way to show media on a device of the user, like a TV: Google Cast from the browser is one,
 * a connector in the network of the user could be another. Any app may offer one.
 */
export interface MediaCast {
  /** what the user knows this way of casting as, to tell several apart */
  name: string
  state: Readonly<Ref<MediaCastState>>
  /** the connection in use, also one that was there before the page loaded */
  session: Readonly<Ref<MediaCastSession | null>>
  /**
   * The devices this way of casting can name. Without them it has a dialog of its own to pick a
   * device, like the one of the browser for Google Cast.
   */
  targets?: Readonly<Ref<CastTarget[]>>
  /**
   * Connects to the target. Without one, it lets the user pick a device in its own dialog, unless
   * one is connected. Gives no session when the user picked none, or the device refused.
   */
  connect: (target?: CastTarget) => Promise<MediaCastSession | null>
}

export interface MediaCastExtension extends Extension {
  type: 'mediaCast'
  mediaCast: MediaCast
}
