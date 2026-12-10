import { ref, unref, type Ref } from 'vue'

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }

/**
 * One tab stop for a group of items: Tab enters the group at the item last
 * focused, the arrow keys, Home and End move within it. The items carry their
 * key as `data-roving-key`.
 */
export function useRovingFocus(container: Ref<Element | null>, keys: () => string[]) {
  const current = ref<string | null>(null)

  function tabindex(key: string): 0 | -1 {
    const stop = keys().includes(unref(current)) ? unref(current) : keys()[0]
    return key === stop ? 0 : -1
  }

  function target(event: KeyboardEvent, key: string): string | undefined {
    const all = keys()
    if (event.key === 'Home') {
      return all[0]
    }
    if (event.key === 'End') {
      return all[all.length - 1]
    }
    const step = STEPS[event.key]
    return step === undefined ? undefined : all[all.indexOf(key) + step]
  }

  function onKeydown(event: KeyboardEvent, key: string) {
    const next = target(event, key)
    if (next === undefined) {
      return
    }
    event.preventDefault()
    current.value = next
    unref(container)
      ?.querySelector<HTMLElement | SVGElement>(`[data-roving-key="${CSS.escape(next)}"]`)
      ?.focus()
  }

  function onFocus(key: string) {
    current.value = key
  }

  return { tabindex, onKeydown, onFocus }
}
