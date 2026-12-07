import { describe, expect, it } from 'vitest'
import {
  deriveApiUrl,
  deriveFrontendUrl,
  frontendLanguage
} from '../../../src/composables/useOpenTalkConfig'

describe('useOpenTalkConfig', () => {
  it('derives the frontend from the server URL', () => {
    expect(deriveFrontendUrl('https://cloud.example.com')).toBe('https://talk.example.com')
    expect(deriveFrontendUrl('https://cloud.example.com:8443/')).toBe(
      'https://talk.example.com:8443'
    )
    expect(deriveFrontendUrl('https://example.com')).toBe('https://talk.example.com')
  })

  it('derives the controller from the server URL', () => {
    expect(deriveApiUrl('https://cloud.example.com')).toBe('https://talk-controller.example.com')
    expect(deriveApiUrl('https://cloud.opencloud.test:4443')).toBe(
      'https://talk-controller.opencloud.test:4443'
    )
    expect(deriveApiUrl('https://example.com')).toBe('https://talk-controller.example.com')
  })

  it('passes the OpenCloud language in the form of the OpenTalk frontend', () => {
    expect(frontendLanguage('de')).toBe('de')
    expect(frontendLanguage('pt_BR')).toBe('pt-BR')
  })
})
