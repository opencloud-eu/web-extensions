<template>
  <oc-list role="tree" class="tree-view" :aria-label="label" @keydown="onKeydown">
    <li v-for="item in items" :key="item.node.id" role="none">
      <div
        :ref="(element) => setItemElement(item.node.id, element as HTMLElement | null)"
        role="treeitem"
        class="tree-view-item ext:mb-0.5 ext:flex ext:min-h-8 ext:cursor-pointer ext:items-center ext:gap-1 ext:rounded-sm ext:pe-2"
        :class="
          item.node.id === selected
            ? 'ext:bg-role-secondary-container ext:text-role-on-secondary-container'
            : 'ext:text-role-on-surface-variant ext:hover:bg-role-surface-container-highest'
        "
        :style="{ paddingInlineStart: `${(item.level - 1) * 16}px` }"
        :tabindex="item.node.id === tabStopId ? 0 : -1"
        :aria-level="item.level"
        :aria-posinset="item.posinset"
        :aria-setsize="item.setsize"
        :aria-expanded="item.isParent ? item.isExpanded : undefined"
        :aria-selected="item.node.id === selected"
        @click="onItemClick(item)"
        @focus="focusedId = item.node.id"
      >
        <span
          class="tree-view-toggle ext:flex ext:size-6 ext:shrink-0 ext:items-center ext:justify-center"
          :class="{ 'ext:invisible': !item.isParent }"
          aria-hidden="true"
          @click.stop="toggle(item)"
        >
          <oc-icon
            name="arrow-right-s"
            fill-type="line"
            size="small"
            class="ext:motion-safe:transition-transform"
            :class="item.isExpanded ? 'ext:rotate-90' : 'ext:rtl:-scale-x-100'"
          />
        </span>
        <oc-icon :name="item.node.icon || 'folder'" size="small" class="ext:shrink-0" />
        <span class="ext:min-w-0 ext:grow ext:truncate" v-text="item.node.label" />
        <slot name="trailing" :node="item.node" />
      </div>
    </li>
  </oc-list>
</template>

<script setup lang="ts" generic="T extends TreeNode">
import { computed, nextTick, ref, unref } from 'vue'
import { flattenTree, type TreeItem, type TreeNode } from '../helpers/tree'

const { nodes, label } = defineProps<{
  nodes: T[]
  label: string
}>()

const selected = defineModel<string | null>('selected', { default: null })
const expanded = defineModel<string[]>('expanded', { default: () => [] })

defineSlots<{
  trailing?: (props: { node: T }) => unknown
}>()

const items = computed(() => flattenTree(nodes, unref(expanded)))
const focusedId = ref<string | null>(null)
const itemElements = new Map<string, HTMLElement>()

// the tree is a single tab stop: the item focused last, otherwise the selected or the first one
const tabStopId = computed(() => {
  const ids = unref(items).map(({ node }) => node.id)
  return [unref(focusedId), unref(selected)].find((id) => id && ids.includes(id)) || ids[0]
})

function setItemElement(id: string, element: HTMLElement | null) {
  if (!element) {
    itemElements.delete(id)
    return
  }
  itemElements.set(id, element)
}

async function focusItem(item: TreeItem<T> | undefined) {
  if (!item) {
    return
  }
  focusedId.value = item.node.id
  await nextTick()
  itemElements.get(item.node.id)?.focus()
}

function expand(item: TreeItem<T>) {
  expanded.value = [...unref(expanded), item.node.id]
}

function collapse(item: TreeItem<T>) {
  expanded.value = unref(expanded).filter((id) => id !== item.node.id)
}

function toggle(item: TreeItem<T>) {
  if (item.isExpanded) {
    collapse(item)
    return
  }
  expand(item)
}

function onItemClick(item: TreeItem<T>) {
  selected.value = item.node.id
  focusItem(item)
}

function expandOrFocusFirstChild(item: TreeItem<T>, index: number) {
  if (!item.isParent) {
    return
  }
  if (!item.isExpanded) {
    expand(item)
    return
  }
  focusItem(unref(items)[index + 1])
}

function collapseOrFocusParent(item: TreeItem<T>) {
  if (item.isExpanded) {
    collapse(item)
    return
  }
  focusItem(unref(items).find(({ node }) => node.id === item.parentId))
}

const keyHandlers: Record<string, (item: TreeItem<T>, index: number) => void> = {
  ArrowDown: (item, index) => focusItem(unref(items)[index + 1]),
  ArrowUp: (item, index) => focusItem(unref(items)[index - 1]),
  Home: () => focusItem(unref(items)[0]),
  End: () => focusItem(unref(items).at(-1)),
  ArrowRight: expandOrFocusFirstChild,
  ArrowLeft: collapseOrFocusParent,
  Enter: (item) => (selected.value = item.node.id),
  ' ': (item) => (selected.value = item.node.id)
}

function onKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return
  }
  const handleKey = keyHandlers[event.key]
  const index = unref(items).findIndex(({ node }) => node.id === unref(tabStopId))
  if (!handleKey || index === -1) {
    return
  }
  handleKey(unref(items)[index], index)
  event.preventDefault()
}
</script>
