import { defaultComponentMocks, defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import DatabaseView from '../../../src/components/DatabaseView.vue'
import type { KeepassEntry, KeepassGroup } from '../../../src/helpers/kdbx'
import { NoContentMessageStub } from '../stubs'

function entry(id: string): KeepassEntry {
  return { id, title: `Entry ${id}`, username: '', url: '', password: undefined }
}

function group(id: string, children: KeepassGroup[] = [], entries: KeepassEntry[] = []) {
  return { id, label: `Group ${id}`, children, entries }
}

const groups: KeepassGroup[] = [
  group(
    'root',
    [group('a', [group('a1', [group('a1x')])], [entry('1'), entry('2')]), group('b')],
    [entry('3')]
  )
]

describe('DatabaseView', () => {
  it('shows the name of the database', () => {
    const { wrapper } = createWrapper({ name: 'Passwords' })

    expect(wrapper.find('.database-view-name').text()).toBe('Passwords')
  })

  it('falls back to a generic name', () => {
    const { wrapper } = createWrapper()

    expect(wrapper.find('.database-view-name').text()).toBe('KeePass database')
  })

  it('shows the number of entries and groups of the whole database', () => {
    const { wrapper } = createWrapper()

    expect(wrapper.find('.database-view-entry-count').text()).toBe('3 entries')
    expect(wrapper.find('.database-view-group-count').text()).toBe('4 groups')
  })

  it('starts with the first two levels expanded', () => {
    const { wrapper } = createWrapper()

    expect(wrapper.findAll('[role="treeitem"]').map((item) => item.text())).toEqual([
      'Group root 1',
      'Group a 2',
      'Group a1',
      'Group b'
    ])
  })

  it('shows the entries of the root group first', () => {
    const { wrapper } = createWrapper()

    expect(wrapper.findAll('.entry-list-title').map((title) => title.text())).toEqual(['Entry 3'])
  })

  it('shows the entries of the selected group', async () => {
    const { wrapper } = createWrapper()

    await wrapper.findAll('[role="treeitem"]')[1].trigger('click')

    expect(wrapper.find('h3').text()).toBe('Group a')
    expect(wrapper.findAll('.entry-list-title').map((title) => title.text())).toEqual([
      'Entry 1',
      'Entry 2'
    ])
  })
})

function createWrapper(props: { name?: string } = {}) {
  return {
    wrapper: mount(DatabaseView, {
      props: { groups, ...props },
      global: {
        mocks: defaultComponentMocks(),
        provide: defaultComponentMocks(),
        plugins: [...defaultPlugins()],
        stubs: { NoContentMessage: NoContentMessageStub, OcIcon: true }
      }
    })
  }
}
