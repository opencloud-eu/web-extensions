<template>
  <oc-tree-item
    class="group-tree-item"
    :level="level"
    :posinset="posinset"
    :setsize="setsize"
    :is-expandable="group.children.length > 0"
    :has-toggle="group.children.length > 0"
    :is-expanded="isExpanded"
    :is-selected="selectedId === group.id"
    @expand="emit('toggle', group.id)"
    @collapse="emit('toggle', group.id)"
    @select="emit('select', group.id)"
  >
    <oc-icon :name="group.icon || 'folder'" size="small" class="ext:shrink-0" />
    <span class="ext:grow ext:truncate" :title="group.label" v-text="group.label" />
    <span
      v-if="group.entries.length"
      class="ext:text-sm ext:text-role-on-surface-variant"
      v-text="group.entries.length"
    />
    <template v-if="group.children.length" #children>
      <group-tree-item
        v-for="(child, index) in group.children"
        :key="child.id"
        :group="child"
        :level="level + 1"
        :posinset="index + 1"
        :setsize="group.children.length"
        :selected-id="selectedId"
        :expanded-ids="expandedIds"
        @select="emit('select', $event)"
        @toggle="emit('toggle', $event)"
      />
    </template>
  </oc-tree-item>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { KeepassGroup } from '../helpers/kdbx'

const {
  group,
  level,
  posinset = 1,
  setsize = 1,
  selectedId,
  expandedIds
} = defineProps<{
  group: KeepassGroup
  level: number
  posinset?: number
  setsize?: number
  selectedId: string | null
  expandedIds: string[]
}>()

const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'toggle', id: string): void
}>()

const isExpanded = computed(() => group.children.length > 0 && expandedIds.includes(group.id))
</script>
