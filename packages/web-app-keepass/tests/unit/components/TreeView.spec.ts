import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import TreeView from '../../../src/components/TreeView.vue'
import type { TreeNode } from '../../../src/helpers/tree'

const nodes: TreeNode[] = [
  {
    id: 'root',
    label: 'Root',
    children: [
      { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] },
      { id: 'b', label: 'B' }
    ]
  }
]

describe('TreeView', () => {
  it('renders the visible nodes as tree items', () => {
    const { wrapper } = createWrapper({ expanded: ['root'] })

    expect(wrapper.find('[role="tree"]').attributes('aria-label')).toBe('Groups')
    expect(getLabels(wrapper)).toEqual(['Root', 'A', 'B'])
  })

  it('sets the tree attributes of the items', () => {
    const { wrapper } = createWrapper({ expanded: ['root'], selected: 'b' })
    const [root, a, b] = wrapper.findAll('[role="treeitem"]')

    expect(root.attributes('aria-level')).toBe('1')
    expect(root.attributes('aria-expanded')).toBe('true')
    expect(a.attributes('aria-level')).toBe('2')
    expect(a.attributes('aria-expanded')).toBe('false')
    expect(a.attributes('aria-selected')).toBe('false')
    expect(b.attributes('aria-expanded')).toBeUndefined()
    expect(b.attributes('aria-posinset')).toBe('2')
    expect(b.attributes('aria-setsize')).toBe('2')
    expect(b.attributes('aria-selected')).toBe('true')
  })

  it('is a single tab stop on the selected item', () => {
    const { wrapper } = createWrapper({ expanded: ['root'], selected: 'a' })

    expect(wrapper.findAll('[role="treeitem"]').map((item) => item.attributes('tabindex'))).toEqual(
      ['-1', '0', '-1']
    )
  })

  it('selects an item on click', async () => {
    const { wrapper } = createWrapper({ expanded: ['root'] })

    await wrapper.findAll('[role="treeitem"]')[2].trigger('click')

    expect(wrapper.emitted('update:selected')).toEqual([['b']])
  })

  it('toggles a node with its toggle, without selecting it', async () => {
    const { wrapper } = createWrapper({ expanded: ['root'] })

    await wrapper.findAll('.tree-view-toggle')[1].trigger('click')

    expect(wrapper.emitted('update:expanded')).toEqual([[['root', 'a']]])
    expect(wrapper.emitted('update:selected')).toBeUndefined()
    expect(getLabels(wrapper)).toEqual(['Root', 'A', 'A1', 'B'])

    await wrapper.findAll('.tree-view-toggle')[1].trigger('click')

    expect(getLabels(wrapper)).toEqual(['Root', 'A', 'B'])
  })

  describe('keyboard', () => {
    it('moves the focus with the arrow keys, Home and End', async () => {
      const { wrapper } = createWrapper({ expanded: ['root'] })
      const tree = wrapper.find('[role="tree"]')

      await tree.trigger('keydown', { key: 'ArrowDown' })
      expect(getTabStop(wrapper)).toBe('A')
      await tree.trigger('keydown', { key: 'End' })
      expect(getTabStop(wrapper)).toBe('B')
      await tree.trigger('keydown', { key: 'ArrowUp' })
      expect(getTabStop(wrapper)).toBe('A')
      await tree.trigger('keydown', { key: 'Home' })
      expect(getTabStop(wrapper)).toBe('Root')
    })

    it('expands with ArrowRight, then moves to the first child', async () => {
      const { wrapper } = createWrapper()
      const tree = wrapper.find('[role="tree"]')

      await tree.trigger('keydown', { key: 'ArrowRight' })
      expect(getLabels(wrapper)).toEqual(['Root', 'A', 'B'])
      expect(getTabStop(wrapper)).toBe('Root')

      await tree.trigger('keydown', { key: 'ArrowRight' })
      expect(getTabStop(wrapper)).toBe('A')
    })

    it('moves to the parent with ArrowLeft, then collapses it', async () => {
      const { wrapper } = createWrapper({ expanded: ['root'], selected: 'b' })
      const tree = wrapper.find('[role="tree"]')

      await tree.trigger('keydown', { key: 'ArrowLeft' })
      expect(getTabStop(wrapper)).toBe('Root')

      await tree.trigger('keydown', { key: 'ArrowLeft' })
      expect(getLabels(wrapper)).toEqual(['Root'])
    })

    it('selects the focused item with Enter', async () => {
      const { wrapper } = createWrapper({ expanded: ['root'] })
      const tree = wrapper.find('[role="tree"]')

      await tree.trigger('keydown', { key: 'ArrowDown' })
      await tree.trigger('keydown', { key: 'Enter' })

      expect(wrapper.emitted('update:selected')).toEqual([['a']])
    })

    it('ignores keys with modifiers', async () => {
      const { wrapper } = createWrapper({ expanded: ['root'] })

      await wrapper.find('[role="tree"]').trigger('keydown', { key: 'ArrowDown', altKey: true })

      expect(getTabStop(wrapper)).toBe('Root')
    })
  })
})

type Wrapper = ReturnType<typeof createWrapper>['wrapper']

function getLabels(wrapper: Wrapper) {
  return wrapper.findAll('[role="treeitem"]').map((item) => item.text())
}

function getTabStop(wrapper: Wrapper) {
  return wrapper.find('[role="treeitem"][tabindex="0"]').text()
}

function createWrapper({
  expanded = [],
  selected = null
}: { expanded?: string[]; selected?: string | null } = {}) {
  const wrapper = mount(TreeView, {
    props: {
      nodes,
      label: 'Groups',
      expanded,
      selected,
      'onUpdate:expanded': (value: string[]) => wrapper.setProps({ expanded: value }),
      'onUpdate:selected': (value: string | null) => wrapper.setProps({ selected: value })
    },
    global: { plugins: [...defaultPlugins()], stubs: { OcIcon: true } },
    attachTo: document.body
  })
  return { wrapper }
}
