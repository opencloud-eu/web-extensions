# media-cast

The interface through which OpenCloud Web apps show their media on a device of the user, like a TV. It holds types (`src/types.ts`) and the extension point (`src/index.ts`), the only part that exists at runtime: apps that show media ask for `mediaCast` extensions, apps that reach devices register them. Neither needs to know the other.

Apps show their media like this:

```ts
import { useExtensionRegistry } from '@opencloud-eu/web-pkg'
import { mediaCastExtensionPoint } from 'media-cast'

const [extension] = useExtensionRegistry().requestExtensions(mediaCastExtensionPoint)
const session = await extension?.mediaCast.connect()
if (session) {
  await session.show({ url, mimeType: 'image/jpeg' })
  session.end()
}
```

There is no extension while no app offers one, so apps offer casting only when they find one. The device fetches the media itself: the URL has to be reachable from its network and must not need more authentication than it carries, e.g. a signed URL.

The interface is not bound to one way of reaching a device. The [cast app](../web-app-cast) registers a `mediaCast` extension for Google Cast, another app may register one for a different way, so apps have to expect several:

- Each has a `name` to tell them apart.
- One that knows its devices lists them as `targets`, and `connect(target)` connects to one of them. One without `targets` brings a dialog of its own to pick a device, like the browser does for Google Cast, and `connect()` opens it.
- `connect` gives a session. Everything that happens on the device goes through it, and `mediaCast.session` holds the one in use, also after a reload of the page.

This package is not an app and has no release of its own. Apps of this repository depend on it with `"media-cast": "workspace:*"`, and their build includes what they use of it.
