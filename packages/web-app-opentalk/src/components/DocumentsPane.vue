<template>
  <section
    id="opentalk-documents"
    class="ext:flex ext:flex-col ext:min-h-0 ext:min-w-0 ext:bg-role-surface"
    :aria-label="$gettext('Documents')"
  >
    <div
      class="ext:flex ext:items-center ext:gap-2 ext:px-3 ext:py-2 ext:border-b ext:border-role-outline-variant"
    >
      <oc-button
        v-if="opened"
        v-oc-tooltip="$gettext('All documents')"
        :aria-label="$gettext('All documents')"
        appearance="raw"
        size="small"
        @click="closeDocument"
      >
        <oc-icon name="arrow-left" fill-type="line" />
      </oc-button>
      <h2
        class="ext:flex-1 ext:min-w-0 ext:truncate ext:text-base ext:font-semibold ext:m-0"
        v-text="opened ? opened.document.resource.name : $gettext('Documents')"
      />
      <template v-if="!opened">
        <oc-button
          v-if="otherInvitees.length && resources.length"
          appearance="outline"
          size="small"
          :show-spinner="isSharing"
          :disabled="isSharing"
          @click="confirmShare"
        >
          <oc-icon name="user-shared" fill-type="line" size="small" />
          <span v-text="$gettext('Give invitees access')" />
        </oc-button>
        <template v-if="canCreate">
          <oc-button
            id="opentalk-new-document-toggle"
            appearance="outline"
            size="small"
            :show-spinner="isCreating"
            :disabled="isCreating"
          >
            <oc-icon name="add" size="small" />
            <span v-text="$gettext('New')" />
          </oc-button>
          <oc-drop
            drop-id="opentalk-new-document-drop"
            toggle="#opentalk-new-document-toggle"
            mode="click"
            padding-size="small"
            close-on-click
          >
            <oc-list>
              <li v-for="type in creatableTypes" :key="type.ext">
                <oc-button appearance="raw" class="ext:justify-start" @click="newDocument(type)">
                  <span v-text="type.label" />
                </oc-button>
              </li>
            </oc-list>
          </oc-drop>
        </template>
      </template>
      <oc-button
        v-else
        v-oc-tooltip="$gettext('Show in OpenCloud')"
        :aria-label="$gettext('Show in OpenCloud')"
        appearance="raw"
        size="small"
        @click="showInOpenCloud(opened.document.resource)"
      >
        <oc-icon name="external-link" fill-type="line" />
      </oc-button>
      <oc-button
        v-oc-tooltip="$gettext('Close documents')"
        :aria-label="$gettext('Close documents')"
        appearance="raw"
        size="small"
        @click="emit('close')"
      >
        <oc-icon name="close" />
      </oc-button>
    </div>

    <div v-if="opened" class="ext:flex-1 ext:min-h-0">
      <form
        v-if="opened.app.method === 'POST'"
        ref="form"
        :action="opened.app.url"
        :target="frameName"
        method="post"
        class="ext:hidden"
      >
        <input
          v-for="(value, key) in opened.app.formParameters"
          :key="key"
          type="hidden"
          :name="key"
          :value="value"
        />
      </form>
      <iframe
        :key="opened.document.resource.id"
        :name="frameName"
        :src="opened.app.method === 'GET' ? opened.app.url : 'about:blank'"
        :title="$gettext('Editor of %{name}', { name: opened.document.resource.name })"
        class="ext:block ext:size-full ext:border-0"
        allow="clipboard-read *; clipboard-write *"
        allowfullscreen
      />
    </div>

    <div v-else class="ext:flex-1 ext:min-h-0 ext:overflow-auto ext:p-2">
      <div v-if="isLoading" class="ext:flex ext:justify-center ext:p-4">
        <oc-spinner :aria-label="$gettext('Loading documents')" />
      </div>
      <template v-else>
        <!-- no ul/li: a list inside oc-drop styles would stretch the buttons -->
        <div v-if="documents.length" role="list">
          <div v-for="document in documents" :key="document.resource.id" role="listitem">
            <oc-button
              appearance="raw"
              class="ext:w-full ext:justify-start ext:gap-2 ext:p-2 ext:text-left"
              @click="openDocument(document)"
            >
              <resource-icon :resource="document.resource" />
              <span class="ext:truncate" v-text="document.resource.name" />
            </oc-button>
          </div>
        </div>
        <p v-else class="ext:p-2 ext:m-0 ext:text-role-on-surface-variant" v-text="emptyMessage" />
        <p
          v-if="inaccessible"
          class="ext:p-2 ext:m-0 ext:text-sm ext:text-role-on-surface-variant"
          v-text="
            $gettext(
              'Some documents of this meeting are not shared with you yet. Whoever shared them can give the invitees access.'
            )
          "
        />
        <template v-if="assets.length">
          <h3
            class="ext:text-sm ext:font-semibold ext:mt-4 ext:mb-1 ext:px-2"
            v-text="$gettext('From the meeting')"
          />
          <div role="list">
            <div
              v-for="asset in assets"
              :key="asset.id"
              role="listitem"
              class="ext:flex ext:items-center ext:gap-2 ext:p-2"
            >
              <oc-icon :name="assetIcon(asset)" fill-type="line" />
              <div class="ext:flex-1 ext:min-w-0" :title="asset.filename">
                <div class="ext:truncate" v-text="assetLabel(asset)" />
                <div
                  class="ext:truncate ext:text-xs ext:text-role-on-surface-variant"
                  v-text="formatRelativeDateFromISO(asset.created_at, language.current)"
                />
              </div>
              <span
                v-if="isSaved(asset)"
                class="ext:flex ext:items-center ext:gap-1 ext:text-sm ext:text-role-on-surface-variant"
              >
                <oc-icon name="check" size="small" />
                <span v-text="$gettext('Saved in OpenCloud')" />
              </span>
              <oc-button
                v-else
                appearance="outline"
                size="small"
                :show-spinner="savingAssets.has(asset.id)"
                :disabled="savingAssets.has(asset.id)"
                @click="saveAsset(asset)"
              >
                <oc-icon name="save-3" fill-type="line" size="small" />
                <span v-text="$gettext('Save to OpenCloud')" />
              </oc-button>
            </div>
          </div>
        </template>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Resource } from '@opencloud-eu/web-client'
import {
  formatRelativeDateFromISO,
  ResourceIcon,
  useAppProviderService,
  useConfigStore,
  useMessages,
  useModals,
  useUserStore
} from '@opencloud-eu/web-pkg'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  unref,
  useTemplateRef,
  watch
} from 'vue'
import { useGettext } from 'vue3-gettext'
import {
  DocumentRequestError,
  inviteeName,
  linkedResourceIds,
  MeetingDocument,
  OpenedDocument,
  uniqueFileName,
  useMeetingDocuments
} from '../composables/useMeetingDocuments'
import { useOpenTalkApi } from '../composables/useOpenTalkApi'
import { resourceLink } from '../composables/useStartMeeting'
import { OpenTalkAsset, OpenTalkEvent } from '../types'

const { eventId, title } = defineProps<{ eventId: string; title: string }>()
const emit = defineEmits<{ close: [] }>()

const language = useGettext()
const { $gettext } = language
const { showMessage, showErrorMessage } = useMessages()
const { dispatchModal } = useModals()
const configStore = useConfigStore()
const userStore = useUserStore()
const appProviderService = useAppProviderService()
const api = useOpenTalkApi()
const meetingDocuments = useMeetingDocuments()

const frameName = 'opentalk-document-frame'
const form = useTemplateRef<HTMLFormElement>('form')

const event = ref<OpenTalkEvent>()
const resources = ref<Resource[]>([])
const documents = ref<MeetingDocument[]>([])
const inaccessible = ref(0)
/** names of the files in the linked folders */
const fileNames = ref<string[]>([])
const assets = ref<OpenTalkAsset[]>([])
const savedAssets = ref(new Set<string>())
const savingAssets = ref(new Set<string>())
const opened = ref<{ document: MeetingDocument; app: OpenedDocument }>()
const isLoading = ref(false)
const isSharing = ref(false)
const isCreating = ref(false)

const otherInvitees = computed(() => {
  const ownMail = userStore.user?.mail?.toLowerCase()
  return (unref(event)?.invitees ?? []).filter(
    ({ profile }) => profile.email?.toLowerCase() !== ownMail
  )
})

/** A linked folder the user may add files to: new documents go there. */
const linkedFolder = computed(() =>
  unref(resources).find((r) => r.isFolder && r.canUpload?.({ user: userStore.user }))
)

/** Office documents the app providers can create, in the order of the office suites. */
const creatableTypes = computed(() => {
  const labels: Record<string, string> = {
    docx: $gettext('Text document'),
    xlsx: $gettext('Spreadsheet'),
    pptx: $gettext('Presentation'),
    odt: $gettext('OpenDocument text'),
    ods: $gettext('OpenDocument spreadsheet'),
    odp: $gettext('OpenDocument presentation')
  }
  return Object.keys(labels)
    .map((ext) => appProviderService.mimeTypes.find((m) => m.ext === ext))
    .filter((m) => m?.allow_creation && m.app_providers.length)
    .map((m) => ({ ext: m!.ext!, label: labels[m!.ext!] }))
})

// without a linked folder, new documents go to a folder of the user that is linked to the meeting,
// which only who may edit the meeting can do
const canCreate = computed(
  () => unref(creatableTypes).length > 0 && (!!unref(linkedFolder) || !!unref(event)?.can_edit)
)

const emptyMessage = computed(() =>
  unref(canCreate)
    ? $gettext('This meeting has no documents yet. Create one to work on it together.')
    : $gettext('This meeting has no documents.')
)

async function loadEvent() {
  event.value = await api.getEvent(eventId, { inviteesMax: 100 })
  return unref(event)!
}

async function loadAssets() {
  const roomId = unref(event)?.room?.id
  if (!roomId) {
    return
  }
  try {
    assets.value = await api.listRoomAssets(roomId)
  } catch (e) {
    console.warn('OpenTalk: could not load the files of the meeting', e)
    assets.value = []
  }
}

async function load() {
  isLoading.value = true
  try {
    const { description } = await loadEvent()
    const [result] = await Promise.all([
      meetingDocuments.loadLinkedResources(linkedResourceIds(description)),
      loadAssets()
    ])
    resources.value = result.resources
    documents.value = result.documents
    inaccessible.value = result.inaccessible
    fileNames.value = result.fileNames
  } catch (e) {
    // e.g. the user joined by link and is not invited to the event
    console.warn('OpenTalk: could not load the documents of the meeting', e)
    resources.value = []
    documents.value = []
  } finally {
    isLoading.value = false
  }
}

async function openDocument(document: MeetingDocument) {
  try {
    const app = await meetingDocuments.openDocument(document, language.current)
    opened.value = { document, app }
    if (app.method === 'POST') {
      // the editor page gets its access token by form POST into the frame
      await nextTick()
      unref(form)?.submit()
    }
  } catch (e) {
    const processing = e instanceof DocumentRequestError && e.status === 425
    showErrorMessage({
      title: $gettext('Failed to open the document'),
      desc: processing
        ? $gettext('It is still being processed. Please try again in a moment.')
        : undefined,
      errors: [e as Error]
    })
  }
}

function closeDocument() {
  opened.value = undefined
}

function showInOpenCloud(resource: Resource) {
  window.open(resourceLink(resource, configStore.serverUrl), '_blank', 'noopener')
}

/**
 * Where files of the meeting go: a linked folder the user may add files to, else a folder of the
 * user for the meeting. That folder is linked to the meeting if the user may edit it, so the
 * invitees find it in the description of the meeting.
 */
async function meetingFolder() {
  const linked = unref(linkedFolder)
  if (linked) {
    return linked
  }
  const folder = await meetingDocuments.personalMeetingFolder(title)
  if (unref(event)?.can_edit) {
    const { description } = await loadEvent()
    if (!linkedResourceIds(description).includes(folder.fileId || folder.id)) {
      const link = resourceLink(folder, configStore.serverUrl)
      await api.updateEvent(eventId, {
        description: [description, link].filter(Boolean).join('\n')
      })
    }
  }
  return folder
}

async function newDocument({ ext }: { ext: string }) {
  isCreating.value = true
  try {
    const folder = await meetingFolder()
    const taken = await meetingDocuments.namesIn(folder)
    const fileName = uniqueFileName(`${$gettext('Meeting notes')}.${ext}`, taken)
    const fileId = await meetingDocuments.createDocument(folder, fileName)
    await load()
    const document = unref(documents).find((d) => (d.resource.fileId || d.resource.id) === fileId)
    if (document) {
      await openDocument(document)
    }
  } catch (e) {
    showErrorMessage({ title: $gettext('Failed to create the document'), errors: [e as Error] })
  } finally {
    isCreating.value = false
  }
}

function assetLabel({ namespace, filename }: OpenTalkAsset) {
  const labels: Record<string, string> = {
    meeting_notes: $gettext('Meeting notes (PDF)'),
    excalidraw: $gettext('Whiteboard (PDF)'),
    whiteboard: $gettext('Whiteboard (PDF)'),
    recording: $gettext('Recording'),
    meeting_report: $gettext('Attendance report'),
    training_participation_report: $gettext('Participation report')
  }
  return labels[namespace ?? ''] ?? filename
}

function assetIcon({ namespace, filename }: OpenTalkAsset) {
  if (namespace === 'recording') {
    return 'film'
  }
  return filename.toLowerCase().endsWith('.pdf') ? 'file-pdf-2' : 'file-list-3'
}

function isSaved(asset: OpenTalkAsset) {
  const name = asset.filename.toLowerCase()
  return unref(savedAssets).has(asset.id) || unref(fileNames).some((n) => n.toLowerCase() === name)
}

/** Copies a file of the meeting from OpenTalk into the folder of the meeting in OpenCloud. */
async function saveAsset(asset: OpenTalkAsset) {
  savingAssets.value = new Set([...unref(savingAssets), asset.id])
  try {
    const content = await api.downloadRoomAsset(unref(event)!.room.id, asset.id)
    const folder = await meetingFolder()
    const file = await meetingDocuments.saveFile(folder, asset.filename, content)
    savedAssets.value = new Set([...unref(savedAssets), asset.id])
    showMessage({
      title: $gettext('%{name} was saved in %{folder}', { name: file.name, folder: folder.name })
    })
    await load()
  } catch (e) {
    showErrorMessage({
      title: $gettext('Failed to save %{name}', { name: asset.filename }),
      errors: [e as Error]
    })
  } finally {
    const saving = new Set(unref(savingAssets))
    saving.delete(asset.id)
    savingAssets.value = saving
  }
}

function confirmShare() {
  dispatchModal({
    title: $gettext('Give the invitees access?'),
    message: $gettext(
      '%{names} will be able to edit %{items}. Guests without an OpenCloud account do not get access.',
      {
        names: unref(otherInvitees).map(inviteeName).join(', '),
        items: unref(resources)
          .map((r) => r.name)
          .join(', ')
      }
    ),
    confirmText: $gettext('Give access'),
    onConfirm: share
  })
}

async function share() {
  isSharing.value = true
  try {
    // invitees may have changed since the pane was opened
    await loadEvent()
    const result = await meetingDocuments.shareWithInvitees(unref(resources), unref(otherInvitees))
    const list = (names: string[]) => names.join(', ')
    const details = [
      result.shared.length && $gettext('Can edit now: %{names}', { names: list(result.shared) }),
      result.hadAccess.length &&
        $gettext('Had access already: %{names}', { names: list(result.hadAccess) }),
      result.noAccount.length &&
        $gettext('No OpenCloud account: %{names}', { names: list(result.noAccount) }),
      result.notShareable.length &&
        $gettext('You may not share: %{names}', { names: list(result.notShareable) }),
      result.failed.length &&
        $gettext('Sharing failed for: %{names}', { names: list(result.failed) })
    ].filter(Boolean)
    if (result.failed.length && !result.shared.length) {
      showErrorMessage({
        title: $gettext('Failed to give the invitees access'),
        desc: details.join('\n')
      })
      return
    }
    showMessage({
      title: result.shared.length
        ? $gettext('The invitees can edit the documents')
        : $gettext('Nobody got new access'),
      desc: details.join('\n')
    })
  } catch (e) {
    showErrorMessage({
      title: $gettext('Failed to give the invitees access'),
      errors: [e as Error]
    })
  } finally {
    isSharing.value = false
  }
}

watch(
  () => eventId,
  () => {
    opened.value = undefined
    load()
  }
)
// the meeting may produce files while the pane is open, e.g. the PDF of its notes
let assetTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  load()
  assetTimer = setInterval(() => !unref(opened) && loadAssets(), 15000)
})
onBeforeUnmount(() => clearInterval(assetTimer))
</script>
