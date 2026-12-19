import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readUrlParam, writeUrlParams } from '../../src/urlState'

describe('urlState', () => {
  beforeEach(() => {
    window.history.replaceState({ marker: true }, '', '/photos/timeline?filter=f&date=2024-05-20')
  })

  it('reads a parameter of the location', () => {
    expect(readUrlParam('date')).toBe('2024-05-20')
    expect(readUrlParam('photo')).toBeNull()
  })

  it('sets and removes parameters and keeps the others', () => {
    writeUrlParams({ photo: 'abc', date: null })

    expect(window.location.search).toBe('?filter=f&photo=abc')
  })

  it('keeps the state of the history entry', () => {
    writeUrlParams({ photo: 'abc' })

    expect(window.history.state).toEqual({ marker: true })
  })

  it('does not touch the history when nothing changes', () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')

    writeUrlParams({ date: '2024-05-20', photo: null })

    expect(replaceState).not.toHaveBeenCalled()
  })
})
