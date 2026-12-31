import {
  buildSpace,
  isPersonalSpaceResource,
  Resource,
  ShareRole,
  urlJoin
} from '@opencloud-eu/web-client'
import {
  useAppProviderService,
  useCapabilityStore,
  useClientService,
  useConfigStore,
  useRequest,
  useSharesStore,
  useSpacesStore,
  useUserStore
} from '@opencloud-eu/web-pkg'
import type { User } from '@opencloud-eu/web-client/graph/generated'
import { OpenTalkInvitee } from '../types'

/** A file of a meeting that opens in an office app of OpenCloud, e.g. Euro-Office. */
export interface MeetingDocument {
  resource: Resource
  appName: string
}

/** What the app provider answers to open a document: a page to load, usually by form POST. */
export interface OpenedDocument {
  url: string
  method: string
  formParameters: Record<string, string>
}

export class DocumentRequestError extends Error {
  constructor(
    readonly status: number,
    message?: string
  ) {
    super(message || `request failed with status ${status}`)
  }
}

/** Ids of the files and folders the description of a meeting links to, as `…/f/<id>`. */
export function linkedResourceIds(description: string | undefined) {
  const ids = new Set<string>()
  for (const match of (description ?? '').matchAll(/\/f\/([^\s/?#"'<>)]+)/g)) {
    try {
      ids.add(decodeURIComponent(match[1]))
    } catch {
      // not a link of ours
    }
  }
  return [...ids]
}

/** How an invitee is called: registered users have a display name, others their name or email. */
export function inviteeName({ profile }: OpenTalkInvitee) {
  const name = [profile.firstname, profile.lastname].filter(Boolean).join(' ')
  return profile.display_name || name || profile.email || ''
}

/** Share roles that let the recipient edit, as OpenCloud names them, most restricted first. */
export const editorRoleIds = [
  'fb6c3e19-e378-47e5-b277-9732f9de6e21', // folders: can edit
  '2d00ce52-1fc2-4dbc-8b95-a73b73395f5a', // files: can edit
  'b8c6e1c9-5d2a-4f0e-9c3b-1a2b3c4d5e6f', // folders: can edit, with versions
  '3d00ce52-1fc2-4dbc-8b95-a73b73395f5a', // files: can edit, with versions
  'e8ea8b21-abd4-45d2-b893-8d1546378e9e', // folders: can edit and see who has access
  'c1235aea-d106-42db-8458-7d5610fb0a67', // files: can edit and see who has access
  '0911d62b-1e3f-4778-8b1b-903b7e4e8476',
  'b173329d-cf2e-42f0-a595-ee410645d840'
]

/** The role to share with: the first editor role that the server allows for the resource. */
export function pickEditorRole(allowedRoleIds: string[]) {
  return editorRoleIds.find((id) => allowedRoleIds.includes(id))
}

/** `name` with a number added before the extension until it is not one of `taken`. */
export function uniqueFileName(name: string, taken: string[]) {
  const names = new Set(taken.map((n) => n.toLowerCase()))
  const dot = name.lastIndexOf('.')
  const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
  let candidate = name
  for (let i = 2; names.has(candidate.toLowerCase()); i++) {
    candidate = `${base} ${i}${extension}`
  }
  return candidate
}

export interface ShareResult {
  /** invitees who got access now */
  shared: string[]
  /** invitees who had access before */
  hadAccess: string[]
  /** invitees without an OpenCloud account, e.g. guests */
  noAccount: string[]
  /** linked files and folders that the current user may not share */
  notShareable: string[]
  /** invitees the server refused to share with */
  failed: string[]
}

/**
 * The documents of a meeting: the files and folders its description links to, opened next to the
 * call in the office app that OpenCloud uses for them. Everybody works on them as their own
 * OpenCloud user, so the office app shows who edits what.
 */
export function useMeetingDocuments() {
  const clientService = useClientService()
  const configStore = useConfigStore()
  const capabilityStore = useCapabilityStore()
  const appProviderService = useAppProviderService()
  const spacesStore = useSpacesStore()
  const sharesStore = useSharesStore()
  const userStore = useUserStore()
  const { makeRequest } = useRequest()

  // a resource can be addressed by its id alone, whichever space it is in or was shared from
  const spaceOf = (id: string) => buildSpace({ id, name: '' })

  /** The app that opens the file in the browser: the default app of its type, else the first one. */
  function appFor(resource: Resource) {
    if (resource.isFolder) {
      return undefined
    }
    const mimeType = appProviderService.mimeTypes.find((m) => m.mime_type === resource.mimeType)
    const names = mimeType?.app_providers.map((provider) => provider.name) ?? []
    return names.includes(mimeType?.default_application) ? mimeType.default_application : names[0]
  }

  /**
   * The linked resources with the documents in them: a linked file is a document itself, a linked
   * folder contributes the documents directly in it. Resources the user cannot access are left out.
   */
  async function loadLinkedResources(ids: string[]) {
    const results = await Promise.allSettled(
      ids.map(async (id) => {
        const { resource, children = [] } = await clientService.webdav.listFiles(
          spaceOf(id),
          { fileId: id },
          { depth: 1 }
        )
        return { resource, files: resource.isFolder ? children : [resource] }
      })
    )
    const resources: Resource[] = []
    const documents: MeetingDocument[] = []
    const fileNames = new Set<string>()
    let inaccessible = 0
    for (const result of results) {
      if (result.status === 'rejected') {
        inaccessible++
        continue
      }
      resources.push(result.value.resource)
      for (const file of result.value.files) {
        fileNames.add(file.name)
        const appName = appFor(file)
        if (appName && !documents.some((d) => d.resource.id === file.id)) {
          documents.push({ resource: file, appName })
        }
      }
    }
    documents.sort((a, b) => a.resource.name.localeCompare(b.resource.name))
    return { resources, documents, inaccessible, fileNames: [...fileNames] }
  }

  function appProviderUrl(path: string, params: Record<string, string>) {
    const query = new URLSearchParams(params).toString()
    return `${urlJoin(configStore.serverUrl, path)}?${query}`
  }

  async function request(url: string) {
    const response = await makeRequest('POST', url, { validateStatus: () => true })
    if (response.status !== 200) {
      throw new DocumentRequestError(response.status, response.data?.message)
    }
    return response.data
  }

  async function openDocument({ resource, appName }: MeetingDocument, lang: string) {
    const writable = resource.permissions?.includes('W')
    const data = await request(
      appProviderUrl(capabilityStore.filesAppProviders[0].open_url, {
        file_id: resource.fileId || resource.id,
        app_name: appName,
        view_mode: writable ? 'write' : 'read',
        lang
      })
    )
    if (!data?.app_url || !data?.method) {
      throw new Error('the app provider did not return an app URL')
    }
    return {
      url: data.app_url,
      method: data.method,
      formParameters: data.form_parameters ?? {}
    } as OpenedDocument
  }

  /** Names of the files and folders in the folder. */
  async function namesIn(folder: Resource) {
    const id = folder.fileId || folder.id
    const { children = [] } = await clientService.webdav.listFiles(spaceOf(id), { fileId: id })
    return children.map((child) => child.name)
  }

  /** Creates an empty office document in the folder and returns its id. */
  async function createDocument(folder: Resource, fileName: string) {
    const data = await request(
      appProviderUrl(capabilityStore.filesAppProviders[0].new_url, {
        parent_container_id: folder.fileId || folder.id,
        filename: fileName
      })
    )
    return data.file_id as string
  }

  /** Uploads a file into the folder, numbering its name if the folder has one like it. */
  async function saveFile(folder: Resource, fileName: string, content: ArrayBuffer) {
    const parentFolderId = folder.fileId || folder.id
    return clientService.webdav.putFileContents(spaceOf(parentFolderId), {
      parentFolderId,
      fileName: uniqueFileName(fileName, await namesIn(folder)),
      content
    })
  }

  /** The folder `Meetings/<name>` in the personal space of the user, created when missing. */
  async function personalMeetingFolder(name: string) {
    const space = spacesStore.spaces.find(
      (s) => isPersonalSpaceResource(s) && s.isOwner(userStore.user)
    )
    if (!space) {
      throw new Error('no personal space')
    }
    const safeName = name.replace(/[/\\]/g, '-').trim() || 'Meeting'
    let folder: Resource | undefined
    for (const path of ['Meetings', urlJoin('Meetings', safeName)]) {
      try {
        folder = await clientService.webdav.createFolder(space, { path })
      } catch {
        // it exists already
        folder = await clientService.webdav.getFileInfo(space, { path })
      }
    }
    return folder!
  }

  /** The share roles of the server by id, which the graph client needs to read shares. */
  async function shareRoles(): Promise<Record<string, ShareRole>> {
    if (Object.keys(sharesStore.graphRoles).length) {
      return sharesStore.graphRoles
    }
    const roles = await clientService.graphAuthenticated.permissions.listRoleDefinitions()
    return Object.fromEntries(roles.map((role) => [role.id!, role]))
  }

  /**
   * Gives the OpenCloud users among the invitees edit access to the linked resources. Only what
   * the current user may share is shared, with the editor role the server allows; guests and
   * invitees who have access already are left alone.
   */
  async function shareWithInvitees(resources: Resource[], invitees: OpenTalkInvitee[]) {
    const graph = clientService.graphAuthenticated
    const ownMail = userStore.user?.mail?.toLowerCase()
    const result: ShareResult = {
      shared: [],
      hadAccess: [],
      noAccount: [],
      notShareable: [],
      failed: []
    }

    const others = invitees.filter(
      ({ profile }) => profile.email && profile.email.toLowerCase() !== ownMail
    )
    // the OpenCloud accounts of the invitees: both use the same identity provider, so the email
    // address of an OpenTalk profile is the one of the OpenCloud user
    const accounts = await Promise.all(
      others.map(async (invitee) => {
        const mail = invitee.profile.email!.toLowerCase()
        let users: User[] = []
        try {
          users = await graph.users.listUsers({
            search: `"${mail}"`,
            select: ['id', 'mail', 'displayName']
          })
        } catch (e) {
          console.warn('OpenTalk: user search failed', e)
        }
        return {
          name: inviteeName(invitee),
          user: users.find((u) => u.mail?.toLowerCase() === mail)
        }
      })
    )
    for (const { name, user } of accounts) {
      if (!user) {
        result.noAccount.push(name)
      }
    }

    const roles = await shareRoles()
    for (const resource of resources) {
      const driveId = resource.storageId || resource.id.split('!')[0]
      let permissions: Awaited<ReturnType<typeof graph.permissions.listPermissions>> | undefined
      try {
        permissions = await graph.permissions.listPermissions(driveId, resource.id, roles)
      } catch (e) {
        // e.g. a received share that may not be shared on
        console.warn('OpenTalk: could not list the permissions of', resource.name, e)
      }
      const roleId = pickEditorRole(permissions?.allowedRoles.map((r) => r.id!) ?? [])
      const mayShare = permissions?.allowedActions.includes(
        'libre.graph/driveItem/permissions/create'
      )
      if (!permissions || !mayShare || !roleId) {
        result.notShareable.push(resource.name)
        continue
      }
      const withAccess = new Set(
        permissions.shares.flatMap((share) =>
          'sharedWith' in share && share.sharedWith ? [share.sharedWith.id] : []
        )
      )
      for (const { name, user } of accounts) {
        if (!user) {
          continue
        }
        if (withAccess.has(user.id) || resource.owner?.id === user.id) {
          result.hadAccess.push(name)
          continue
        }
        try {
          await graph.permissions.createInvite(
            driveId,
            resource.id,
            {
              roles: [roleId],
              recipients: [{ objectId: user.id, '@libre.graph.recipient.type': 'user' }]
            },
            roles
          )
          result.shared.push(name)
        } catch (e) {
          console.error('OpenTalk: could not share', resource.name, 'with', name, e)
          result.failed.push(name)
        }
      }
    }
    for (const key of Object.keys(result) as (keyof ShareResult)[]) {
      result[key] = [...new Set(result[key])]
    }
    return result
  }

  return {
    loadLinkedResources,
    openDocument,
    namesIn,
    createDocument,
    saveFile,
    personalMeetingFolder,
    shareWithInvitees
  }
}
