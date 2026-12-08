# web-app-keepass

Opens KeePass databases (`.kdbx`) from KeePass, KeePassXC and compatible apps in OpenCloud Web.
The database is decrypted in the browser, neither the password nor the decrypted content leave it.

The groups of the database are shown as a tree, the entries of the selected group next to it.
Passwords stay hidden until they are revealed and can be copied to the clipboard, like usernames.

## Requirements

OpenCloud Web 8.0.0 or newer, and a browser that supports WebAssembly SIMD (Chrome 91, Firefox 89,
Safari 16.4 or newer) for databases that derive their key with Argon2.

## CSP requirements

This app needs additional CSP rules, which it ships in the following files:

| File                            | Purpose                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [`csp.yaml`](./public/csp.yaml) | Always required. Allows computing Argon2 keys with WebAssembly in a web worker that is a `blob:` script. |

See [Content Security Policy](../../README.md#content-security-policy) for how to load them.

## Known limitations

- Databases are read-only: entries and groups cannot be changed.
- Only databases protected by a password can be opened, key files and hardware keys are not
  supported.
