# web-app-chat

Team chat in OpenCloud Web: chats between people and groups, and a team with channels for every
Space, with replies, reactions, mentions, unread counters and presence. Users need no second login,
and nobody is asked for a key or to verify a device.

The chats are kept on a [Matrix](https://matrix.org) server. The app does not talk to it with the
login of the user: a small service, the chat bridge, signs OpenCloud users in there.

## Requirements

- OpenCloud Web 8. Tested with OpenCloud 9.2.0.
- The chat bridge and a Matrix server (Synapse). The `chat/` module of
  [opencloud-compose](https://github.com/opencloud-eu/opencloud-compose) runs both, see "With Chat"
  in its README.

Without them the app opens and says that the chat cannot be reached.

## Configuration

The app expects the chat at the address of OpenCloud with `chat` as the first part of the host:
`https://chat.example.com` for `https://cloud.example.com`. For any other address, set it in
`apps.yaml`:

```yaml
chat:
  config:
    url: https://messages.example.com
```

## Content Security Policy

The encryption of the chats runs as WebAssembly, which needs `'wasm-unsafe-eval'` in `script-src`.
The app ships this rule in `csp.yaml`, see the
[README of this repository](../../README.md#content-security-policy).

The address of the chat depends on your setup, so add it to `connect-src` in your own CSP file:

```yaml
directives:
  connect-src:
    - 'https://chat.example.com/'
```

## Chats

A chat with one person or a group is encrypted: the messages are encrypted in the browser, and the
Matrix server stores only the encrypted form. With Matrix, every user would normally have to keep
a recovery key for that. Here the chat bridge derives that key for each user from a secret of the
deployment, so the app can open the chats in every browser without asking.

This is not end-to-end encryption in the strict sense: whoever has that secret and the database
can read the chats. Whoever runs the deployment must protect the secret like the database. The app
therefore labels these chats "Encrypted".

The menu of a chat lets a user put it away, which changes nothing for the other people in it:

- **Close chat** takes the chat out of the list until somebody writes in it again. "Closed chats"
  at the end of the list puts it back.
- **Delete chat**, for a chat with one person, removes its messages for that user in all their
  browsers. The other person keeps them.
- **Leave group** takes the user out of a group chat.

## Teams

Every Space of OpenCloud is a team in the chat. Nothing has to be set up:

- The members of the Space are the members of the team, also those who get the Space through a
  group. The chat follows when a member opens the app, so a change can take a few minutes.
- A team starts with the channel "General". Who can edit the Space can add channels. Everybody in
  the team can read and write in all of them.
- The app links from a team and its channels to the Space, the folder of the team.

Channels are not encrypted like the chats between people, so that new members can read what was
written before they came.

## Meetings

Chats get a "Start meeting" button when a Meetings app with the route `opentalk-room` is installed
in OpenCloud Web. Without such an app, the button is not shown.

The meeting is posted to the chat with a "Join" button. It is created with direct guest access, so
the people of the chat join without asking whoever started it.
