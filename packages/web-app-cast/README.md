# web-app-cast

This application adds Google Cast functionality to OpenCloud Web. It adds a "Cast" action to files, which sends the file to a Cast device in your network.

## For other apps

Other apps can show their own media on a cast device through this app: it registers a `mediaCast` extension for Google Cast. The interface is described in the [media-cast package](../media-cast), and it is not bound to this app.

## Configuration

```yaml
cast:
  config:
    receiverApplicationId: 'CC1AD845'
```

- `receiverApplicationId` _(string)_ - specifies the Cast receiver application to load on the Cast device. Defaults to `CC1AD845`, the default media receiver provided by Google.

## Development

A cast device fetches the media itself, and it neither resolves the name of a local OpenCloud nor accepts its self-signed certificate. To try casting against a local stack, start the proxy for signed requests and point the dev server of this app to it:

```sh
node dev/media-proxy.mjs
VITE_CAST_MEDIA_ORIGIN=http://<ip of your machine>:9280 pnpm vite
```

The proxy speaks plain HTTP in your local network, so use it for development only. `VITE_CAST_MEDIA_ORIGIN` has no effect on a production build.

To see how apps deal with several ways of casting, without having further devices, start the dev server with a demo that lists three devices and logs to the console what it would show:

```sh
VITE_CAST_DEMO_CONNECTOR=1 pnpm vite
```

### Slideshow receiver (proof of concept)

`receiver/index.html` is a Cast receiver of its own: a static page that runs on the cast device and shows images with a crossfade, a blurred backdrop and a caption, and loads the next image ahead. It takes messages in place of media, in the namespace `urn:x-cast:eu.opencloud.cast.slideshow`:

- `{ type: 'show', url, caption?, preload? }` from the sender
- `{ type: 'shown', url }` or `{ type: 'failed', url }` as the answer, once the image is on the screen

The page knows no server: every image comes as a URL that works on its own.

To try it, register a custom receiver in the [Google Cast SDK Developer Console](https://cast.google.com/publish) with the URL `http://<ip of your machine>:9280/receiver.html`, the proxy serves the page there. Register your cast device for testing as well and restart it. Then start the dev server with the id of that receiver:

```sh
VITE_CAST_SLIDESHOW_RECEIVER_ID=<application id> VITE_CAST_MEDIA_ORIGIN=http://<ip of your machine>:9280 pnpm vite
```

While this is set, the "Cast" action of files only works for images.

## CSP requirements

This app needs additional CSP rules, which it ships in the following files:

| File                            | Purpose                                                                     |
| ------------------------------- | --------------------------------------------------------------------------- |
| [`csp.yaml`](./public/csp.yaml) | Always required. Allows loading the Google Cast SDK from `www.gstatic.com`. |

See [Content Security Policy](../../README.md#content-security-policy) for how to load them.

## Privacy Notice

The Google Cast SDK is loaded by this application and interacts with Google servers. Even if it does not inject malicious code, it allows them to do at least some basic kind of tracking, simply because files are loaded from their servers by your browser.
