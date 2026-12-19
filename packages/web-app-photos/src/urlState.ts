/**
 * The timeline keeps its position (?date=) and the open photo (?photo=) in
 * the URL of the current history entry. They are written with replaceState,
 * so the router never learns about them: read them from the location, not
 * from the route.
 */
export function readUrlParam(name: string): string | null {
  return new URL(window.location.href).searchParams.get(name)
}

/** sets the given parameters, null removes one */
export function writeUrlParams(params: Record<string, string | null>) {
  const url = new URL(window.location.href)
  for (const [name, value] of Object.entries(params)) {
    if (value === null) {
      url.searchParams.delete(name)
    } else {
      url.searchParams.set(name, value)
    }
  }
  if (url.toString() !== window.location.href) {
    window.history.replaceState(window.history.state, '', url.toString())
  }
}
