import { findNode, flattenTree, type TreeNode } from '../../../src/helpers/tree'

const nodes: TreeNode[] = [
  {
    id: 'root',
    label: 'Root',
    children: [
      { id: 'a', label: 'A', children: [{ id: 'a1', label: 'A1' }] },
      { id: 'b', label: 'B', children: [] }
    ]
  }
]

describe('tree helpers', () => {
  describe('flattenTree', () => {
    it('only lists the children of expanded nodes', () => {
      expect(flattenTree(nodes, []).map(({ node }) => node.id)).toEqual(['root'])
      expect(flattenTree(nodes, ['root']).map(({ node }) => node.id)).toEqual(['root', 'a', 'b'])
      expect(flattenTree(nodes, ['root', 'a']).map(({ node }) => node.id)).toEqual([
        'root',
        'a',
        'a1',
        'b'
      ])
    })

    it('does not list the children of an expanded node below a collapsed one', () => {
      expect(flattenTree(nodes, ['a']).map(({ node }) => node.id)).toEqual(['root'])
    })

    it('describes the position of each node', () => {
      const items = flattenTree(nodes, ['root', 'a'])

      expect(items.find(({ node }) => node.id === 'b')).toMatchObject({
        level: 2,
        posinset: 2,
        setsize: 2,
        parentId: 'root',
        isParent: false,
        isExpanded: false
      })
      expect(items.find(({ node }) => node.id === 'a')).toMatchObject({
        level: 2,
        posinset: 1,
        isParent: true,
        isExpanded: true
      })
      expect(items.find(({ node }) => node.id === 'a1')).toMatchObject({
        level: 3,
        parentId: 'a'
      })
    })
  })

  describe('findNode', () => {
    it('finds nested nodes', () => {
      expect(findNode(nodes, 'a1')?.label).toBe('A1')
    })

    it('returns null for unknown ids', () => {
      expect(findNode(nodes, 'unknown')).toBeNull()
    })
  })
})
