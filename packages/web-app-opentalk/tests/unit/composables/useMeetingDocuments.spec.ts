import {
  editorRoleIds,
  inviteeName,
  linkedResourceIds,
  pickEditorRole,
  uniqueFileName
} from '../../../src/composables/useMeetingDocuments'

const fileId = 'b1967e86-8d36-4269-8c07-684d16945662$92da7d53-84f9-48ee-9a56-1b94a215c7c4!c8de5e2d'

describe('linkedResourceIds', () => {
  it('finds the ids of OpenCloud links in the description', () => {
    const description = [
      'Meeting about Project Alpha',
      `https://cloud.example.com/f/${encodeURIComponent(fileId)}`,
      'and https://cloud.example.com/f/other-id?details=sharing.'
    ].join('\n')
    expect(linkedResourceIds(description)).toEqual([fileId, 'other-id'])
  })

  it('lists every id once', () => {
    const link = `https://cloud.example.com/f/${fileId}`
    expect(linkedResourceIds(`${link}\n${link}`)).toEqual([fileId])
  })

  it('ignores descriptions without links and malformed escapes', () => {
    expect(linkedResourceIds(undefined)).toEqual([])
    expect(linkedResourceIds('Weekly sync')).toEqual([])
    expect(linkedResourceIds('https://cloud.example.com/f/%E0%A4%A')).toEqual([])
  })
})

describe('uniqueFileName', () => {
  it('keeps a free name', () => {
    expect(uniqueFileName('Meeting notes.docx', ['Agenda.docx'])).toBe('Meeting notes.docx')
  })

  it('numbers taken names before the extension, ignoring case', () => {
    const taken = ['meeting notes.docx', 'Meeting notes 2.docx']
    expect(uniqueFileName('Meeting notes.docx', taken)).toBe('Meeting notes 3.docx')
  })

  it('handles names without an extension', () => {
    expect(uniqueFileName('Notes', ['Notes'])).toBe('Notes 2')
  })
})

describe('pickEditorRole', () => {
  it('prefers the plain editor roles', () => {
    const viewer = 'b1e2218d-eef8-4d4c-b82d-0f1a1b48f3b5'
    expect(pickEditorRole([viewer, editorRoleIds[4], editorRoleIds[1]])).toBe(editorRoleIds[1])
  })

  it('finds none when the server allows no editor role', () => {
    expect(pickEditorRole(['b1e2218d-eef8-4d4c-b82d-0f1a1b48f3b5'])).toBeUndefined()
  })
})

describe('inviteeName', () => {
  it('uses the display name of registered users', () => {
    expect(
      inviteeName({ profile: { display_name: 'Mary Kenneth Keller' }, status: 'accepted' })
    ).toBe('Mary Kenneth Keller')
  })

  it('uses first and last name of users who have not used OpenTalk yet', () => {
    expect(
      inviteeName({
        profile: { kind: 'unregistered', firstname: 'Mary', lastname: 'Keller', email: 'm@x.org' },
        status: 'pending'
      })
    ).toBe('Mary Keller')
  })

  it('falls back to the email of guests', () => {
    expect(
      inviteeName({ profile: { kind: 'email', email: 'guest@x.org' }, status: 'pending' })
    ).toBe('guest@x.org')
  })
})
