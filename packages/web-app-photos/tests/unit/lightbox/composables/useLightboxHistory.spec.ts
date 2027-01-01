import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getComposableWrapper } from '@opencloud-eu/web-test-helpers'
import { useLightboxHistory } from '../../../../src/lightbox/composables/useLightboxHistory'

function mountHistory(onBack = vi.fn()) {
  return getComposableWrapper(() => useLightboxHistory(onBack))
}

describe('useLightboxHistory', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/photos/timeline?date=2024-05-20&photo=abc')
  })

  it('moves the photo onto a marker entry of its own', () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')
    const pushState = vi.spyOn(window.history, 'pushState')

    mountHistory()

    expect(replaceState.mock.calls[0][2]).toBe(
      `${window.location.origin}/photos/timeline?date=2024-05-20`
    )
    expect(pushState.mock.calls[0][0]).toEqual({ photosLightbox: true })
    expect(window.location.search).toBe('?date=2024-05-20&photo=abc')
  })

  it('reuses the marker entry after a reload', () => {
    window.history.replaceState({ photosLightbox: true }, '')
    const pushState = vi.spyOn(window.history, 'pushState')

    mountHistory()

    expect(pushState).not.toHaveBeenCalled()
    expect(window.location.search).toBe('?date=2024-05-20&photo=abc')
  })

  it('reports browser Back', () => {
    const onBack = vi.fn()
    mountHistory(onBack)

    window.dispatchEvent(new PopStateEvent('popstate'))

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('leaves the marker entry when the lightbox closes through the UI', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined)
    const wrapper = mountHistory()

    wrapper.unmount()

    expect(back).toHaveBeenCalledTimes(1)
  })

  it('does not go back again when Back already left the marker entry', () => {
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined)
    const wrapper = mountHistory()
    window.history.replaceState(null, '')

    wrapper.unmount()

    expect(back).not.toHaveBeenCalled()
  })
})
