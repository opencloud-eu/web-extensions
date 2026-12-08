# Test at the Graph Search protocol

Unit tests of the composables that load photos mock `search` from `useGraphSearch` and assert on the requests sent to it. The Graph Search request format is a documented protocol in the Libre Graph spec, so a broken request should fail in the test of the composable that sends it.

## Considered Options

- **A "photo library" module with an in-memory adapter for tests.** Rejected: it moves the composable tests away from the protocol and adds a second test level for the Graph Search adapter. When a request breaks, two levels make the cause harder to find, and the in-memory adapter would exist for tests only.

## Consequences

Graph Search is the interface the app is written against, so a composable may call `search` directly. `usePhotoQueries` holds only what several callers share: the questions more than one page asks and the bucket filter format. A query with a single caller stays with that caller, next to the code that reads its answer, and field names of the spec are written as literals.
