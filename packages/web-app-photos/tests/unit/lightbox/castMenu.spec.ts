import { describe, expect, it } from 'vitest'
import { CastChoice } from '../../../src/composables/usePhotoCast'
import { castChoiceGroups, needsCastMenu } from '../../../src/lightbox/castMenu'

function choice(label: string, values: Partial<CastChoice> = {}): CastChoice {
  return {
    key: label,
    label,
    group: null,
    opensDialog: false,
    active: false,
    connect: () => Promise.resolve(null),
    ...values
  }
}

const googleCast = choice('Google Cast', { opensDialog: true })
const kitchen = choice('Kitchen', { group: 'Home network' })
const study = choice('Study', { group: 'Home network' })

describe('needsCastMenu', () => {
  it('needs none for a single way of casting with a dialog of its own', () => {
    expect(needsCastMenu([googleCast])).toBe(false)
  })

  it('needs one for a device, even a single one', () => {
    expect(needsCastMenu([kitchen])).toBe(true)
  })

  it('needs one for several choices', () => {
    expect(needsCastMenu([googleCast, kitchen])).toBe(true)
  })
})

describe('castChoiceGroups', () => {
  it('lists the devices by their way of casting, in the given order', () => {
    expect(castChoiceGroups([googleCast, kitchen, study])).toEqual([
      { name: null, choices: [googleCast] },
      { name: 'Home network', choices: [kitchen, study] }
    ])
  })

  it('leaves out the device in use', () => {
    const inUse = { ...kitchen, active: true }

    expect(castChoiceGroups([googleCast, inUse, study])).toEqual([
      { name: null, choices: [googleCast] },
      { name: 'Home network', choices: [study] }
    ])
  })
})
