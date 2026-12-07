import { splitText } from '../../../src/chat/text'

describe('splitText', () => {
  it('keeps plain text in one part', () => {
    expect(splitText('Hello there')).toEqual([{ type: 'text', value: 'Hello there' }])
  })

  it('finds links and leaves the punctuation after them out', () => {
    expect(splitText('See https://example.com/a?b=1.')).toEqual([
      { type: 'text', value: 'See ' },
      { type: 'link', value: 'https://example.com/a?b=1' },
      { type: 'text', value: '.' }
    ])
  })

  it('finds the names of mentioned people, the longest first', () => {
    expect(splitText('Hi @Mary Keller and @Mary', ['Mary', 'Mary Keller'])).toEqual([
      { type: 'text', value: 'Hi ' },
      { type: 'mention', value: '@Mary Keller' },
      { type: 'text', value: ' and ' },
      { type: 'mention', value: '@Mary' }
    ])
  })

  it('does not turn markup into anything but text', () => {
    expect(splitText('<b>bold</b>')).toEqual([{ type: 'text', value: '<b>bold</b>' }])
  })
})
