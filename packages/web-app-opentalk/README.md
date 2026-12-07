# web-app-opentalk

[OpenTalk](https://opentalk.eu) video meetings in OpenCloud Web. Users need no second login: the
app talks to OpenTalk with the session of OpenCloud Web.

- **Meetings** in the app menu: the meetings of the user, a meeting right now, and inviting people
  of the organization.
- **Meetings about a file, a folder or a Space:** "Start meeting" in the context menu and the quick
  actions, and a "Meetings" panel in the sidebar with the meetings that were started about it. Such
  a meeting gets a folder in OpenCloud that is shared with its participants.
- **Documents next to the call:** the files of a meeting open in the office app of OpenCloud beside
  the video. New documents can be created there, and what the meeting produced (notes, whiteboard,
  recording, reports) can be saved to OpenCloud.
- **The call keeps running** while the user goes on to their files: it stays in a small window
  that can be moved, and the top bar leads back to the meeting.

## Requirements

- OpenCloud Web 8. Tested with OpenCloud 9.2.0.
- An OpenTalk that uses the identity provider of OpenCloud, so that its controller accepts the
  access token of OpenCloud Web.
- The controller of OpenTalk has to allow requests from the address of OpenCloud (CORS,
  `http.cors.allowed_origin`).
- With Keycloak: the client `web` of OpenCloud Web needs the client scope that puts the controller
  into the audience of its access tokens.
- With the built-in identity provider of OpenCloud: `endpoints.event_invite_external_email_address`
  in the controller, because the controller cannot look users up there. The app then invites the
  OpenCloud users who have not used OpenTalk yet by email. For that, the user search of OpenCloud
  has to return email addresses to all users (`OC_SHOW_USER_EMAIL_IN_RESULTS`). By default only
  admins get them, and everybody else finds only the people who have used OpenTalk before.
- An OpenTalk web frontend with the additions for embedding below.

## The OpenTalk web frontend

The app shows a meeting in a frame and relies on three additions to the web frontend of OpenTalk
that are not part of OpenTalk:

- `?sign_in=auto` on the link of a room signs the user in with their session at the identity
  provider instead of offering the guest lobby.
- `?lng=<language>` sets the language of the app that embeds the meeting.
- When the user leaves a meeting in a frame, the frontend posts `{ source: 'opentalk', type: 'left' }`
  to the parent window instead of going to its dashboard, so that the app can close the call.

## Configuration

The app expects OpenTalk next to OpenCloud: for `https://cloud.example.com`, the meeting app at
`https://talk.example.com` and the controller at `https://talk-controller.example.com`. For other
addresses, set them in `apps.yaml`:

```yaml
opentalk:
  config:
    frontendUrl: https://meet.example.com
    apiUrl: https://meet-api.example.com
```

`sharedFolderForResources: false` starts meetings about a file or folder without a shared folder.

## Content Security Policy

The addresses of OpenTalk depend on your setup, so add them to your own CSP file:

```yaml
directives:
  connect-src:
    - 'https://talk-controller.example.com/'
  frame-src:
    - 'https://talk.example.com/'
```
