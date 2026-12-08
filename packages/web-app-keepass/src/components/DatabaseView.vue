<template>
  <div class="database-view ext:flex ext:size-full ext:flex-col">
    <header
      class="database-view-header ext:flex ext:shrink-0 ext:flex-wrap ext:items-baseline ext:gap-x-4 ext:gap-y-1 ext:border-b ext:border-role-outline-variant ext:px-4 ext:py-3"
    >
      <h2
        class="database-view-name ext:my-0 ext:truncate ext:text-xl"
        v-text="name || $gettext('KeePass database')"
      />
      <span
        class="database-view-entry-count ext:text-sm ext:text-role-on-surface-variant"
        v-text="entryCountText"
      />
      <span
        class="database-view-group-count ext:text-sm ext:text-role-on-surface-variant"
        v-text="groupCountText"
      />
    </header>
    <div class="ext:flex ext:min-h-0 ext:grow ext:max-md:flex-col">
      <nav
        class="database-view-groups ext:shrink-0 ext:overflow-y-auto ext:border-role-outline-variant ext:bg-role-surface-container ext:p-2 ext:max-md:max-h-1/3 ext:max-md:border-b ext:md:w-72 ext:md:border-e"
        :aria-label="$gettext('Groups')"
      >
        <oc-tree :aria-label="$gettext('Groups')">
          <GroupTreeItem
            v-for="(group, index) in groups"
            :key="group.id"
            :group="group"
            :level="0"
            :posinset="index + 1"
            :setsize="groups.length"
            :selected-id="selectedId"
            :expanded-ids="expandedIds"
            @select="selectedId = $event"
            @toggle="toggle"
          />
        </oc-tree>
      </nav>
      <section class="database-view-entries ext:min-w-0 ext:grow ext:overflow-auto ext:p-4">
        <template v-if="selectedGroup">
          <h3 class="ext:mt-0 ext:mb-4 ext:truncate ext:text-lg" v-text="selectedGroup.label" />
          <EntryList :key="selectedGroup.id" :entries="selectedGroup.entries" />
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, unref } from 'vue'
import { useGettext } from 'vue3-gettext'
import EntryList from './EntryList.vue'
import GroupTreeItem from './GroupTreeItem.vue'
import { countEntries, countSubgroups, type KeepassGroup } from '../helpers/kdbx'
import { findNode } from '../helpers/tree'

const { groups, name = '' } = defineProps<{
  groups: KeepassGroup[]
  name?: string
}>()

const { $gettext, $ngettext } = useGettext()

const selectedId = ref<string | null>(groups[0]?.id ?? null)
// the first two levels start expanded
const expandedIds = ref<string[]>(
  groups.flatMap((group) => [group.id, ...group.children.map(({ id }) => id)])
)

function toggle(id: string) {
  expandedIds.value = unref(expandedIds).includes(id)
    ? unref(expandedIds).filter((expandedId) => expandedId !== id)
    : [...unref(expandedIds), id]
}

const selectedGroup = computed(() => {
  const id = unref(selectedId)
  return id ? findNode(groups, id) : null
})

const entryCountText = computed(() => {
  const count = countEntries(groups)
  return $ngettext('%{count} entry', '%{count} entries', count, { count: count.toString() })
})

const groupCountText = computed(() => {
  const count = countSubgroups(groups)
  return $ngettext('%{count} group', '%{count} groups', count, { count: count.toString() })
})
</script>
