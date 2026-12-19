import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useRovingFocus } from '../../../../src/statistics/composables/useRovingFocus'

const KEYS = ['a', 'b', 'c']

function setup() {
  const container = ref(document.createElement('div'))
  container.value.innerHTML = KEYS.map(
    (key) => `<button data-roving-key="${key}">${key}</button>`
  ).join('')
  document.body.replaceChildren(container.value)
  return useRovingFocus(container, () => KEYS)
}

function press(key: string): KeyboardEvent {
  return new KeyboardEvent('keydown', { key, cancelable: true })
}

describe('useRovingFocus', () => {
  beforeEach(() => {
    document.body.replaceChildren()
  })

  it('makes the first item the tab stop', () => {
    const { tabindex } = setup()

    expect(KEYS.map(tabindex)).toEqual([0, -1, -1])
  })

  it('moves the focus and the tab stop with the arrow keys', () => {
    const { tabindex, onKeydown } = setup()

    onKeydown(press('ArrowRight'), 'a')

    expect(document.activeElement.textContent).toBe('b')
    expect(KEYS.map(tabindex)).toEqual([-1, 0, -1])
  })

  it('jumps to the ends with Home and End', () => {
    const { onKeydown } = setup()

    onKeydown(press('End'), 'a')
    expect(document.activeElement.textContent).toBe('c')

    onKeydown(press('Home'), 'c')
    expect(document.activeElement.textContent).toBe('a')
  })

  it('stays at the last item', () => {
    const { tabindex, onKeydown } = setup()
    const event = press('ArrowRight')

    onKeydown(event, 'c')

    expect(event.defaultPrevented).toBe(false)
    expect(KEYS.map(tabindex)).toEqual([0, -1, -1])
  })

  it('leaves other keys alone', () => {
    const { onKeydown } = setup()
    const event = press('Enter')

    onKeydown(event, 'a')

    expect(event.defaultPrevented).toBe(false)
  })
})
