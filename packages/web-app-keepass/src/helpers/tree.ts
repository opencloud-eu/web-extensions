export interface TreeNode {
  id: string
  label: string
  icon?: string
  children?: TreeNode[]
}

export interface TreeItem<T extends TreeNode = TreeNode> {
  node: T
  level: number
  posinset: number
  setsize: number
  parentId: string | null
  isParent: boolean
  isExpanded: boolean
}

export function flattenTree<T extends TreeNode>(
  nodes: T[],
  expandedIds: string[],
  level = 1,
  parentId: string | null = null
): TreeItem<T>[] {
  return nodes.flatMap((node, index) => {
    const children = (node.children || []) as T[]
    const isParent = children.length > 0
    const isExpanded = isParent && expandedIds.includes(node.id)
    const item: TreeItem<T> = {
      node,
      level,
      posinset: index + 1,
      setsize: nodes.length,
      parentId,
      isParent,
      isExpanded
    }
    if (!isExpanded) {
      return [item]
    }
    return [item, ...flattenTree(children, expandedIds, level + 1, node.id)]
  })
}

export function findNode<T extends TreeNode>(nodes: T[], id: string): T | null {
  for (const node of nodes) {
    if (node.id === id) {
      return node
    }
    const match = findNode((node.children || []) as T[], id)
    if (match) {
      return match
    }
  }
  return null
}
