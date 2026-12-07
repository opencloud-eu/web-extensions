import { chatUrl, deriveChatUrl, setChatConfig } from '../../../src/chat/config'

describe('chat address', () => {
  afterEach(() => setChatConfig(undefined))

  it('replaces the first part of the OpenCloud host and keeps the port', () => {
    expect(deriveChatUrl('https://cloud.example.com:8443/')).toBe('https://chat.example.com:8443')
    expect(deriveChatUrl('https://oc.example.org')).toBe('https://chat.example.org')
  })

  it('puts chat in front of a host with two parts', () => {
    expect(deriveChatUrl('https://example.com')).toBe('https://chat.example.com')
  })

  it('prefers the address from the app settings', () => {
    setChatConfig({ url: 'https://talk.example.net/' })
    expect(chatUrl('https://cloud.example.com')).toBe('https://talk.example.net')
  })
})
