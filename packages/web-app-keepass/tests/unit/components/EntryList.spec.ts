import * as kdbxweb from 'kdbxweb'
import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { useMessages } from '@opencloud-eu/web-pkg'
import EntryList from '../../../src/components/EntryList.vue'
import type { KeepassEntry } from '../../../src/helpers/kdbx'

const entries: KeepassEntry[] = [
  {
    id: '1',
    title: 'Mailbox',
    username: 'alice',
    url: 'https://mail.example.org',
    password: kdbxweb.ProtectedValue.fromString('pa55word')
  },
  { id: '2', title: '', username: '', url: 'cmd://firefox', password: undefined }
]

describe('EntryList', () => {
  it('shows a message when there are no entries', () => {
    const { wrapper } = createWrapper({ entries: [] })

    expect(wrapper.find('.entry-list-empty').text()).toContain('No entries in this group')
    expect(wrapper.find('.entry-list').exists()).toBe(false)
  })

  it('lists the entries', () => {
    const { wrapper } = createWrapper()

    expect(wrapper.findAll('.entry-list-title').map((title) => title.text())).toEqual([
      'Mailbox',
      'Untitled'
    ])
    expect(wrapper.find('.entry-list-username').text()).toBe('alice')
  })

  it('only links web urls', () => {
    const { wrapper } = createWrapper()
    const [link, text] = wrapper.findAll('.entry-list-url')

    expect(link.element.tagName).toBe('A')
    expect(link.attributes('href')).toBe('https://mail.example.org')
    expect(text.element.tagName).toBe('SPAN')
  })

  it('hides passwords until they are revealed', async () => {
    const { wrapper } = createWrapper()

    expect(wrapper.html()).not.toContain('pa55word')

    await wrapper.find('.entry-list-reveal-password').trigger('click')
    expect(wrapper.find('.entry-list-password').text()).toBe('pa55word')

    await wrapper.find('.entry-list-reveal-password').trigger('click')
    expect(wrapper.html()).not.toContain('pa55word')
  })

  it('copies the password to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { wrapper } = createWrapper()

    await wrapper.find('.entry-list-copy-password').trigger('click')

    expect(writeText).toHaveBeenCalledWith('pa55word')
    await vi.waitFor(() => expect(useMessages().showMessage).toHaveBeenCalled())
  })

  it('copies the username to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { wrapper } = createWrapper()

    await wrapper.find('.entry-list-copy-username').trigger('click')

    expect(writeText).toHaveBeenCalledWith('alice')
  })
})

function createWrapper({ entries: listEntries = entries }: { entries?: KeepassEntry[] } = {}) {
  return {
    wrapper: mount(EntryList, {
      props: { entries: listEntries },
      global: {
        mocks: defaultComponentMocks(),
        provide: defaultComponentMocks(),
        plugins: [...defaultPlugins()],
        stubs: {
          NoContentMessage: {
            template: '<div class="no-content-message"><slot name="message" /></div>'
          },
          OcIcon: true
        }
      }
    })
  }
}
