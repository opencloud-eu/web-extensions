export interface TextPart {
  type: 'text' | 'link' | 'mention'
  value: string
}

const linkPattern = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g

/**
 * Splits the text of a message into plain text, links and the names of mentioned people, so that
 * it can be shown without turning the text into HTML.
 */
export function splitText(text: string, mentioned: string[] = []) {
  const names = mentioned
    .filter(Boolean)
    .map((name) => `@${name}`)
    .sort((a, b) => b.length - a.length)
  const parts: TextPart[] = []
  let rest = text
  while (rest) {
    const link = linkPattern.exec(rest)
    linkPattern.lastIndex = 0
    let index = link ? link.index : -1
    let value = link ? link[0] : ''
    let type: TextPart['type'] = 'link'
    for (const name of names) {
      const at = rest.indexOf(name)
      if (at >= 0 && (index < 0 || at < index)) {
        index = at
        value = name
        type = 'mention'
      }
    }
    if (index < 0) {
      parts.push({ type: 'text', value: rest })
      break
    }
    if (index > 0) {
      parts.push({ type: 'text', value: rest.slice(0, index) })
    }
    parts.push({ type, value })
    rest = rest.slice(index + value.length)
  }
  return parts
}

export function isSameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString()
}
